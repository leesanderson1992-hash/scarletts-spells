import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { DIA_PREFIX_SKILL, prefixOriginExplanation } from "./dia-prefix";
import { prefixWorkbookChoice } from "./prefix-workbook";

/** Choices persist independently of readiness. No word fact, family, pair or
 * activation is approved here; blocked whole-word analyses remain blocked. */
export async function saveDiaPrefixChoice(db: SupabaseClient, actor: string, wordId: string,
  senseId: string, meaning: string, origin?: string) {
  const environment = ingReviewEnvironment();
  if (!environment || !prefixWorkbookChoice(DIA_PREFIX_SKILL, meaning))
    throw new Error("Choose a reviewed dia- meaning.");
  const previous = await db.from("teaching_dictionary_prefix_lesson_choices")
    .select("origin_explanation").eq("environment_key", environment)
    .eq("canonical_word_id", wordId).eq("micro_skill_key", DIA_PREFIX_SKILL).eq("sense_id", senseId).maybeSingle();
  if (previous.error) throw new Error("Could not read the saved prefix choices.");
  const result = await db.from("teaching_dictionary_prefix_lesson_choices").upsert({
    environment_key: environment, canonical_word_id: wordId, micro_skill_key: DIA_PREFIX_SKILL,
    sense_id: senseId, meaning_bin_key: meaning,
    origin_explanation: prefixOriginExplanation(origin) || previous.data?.origin_explanation || "",
    reviewed_by: actor,
  }, { onConflict: "environment_key,canonical_word_id,micro_skill_key,sense_id" });
  if (result.error) throw new Error("Dictionary facts are saved. Retry to save the prefix teaching choices.");
}

export async function loadDiaPrefixChoice(db: SupabaseClient, wordId: string, senseId: string) {
  const environment = ingReviewEnvironment();
  if (!environment) return null;
  const result = await db.from("teaching_dictionary_prefix_lesson_choices")
    .select("meaning_bin_key,origin_explanation").eq("environment_key", environment)
    .eq("canonical_word_id", wordId).eq("micro_skill_key", DIA_PREFIX_SKILL).eq("sense_id", senseId).maybeSingle();
  if (result.error) throw new Error("Could not read the saved prefix choices.");
  return result.data;
}
