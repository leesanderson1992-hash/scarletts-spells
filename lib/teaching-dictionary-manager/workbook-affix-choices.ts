import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { reviewedAffixMeanings } from "./affix-meanings";

/** Reuse the same reviewed catalogue as the word editor; never invent a gloss on export. */
export async function loadWorkbookAffixChoices(db: SupabaseClient) {
  const [prefixes, suffixes, meanings] = await Promise.all([
    db.from("canonical_teaching_dictionary_prefix_profiles").select("prefix_choices").eq("row_status", "active").eq("review_status", "approved_for_first_exposure"),
    db.from("canonical_teaching_dictionary_suffix_profiles").select("micro_skill_key,meaning_bins").eq("row_status", "active").eq("review_status", "approved_for_first_exposure"),
    db.from("canonical_teaching_dictionary_affix_meanings").select("part_kind,source_text,gloss").eq("row_status", "active").eq("review_status", "approved"),
  ]);
  if (prefixes.error || suffixes.error || meanings.error) throw new Error("Could not load reviewed affix choices.");
  return {
    prefix: reviewedAffixMeanings(prefixes.data ?? [], [], meanings.data ?? [], "prefix"),
    suffix: reviewedAffixMeanings([], suffixes.data ?? [], meanings.data ?? [], "suffix"),
  };
}
