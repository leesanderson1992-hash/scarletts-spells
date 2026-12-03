import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { canonicalPrefixRevalidationEnabled } from "./lesson-revalidation-scope";
import { loadLessonRevalidationBundles, loadPublishedPrefixPayloads } from "./lesson-revalidation-source";
import { revalidateLessonFacts, prefixMemberMatchesPublished } from "./lesson-fact-revalidation";
import { preparePrefixWorkbookDraft } from "./prefix-workbook-draft";
import { publicationBlockers, routeBlockers } from "./contracts";
import { PREFIX_PUBLISH_BATCH_SIZE, prefixWorkbookChoiceForPart, type PrefixWorkbookSkill } from "./prefix-workbook";

/** Reconcile already assigned legacy words without approving new facts or
 * making them Active. Member IDs are concurrency tokens until Publish stages
 * an immutable draft from the freshly checked canonical facts. */
export async function loadPrefixReconciliationCandidates(db: SupabaseClient, skill: PrefixWorkbookSkill,
  excludedIds: readonly string[] = [], onlyIds?: readonly string[]) {
  const environment = ingReviewEnvironment();
  if (!environment || !canonicalPrefixRevalidationEnabled(skill)) return [];
  const profile = await db.from("canonical_teaching_dictionary_prefix_profiles")
    .select("canonical_teaching_dictionary_prefix_members(id,canonical_word_id,source_metadata,row_status,assignment_eligible,base_word,base_meaning,child_friendly_meaning,meaning_bin_key,prefix_variant,teaching_split_parts,teaching_split_joins)")
    .eq("micro_skill_key", skill).eq("row_status", "active").maybeSingle();
  if (profile.error) throw new Error("Could not read the prefix reconciliation pool.");
  const members = (profile.data?.canonical_teaching_dictionary_prefix_members ?? []).filter(m =>
    m.row_status === "active" && m.assignment_eligible && !excludedIds.includes(m.canonical_word_id) &&
    (!onlyIds || onlyIds.includes(m.canonical_word_id)));
  const ids = [...new Set(members.map(m => m.canonical_word_id))];
  if (!ids.length) return [];
  const [bundles, published, bindings, vetoes] = await Promise.all([
    loadLessonRevalidationBundles(db, ids),
    loadPublishedPrefixPayloads(db, skill, members.map(m => ({ wordId: m.canonical_word_id,
      contentVersionId: (m.source_metadata as { contentVersionId?: string } | null)?.contentVersionId }))),
    db.from("teaching_dictionary_effective_lesson_sense_bindings").select("canonical_word_id,sense_id")
      .eq("environment_key", environment).eq("micro_skill_key", skill).in("canonical_word_id", ids),
    loadCurrentPairDeassignments({ client: db, environmentKey: environment,
      pairs: ids.map(canonicalWordId => ({ canonicalWordId, microSkillKey: skill })) }),
  ]);
  if (bindings.error) throw new Error("Could not read the selected prefix meanings.");
  const result = [];
  for (const member of members) {
    if (vetoes.has(canonicalPairKey(member.canonical_word_id, skill))) continue;
    const bundle = bundles.find(b => b.wordId === member.canonical_word_id);
    const choices = bindings.data.filter(b => b.canonical_word_id === member.canonical_word_id);
    // A word-level prefix lesson cannot silently collapse two admitted senses.
    if (choices.length > 1) continue;
    const check = revalidateLessonFacts({ bundle, skill, selectedSenseId: choices[0]?.sense_id,
      published: published.get(member.canonical_word_id) });
    const frozen = published.get(member.canonical_word_id);
    if (!bundle || !check.senseId || check.status === "needs_facts" ||
      check.status === "current" && frozen && prefixMemberMatchesPublished(member, frozen, skill)) continue;
    const choice = prefixWorkbookChoiceForPart(skill, bundle.analyses.find(a => a.senseId === check.senseId)?.parts[0]);
    if (!choice) continue;
    const { payload } = await preparePrefixWorkbookDraft(db, bundle, skill, check.senseId, choice.id);
    const route = payload.routeContents[0];
    const blockers = [...new Set([...publicationBlockers(payload, payload.displayWord.toLowerCase()), ...routeBlockers(route, payload)])];
    result.push({ id: member.id, wordId: member.canonical_word_id, payload, blockers });
    if (result.length >= PREFIX_PUBLISH_BATCH_SIZE) break;
  }
  return result;
}
