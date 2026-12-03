import "server-only";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadTeachingDictionaryEvidenceAuthorityForWords } from "./evidence-authority";
import { loadLessonReviewRequests } from "./lesson-review-requests";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { isRootReviewSkill } from "./latin-root-review";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { isSchwaWorkbookSkill, parseSchwaWorkbookFacts } from "./weak-vowel-workbook";
import { loadSchwaWorkbookFacts, stageSchwaWorkbookDraft } from "./schwa-bulk-review";
import { schwaDraftPronunciationMatches } from "./schwa-connection-decisions";
import type { WordDraftPayload, RouteContentDraft } from "./contracts";
import type { WeakVowelRouteFactsV1 } from "./weak-vowel-authoring";
import { SCHWA_WORKBOOK_SOURCE } from "./schwa-bulk-review";
import { randomUUID } from "node:crypto";
type Db = ReturnType<typeof createServiceRoleClient>;
export const supportsApprovedLessonConnection = (skill: string) => isRootReviewSkill(skill) || isSchwaWorkbookSkill(skill);

/** Bind existing facts to a requested lesson without approving Dictionary facts.
 * Publish still performs its own fresh checks and creates an immutable snapshot. */
export async function connectApprovedLessonWord(db: Db, actor: string, skill: string, wordId: string, senseId: string) {
  const environment = ingReviewEnvironment();
  if (!environment || !supportsApprovedLessonConnection(skill)) throw new Error("Choose a supported Schwa or root lesson.");
  const [authority, requests, vetoes, exclusions, bundles] = await Promise.all([
    loadTeachingDictionaryEvidenceAuthorityForWords(db, environment, [wordId], skill),
    loadLessonReviewRequests(db, skill),
    loadCurrentPairDeassignments({ client: db, environmentKey: environment, pairs: [{ canonicalWordId: wordId, microSkillKey: skill }] }),
    db.from("teaching_dictionary_bulk_review_exclusions").select("canonical_word_id")
      .eq("environment_key", environment).eq("micro_skill_key", skill).eq("canonical_word_id", wordId),
    loadReviewedMeaningBundles(db, [wordId]),
  ]);
  if (exclusions.error) throw new Error("Could not verify this lesson selection.");
  if (vetoes.has(canonicalPairKey(wordId, skill)) || exclusions.data.length) throw new Error("This word was removed. Explicitly assign it again before connecting it.");
  if (!requests.has(wordId) && !authority.relationships.some(r => r.canonicalWordId === wordId && r.microSkillKey === skill))
    throw new Error("Assign this word to the lesson first.");
  const bundle = bundles.find(b => b.wordId === wordId);
  const sense = bundle?.senseSet.senses.find(s => s.id === senseId);
  if (!bundle?.sourceSenseReviewedAt || !sense || sense.partOfSpeech === "root") throw new Error("Choose an existing approved teaching meaning.");
  // Preserve reviewed Schwa decisions. Never guess a target letter or sound.
  const fields = isSchwaWorkbookSkill(skill) ? (await loadSchwaWorkbookFacts(db, skill, [wordId])).get(wordId) : undefined;
  if (isSchwaWorkbookSkill(skill) && !fields) throw new Error("Review the Schwa activity target first.");
  if (fields) {
    const errors = parseSchwaWorkbookFacts(bundle.displayWord, fields).errors;
    if (errors.length) throw new Error(errors.join(" "));
    const [saved, version, fingerprint] = await Promise.all([
      db.from("teaching_dictionary_manager_drafts").select("payload").eq("canonical_word_id", wordId)
        .eq("source_reference", SCHWA_WORKBOOK_SOURCE).contains("payload", { skillKeys: [skill] })
        .order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("teaching_dictionary_route_content_versions").select("content").eq("canonical_word_id", wordId)
        .eq("micro_skill_key", skill).eq("route_id", "weak_vowel_word_lab")
        .order("published_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle(),
      db.rpc("teaching_dictionary_schwa_sense_fingerprint", { p_word: wordId, p_sense: senseId }),
    ]);
    if (saved.error || version.error || fingerprint.error) throw new Error("Could not verify the saved Schwa activity decisions.");
    const previous = saved.data?.payload as WordDraftPayload | undefined;
    const prior = (version.data?.content as unknown as RouteContentDraft | undefined)?.content.weakVowel as WeakVowelRouteFactsV1 | undefined;
    const unchangedPronunciation = schwaDraftPronunciationMatches(previous, bundle, senseId, skill);
    if (!unchangedPronunciation && (!fingerprint.data || prior?.canonicalSenseId !== senseId || prior.canonicalSenseFingerprint !== fingerprint.data))
      throw new Error("The selected pronunciation changed. Review its weak-vowel target and activity decisions before publishing; the Dictionary facts remain approved.");
  }
  const result = await saveBulkSkillApprovalsAsActor({ microSkillKey: skill, applyWordIds: [wordId], excludeWordIds: [],
    clearWordIds: [], deassignWordIds: [], senseIds: { [wordId]: senseId }, requestId: randomUUID(),
    workbookReadback: true, allowReassignment: false, sourceKind: "teaching_dictionary_import" }, actor);
  if (!result.ok) throw new Error(result.blocked[0]?.reason ?? result.error ?? "Could not connect the approved meaning.");
  if (fields) await stageSchwaWorkbookDraft(db, actor, bundle, skill, senseId, fields);
  return { wordId, senseId };
}
