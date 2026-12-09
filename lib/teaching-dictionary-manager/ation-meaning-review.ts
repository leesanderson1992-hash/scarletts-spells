import "server-only";
import { randomUUID } from "node:crypto";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ATION_MEANING_CHOICES } from "@/lib/adle/morphology/ation-activity-presentation";
import { loadAbleIbleWorkbook, stageAbleIbleWord } from "./able-ible-review";
import { loadReviewedMeaningBundles } from "./multi-sense-export";

export async function saveAtionMeaningAsActor(db: SupabaseClient, actorId: string, input: {
  wordId: string; senseId: string; reviewedAt: string; meaning: string;
}) {
  if (!isUuid(input.wordId) || input.senseId.length > 200) throw new Error("Choose a reviewed word meaning.");
  if (!(ATION_MEANING_CHOICES as readonly string[]).includes(input.meaning)) throw new Error("Choose one of the three suffix meanings.");
  const [bundle] = await loadReviewedMeaningBundles(db, [input.wordId]);
  if (!bundle?.sourceSenseReviewedAt || bundle.sourceSenseReviewedAt !== input.reviewedAt)
    throw new Error("This word has changed. Refresh before saving its suffix meaning.");
  const analysis = bundle.analyses.find(row => row.senseId === input.senseId);
  const sense = bundle.senseSet.senses.find(row => row.id === input.senseId);
  const suffix = analysis?.parts.at(-1);
  if (sense?.partOfSpeech !== "noun" || !suffix || suffix.kind !== "suffix" || !["ation", "ion"].includes(suffix.sourceText)
    || !bundle.displayWord.endsWith("ation")) throw new Error("Review this word's -ation analysis on its word page first.");
  const choice = await db.from("canonical_teaching_dictionary_affix_meanings").select("id")
    .eq("part_kind", "suffix").eq("source_text", suffix.sourceText).eq("gloss", input.meaning)
    .eq("row_status", "active").eq("review_status", "approved").maybeSingle();
  if (choice.error || !choice.data) throw new Error("This suffix meaning is not in the reviewed Dictionary affix list. Refresh the word review.");
  if (suffix.gloss === input.meaning) return { reviewedAt: bundle.sourceSenseReviewedAt, message: "This suffix meaning is already saved." };
  suffix.gloss = input.meaning;
  const imported = await db.rpc("import_reviewed_teaching_dictionary_word", {
    p_request_id: randomUUID(), p_word_id: bundle.wordId, p_display_word: bundle.displayWord,
    p_expected_reviewed_at: input.reviewedAt, p_sense_set: bundle.senseSet, p_analyses: bundle.analyses,
    p_actor: actorId, p_source_reference: "Admin selected shared suffix meaning in -ation Bulk review",
  });
  if (imported.error) throw new Error("Could not save the suffix meaning. Refresh and retry.");
  const current = await loadAbleIbleWorkbook(db, [input.wordId]);
  const updated = current.bundles[0];
  let message = "Saved in the Dictionary. Publish the lesson update when your review is complete.";
  try {
    await stageAbleIbleWord(db, actorId, updated, input.senseId, current.suffixFacts.get(input.wordId)!, "D4_MOR_SUFFIXES_ATION");
  } catch {
    message = "Suffix meaning saved in the Dictionary. Complete the remaining word facts before publishing.";
  }
  return { reviewedAt: updated.sourceSenseReviewedAt, message };
}
