import { DIA_PREFIX_SKILL } from "./dia-prefix";
import { prefixDraftAlreadyPublished } from "./prefix-import-continuity";
import "server-only";

import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { publicationBlockers, routeBlockers, type WordDraftPayload } from "./contracts";
import { PREFIX_WORKBOOK_ROUTE, prefixWorkbooks, type PrefixWorkbookSkill } from "./prefix-workbook";
import { prefixWorkbookChoiceForPart } from "./prefix-workbook";
import { loadLessonRevalidationBundles, loadPublishedPrefixPayloads } from "./lesson-revalidation-source";
import { revalidateLessonFacts, prefixMemberMatchesPublished } from "./lesson-fact-revalidation";
import { canonicalPrefixRevalidationEnabled } from "./lesson-revalidation-scope";
import { preparePrefixWorkbookDraft } from "./prefix-workbook-draft";
import { loadPrefixReconciliationCandidates, type PrefixReconciliationSources } from "./prefix-reconciliation";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { ingReviewEnvironment } from "./ing-staging-scope";

type Db = ReturnType<typeof createServiceRoleClient>;

export function prefixWorkbookBlockers(payload: WordDraftPayload, skill: PrefixWorkbookSkill) {
  const route = payload.routeContents.find(row => row.microSkillKey === skill && row.routeId === PREFIX_WORKBOOK_ROUTE);
  if (!route) return ["The prefix lesson draft is missing."];
  return [...new Set([...publicationBlockers(payload, payload.displayWord.toLocaleLowerCase("en-GB")), ...routeBlockers(route, payload)])];
}

export async function loadPrefixWorkbookQueue(db: Db, skill: PrefixWorkbookSkill, wordIds: string[]) {
  if (!wordIds.length) return [];
  const drafts = db.from("teaching_dictionary_manager_drafts").select("id,canonical_word_id,payload,source_reference")
    .in("canonical_word_id", wordIds);
  // Dia uses canonical revalidation below; independent lesson drafts can coexist.
  if (skill === DIA_PREFIX_SKILL) drafts.eq("source_reference", prefixWorkbooks[skill].source);
  const { data, error } = await drafts.order("created_at", { ascending: false }).order("id", { ascending: false });
  if (error) throw new Error("Could not load the prefix workbook drafts.");
  const latest = new Map<string, typeof data[number]>();
  for (const row of data) if (row.canonical_word_id && !latest.has(row.canonical_word_id)) latest.set(row.canonical_word_id, row);
  let selected = [...latest.values()].filter(row => row.source_reference === prefixWorkbooks[skill].source);
  const environment = ingReviewEnvironment();
  if (canonicalPrefixRevalidationEnabled(skill) && environment) {
    const vetoes = await loadCurrentPairDeassignments({ client: db, environmentKey: environment,
      pairs: selected.map(row => ({ canonicalWordId: row.canonical_word_id!, microSkillKey: skill })) });
    selected = selected.filter(row => !vetoes.has(canonicalPairKey(row.canonical_word_id!, skill)));
  }
  if (!selected.length) return [];
  const revisions = await db.from("teaching_dictionary_reviewed_sense_sets").select("canonical_word_id,reviewed_at")
    .in("canonical_word_id", selected.map(row => row.canonical_word_id!));
  if (revisions.error) throw new Error("Could not check the current word review versions.");
  const revisionByWord = new Map(revisions.data.map(row => [row.canonical_word_id, row.reviewed_at]));
  const revalidate = canonicalPrefixRevalidationEnabled(skill);
  const bundles = revalidate ? await loadLessonRevalidationBundles(db, selected.map(row => row.canonical_word_id!)) : [];
  const profile = revalidate ? await db.from("canonical_teaching_dictionary_prefix_profiles")
    .select("canonical_teaching_dictionary_prefix_members(canonical_word_id,source_metadata,row_status,assignment_eligible,base_word,base_meaning,child_friendly_meaning,meaning_bin_key,prefix_variant,teaching_split_parts,teaching_split_joins)")
    .eq("micro_skill_key", skill).eq("row_status", "active").maybeSingle() : null;
  if (profile?.error) throw new Error("Could not check the published prefix review versions.");
  const selectedIds = new Set(selected.map(row => row.canonical_word_id));
  const members = (profile?.data?.canonical_teaching_dictionary_prefix_members ?? []).filter(member => selectedIds.has(member.canonical_word_id));
  const published = revalidate ? await loadPublishedPrefixPayloads(db, skill, members.map(member => ({
    wordId: member.canonical_word_id, contentVersionId: (member.source_metadata as { contentVersionId?: string } | null)?.contentVersionId,
  }))) : new Map<string, WordDraftPayload>();
  const queue = await Promise.all(selected.map(async row => {
    const payload = row.payload as WordDraftPayload;
    const revision = revisionByWord.get(row.canonical_word_id!);
    const route = payload.routeContents.find(route => route.microSkillKey === skill);
    const blockers = prefixWorkbookBlockers(payload, skill);
    if (revalidate) {
      const bundle = bundles.find(bundle => bundle.wordId === row.canonical_word_id);
      const check = revalidateLessonFacts({ bundle, skill, selectedSenseId: payload.skillSenseIds?.[skill], published: payload });
      if (check.status === "needs_facts") return { id: row.id, wordId: row.canonical_word_id!, payload, blockers: check.issues };
      if (bundle && check.senseId && (check.status !== "current" || route?.content.workbookSenseRevision !== revision)) {
        const choice = prefixWorkbookChoiceForPart(skill, bundle.analyses.find(a => a.senseId === check.senseId)?.parts[0]);
        if (!choice) return { id: row.id, wordId: row.canonical_word_id!, payload,
          blockers: ["Choose the reviewed prefix meaning for this lesson in Word parts."] };
        const prepared = await preparePrefixWorkbookDraft(db, bundle, skill, check.senseId, choice.id);
        return { id: row.id, wordId: row.canonical_word_id!, payload: prepared.payload,
          blockers: prefixWorkbookBlockers(prepared.payload, skill) };
      }
    } else if (!revision || route?.content.workbookSenseRevision !== revision)
      blockers.push("Upload your reviewed workbook again to refresh this word's saved review version.");
    return { id: row.id, wordId: row.canonical_word_id!, payload, blockers };
  }));
  return queue.map(row => {
    const snapshot = published.get(row.wordId);
    const member = members.find(m => m.canonical_word_id === row.wordId);
    const raw = selected.find(draft => draft.id === row.id)?.payload as WordDraftPayload | undefined;
    return { ...row, alreadyPublished: Boolean(revalidate && snapshot && member && member.row_status === "active"
      && member.assignment_eligible && raw && prefixMemberMatchesPublished(member, snapshot, skill)
      && prefixDraftAlreadyPublished(bundles.find(b => b.wordId === row.wordId), skill, raw, snapshot)) };
  });
}

export async function loadPendingPrefixWorkbookQueue(db: Db, skill: PrefixWorkbookSkill, sources?: PrefixReconciliationSources) {
  const candidates = await db.from("teaching_dictionary_manager_drafts").select("canonical_word_id")
    .eq("source_reference", prefixWorkbooks[skill].source).order("created_at", { ascending: false }).limit(300);
  if (candidates.error) throw new Error("Could not load the prefix workbook queue.");
  const ids = [...new Set(candidates.data.flatMap(row => row.canonical_word_id ? [row.canonical_word_id] : []))];
  const rows = (await loadPrefixWorkbookQueue(db, skill, ids)).filter(row => !row.alreadyPublished);
  if (!rows.length) return loadPrefixReconciliationCandidates(db, skill, [], undefined, sources);
  const versions = await db.from("teaching_dictionary_route_content_versions").select("id,draft_id")
    .in("draft_id", rows.map(row => row.id)).eq("route_id", PREFIX_WORKBOOK_ROUTE).eq("micro_skill_key", skill);
  if (versions.error) throw new Error("Could not check the prefix workbook publications.");
  if (!versions.data.length) return [...rows, ...await loadPrefixReconciliationCandidates(db, skill, rows.map(row => row.wordId), undefined, sources)];
  const versionIds = versions.data.map(row => row.id);
  const [published, rolledBack] = await Promise.all([
    db.from("teaching_dictionary_route_content_publications").select("content_version_id").in("content_version_id", versionIds),
    db.from("teaching_dictionary_route_content_rollbacks").select("content_version_id").in("content_version_id", versionIds),
  ]);
  if (published.error || rolledBack.error) throw new Error("Could not check the published prefix drafts.");
  const rolledBackIds = new Set(rolledBack.data.map(row => row.content_version_id));
  const publishedIds = new Set(published.data.filter(row => !rolledBackIds.has(row.content_version_id)).map(row => row.content_version_id));
  const completed = new Set(versions.data.filter(row => publishedIds.has(row.id)).map(row => row.draft_id));
  const pending = rows.filter(row => !completed.has(row.id));
  return [...pending, ...await loadPrefixReconciliationCandidates(db, skill, pending.map(row => row.wordId), undefined, sources)];
}

export async function loadPrefixPublicationSelection(db: Db, skill: PrefixWorkbookSkill, ids: string[], expectedTokens: string[]) {
  const rows = (await loadPrefixWorkbookQueue(db, skill, ids))
    .filter(row => row.id === expectedTokens[ids.indexOf(row.wordId)]);
  const missing = ids.filter(id => !rows.some(row => row.wordId === id));
  return [...rows, ...await loadPrefixReconciliationCandidates(db, skill, [], missing)];
}
