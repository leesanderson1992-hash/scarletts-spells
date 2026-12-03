import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { loadTeachingDictionaryEvidenceAuthorityForWords } from "./evidence-authority";
import { loadLessonReviewRequests, type LessonReviewRequest } from "./lesson-review-requests";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { canonicalPrefixRevalidationEnabled } from "./lesson-revalidation-scope";
import { loadLessonRevalidationBundles, loadPublishedPrefixPayloads } from "./lesson-revalidation-source";
import { revalidateLessonFacts, prefixMemberMatchesPublished } from "./lesson-fact-revalidation";
import { preparePrefixWorkbookDraft } from "./prefix-workbook-draft";
import { publicationBlockers, routeBlockers } from "./contracts";
import { PREFIX_PUBLISH_BATCH_SIZE, prefixWorkbookChoiceForPart, type PrefixWorkbookSkill } from "./prefix-workbook";

export type PrefixReconciliationSources = {
  assignedWordIds: readonly string[];
  requests: ReadonlyMap<string, LessonReviewRequest>;
};

/** New assignments need no runtime member or saved draft. A fact-bound UUID
 * is their concurrency token until the publisher atomically stages a draft. */
function assignedPrefixToken(wordId: string, skill: string, senseId: string, payload: unknown) {
  const hash = fingerprintSnapshotValue(["assigned-prefix-review-v1", wordId, skill, senseId, payload]);
  return hash.slice(0,8) + "-" + hash.slice(8,12) + "-5" + hash.slice(13,16) + "-a" + hash.slice(17,20) + "-" + hash.slice(20,32);
}

/** Read approved facts for legacy members AND assigned words awaiting their
 * first lesson entry. Preparing the preview neither approves nor publishes. */
export async function loadPrefixReconciliationCandidates(db: SupabaseClient, skill: PrefixWorkbookSkill,
  excludedIds: readonly string[] = [], onlyIds?: readonly string[], sources?: PrefixReconciliationSources) {
  const environment = ingReviewEnvironment();
  if (!environment || !canonicalPrefixRevalidationEnabled(skill)) return [];
  const [profile, requests] = await Promise.all([
    db.from("canonical_teaching_dictionary_prefix_profiles")
      .select("canonical_teaching_dictionary_prefix_members(id,canonical_word_id,source_metadata,row_status,assignment_eligible,base_word,base_meaning,child_friendly_meaning,meaning_bin_key,prefix_variant,teaching_split_parts,teaching_split_joins)")
      .eq("micro_skill_key", skill).eq("row_status", "active").maybeSingle(),
    sources ? Promise.resolve(sources.requests) : loadLessonReviewRequests(db, skill),
  ]);
  if (profile.error) throw new Error("Could not read the prefix reconciliation pool.");
  if (!profile.data) return [];
  const allMembers = profile.data.canonical_teaching_dictionary_prefix_members ?? [];
  const members = allMembers.filter(m => m.row_status === "active" && m.assignment_eligible);
  const memberByWord = new Map(members.map(member => [member.canonical_word_id, member]));
  // A stale draft/token is not assignment authority. On a scoped Publish retry,
  // recheck unknown words through the same governed relationship reader.
  const unknown = !sources && onlyIds ? onlyIds.filter(id => !requests.has(id) && !memberByWord.has(id)) : [];
  const scopedAssignments = unknown.length
    ? (await loadTeachingDictionaryEvidenceAuthorityForWords(db, environment, unknown, skill)).relationships
      .filter(row => row.microSkillKey === skill).map(row => row.canonicalWordId) : [];
  const blockedMembers = new Set(allMembers.filter(m => m.row_status !== "active" || !m.assignment_eligible).map(m => m.canonical_word_id));
  const excluded = new Set(excludedIds), selected = onlyIds ? new Set(onlyIds) : null;
  const ids = [...new Set([...memberByWord.keys(), ...requests.keys(), ...(sources?.assignedWordIds ?? scopedAssignments)])]
    .filter(id => !excluded.has(id) && !blockedMembers.has(id) && (!selected || selected.has(id))).sort();
  const result = [];
  for (let at = 0; at < ids.length; at += 100) {
    const batch = ids.slice(at, at + 100);
    const [bundles, published, bindings, vetoes] = await Promise.all([
      loadLessonRevalidationBundles(db, batch),
      loadPublishedPrefixPayloads(db, skill, batch.flatMap(id => {
        const member = memberByWord.get(id);
        return member ? [{ wordId: id, contentVersionId: (member.source_metadata as { contentVersionId?: string } | null)?.contentVersionId }] : [];
      })),
      db.from("teaching_dictionary_effective_lesson_sense_bindings").select("canonical_word_id,sense_id")
        .eq("environment_key", environment).eq("micro_skill_key", skill).in("canonical_word_id", batch),
      loadCurrentPairDeassignments({ client: db, environmentKey: environment,
        pairs: batch.map(canonicalWordId => ({ canonicalWordId, microSkillKey: skill })) }),
    ]);
    if (bindings.error) throw new Error("Could not read the selected prefix meanings.");
    for (const id of batch) {
      if (vetoes.has(canonicalPairKey(id, skill))) continue;
      const member = memberByWord.get(id);
      const bundle = bundles.find(b => b.wordId === id);
      const choices = bindings.data.filter(b => b.canonical_word_id === id);
      // Never collapse two admitted teaching meanings into one spelling.
      if (choices.length > 1) continue;
      const check = revalidateLessonFacts({ bundle, skill,
        selectedSenseId: requests.get(id)?.sense_id ?? choices[0]?.sense_id,
        published: published.get(id) });
      const frozen = published.get(id);
      if (!bundle || !check.senseId || check.status === "needs_facts"
        || member && check.status === "current" && frozen && prefixMemberMatchesPublished(member, frozen, skill)) continue;
      const choice = prefixWorkbookChoiceForPart(skill, bundle.analyses.find(a => a.senseId === check.senseId)?.parts[0]);
      if (!choice) continue;
      const { payload } = await preparePrefixWorkbookDraft(db, bundle, skill, check.senseId, choice.id);
      const blockers = [...new Set([...publicationBlockers(payload, payload.displayWord.toLowerCase()), ...routeBlockers(payload.routeContents[0], payload)])];
      result.push({ id: member?.id ?? assignedPrefixToken(id, skill, check.senseId, payload), wordId: id, payload, blockers });
      if (result.length >= PREFIX_PUBLISH_BATCH_SIZE) return result;
    }
  }
  return result;
}
