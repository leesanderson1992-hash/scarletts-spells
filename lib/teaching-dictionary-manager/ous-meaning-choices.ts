import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { OUS_SKILL, ousMeaningChoiceKey, parseOusMeaningActivity, type OusMeaningChoice } from "./ous-meaning-activity";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { loadLessonReviewRequests } from "./lesson-review-requests";

/** Bounded by the words on this page. Learner readers never read this table. */
export async function loadOusMeaningChoices(db: SupabaseClient, ids: readonly string[]) {
  const choices = new Map<string, OusMeaningChoice>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const result = await db.from("teaching_dictionary_ous_meaning_choices")
      .select("canonical_word_id,sense_id,activity,revision").in("canonical_word_id", [...ids.slice(offset, offset + 100)]);
    if (result.error) throw new Error("Could not load saved meaning activities. Your Dictionary facts are retained.");
    for (const row of result.data ?? []) choices.set(ousMeaningChoiceKey(row.canonical_word_id, row.sense_id),
      { activity: parseOusMeaningActivity(row.activity)!, revision: row.revision });
  }
  return choices;
}

export async function saveOusMeaningChoice(db: SupabaseClient, actor: string, input: {
  wordId: string; senseId: string; activity: unknown; expectedRevision?: string;
}) {
  const activity = parseOusMeaningActivity(input.activity);
  if (!activity || !isUuid(input.wordId) || !input.senseId || input.senseId.length > 200
    || input.expectedRevision && !isUuid(input.expectedRevision)) throw new Error("Choose a valid meaning activity for this word meaning.");
  const saved = await db.rpc("save_teaching_dictionary_ous_meaning_choice", {
    p_word_id: input.wordId, p_sense_id: input.senseId, p_activity: activity,
    p_expected_revision: input.expectedRevision || null, p_actor: actor,
  });
  if (saved.error || typeof saved.data !== "string") {
    if (saved.error?.message.includes("TEACHING_MEANING_ACTIVITY_CHANGED"))
      throw new Error("The meaning activity changed since this workbook or page was opened. Your facts are saved; check the current choice in Bulk review or on the word page.");
    throw new Error("Could not save the meaning activity. Your Dictionary facts are retained; retry this choice in Bulk review.");
  }
  return { activity, revision: saved.data };
}

export type OusMeaningActivityRow = { id: string; word: string; senseId: string; definition: string;
  activity: OusMeaningChoice["activity"] | ""; revision: string };

/** Show each selected teaching meaning, even while its family is unresolved. */
export async function loadOusMeaningActivityRows(db: SupabaseClient, words: readonly { id: string; word: string }[]) {
  if (!words.length) return [];
  const ids = words.map(word => word.id);
  const [bundles, choices, requests] = await Promise.all([
    (async () => {
      const bundles = [];
      for (let offset = 0; offset < ids.length; offset += 100) bundles.push(...await loadReviewedMeaningBundles(db, ids.slice(offset, offset + 100)));
      return bundles;
    })(), loadOusMeaningChoices(db, ids), loadLessonReviewRequests(db, OUS_SKILL),
  ]);
  const byId = new Map(bundles.map(bundle => [bundle.wordId, bundle]));
  return words.flatMap(word => {
    const bundle = byId.get(word.id);
    const requestedSense = requests.get(word.id)?.sense_id;
    const senses = (bundle?.senseSet.senses ?? []).filter(sense => requestedSense ? sense.id === requestedSense : true);
    if (!senses.length) return [{ ...word, senseId: "", definition: "Save or select the Dictionary teaching meaning before choosing its activity.", activity: "", revision: "" } satisfies OusMeaningActivityRow];
    return senses.map(sense => {
      const choice = choices.get(ousMeaningChoiceKey(word.id, sense.id));
      return { ...word, senseId: sense.id, definition: sense.definition,
        activity: choice?.activity ?? "", revision: choice?.revision ?? "" } satisfies OusMeaningActivityRow;
    });
  });
}
