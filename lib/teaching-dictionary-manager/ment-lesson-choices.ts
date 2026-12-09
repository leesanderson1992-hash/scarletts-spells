import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MENT_SKILL, mentExplanation } from "./ment-lesson-facts";

export type MentLessonChoice = { versionId: string; senseId: string | null; explanation: string };

/** Read only these words' latest lesson decisions; never load all lesson history. */
export async function loadMentLessonChoices(db: SupabaseClient, ids: readonly string[]) {
  const choices = new Map<string, MentLessonChoice>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const result = await db.from("teaching_dictionary_current_ment_lesson_choices")
      .select("canonical_word_id,version_id,sense_id,explanation").in("canonical_word_id", [...ids.slice(offset, offset + 100)]);
    if (result.error) throw new Error("Could not load the saved -ment explanations.");
    for (const row of result.data ?? []) choices.set(row.canonical_word_id,
      { versionId: row.version_id, senseId: row.sense_id, explanation: mentExplanation(row.explanation) });
  }
  return choices;
}

export { MENT_SKILL };

export type MentExplanationRow = { id: string; word: string; senseId: string; definition: string; versionId: string; explanation: string; canEdit: boolean };

export async function loadMentExplanationRows(db: SupabaseClient, words: readonly { id: string; word: string }[]): Promise<MentExplanationRow[]> {
  if (!words.length) return [];
  const ids = words.map(word => word.id);
  const [{ loadReviewedMeaningBundles }, { loadLessonReviewRequests }] = await Promise.all([import("./multi-sense-export"), import("./lesson-review-requests")]);
  const [choices, bundles, requests] = await Promise.all([loadMentLessonChoices(db, ids), loadReviewedMeaningBundles(db, ids), loadLessonReviewRequests(db, MENT_SKILL)]);
  return words.map(word => {
    const bundle = bundles.find(bundle => bundle.wordId === word.id);
    const choice = choices.get(word.id);
    const senseId = requests.get(word.id)?.sense_id ?? choice?.senseId
      ?? (bundle?.senseSet.senses.length === 1 ? bundle.senseSet.senses[0].id : "");
    const sense = bundle?.senseSet.senses.find(sense => sense.id === senseId);
    return { ...word, senseId, definition: sense?.definition ?? "", versionId: choice?.versionId ?? "",
      explanation: choice?.senseId === senseId ? choice.explanation : "",
      canEdit: Boolean(sense && bundle?.sourceSenseReviewedAt && bundle.analyses.some(analysis => analysis.senseId === senseId && analysis.familyKey)) };
  });
}
