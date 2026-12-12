import { ionConnectorBaseSpelling } from "@/lib/adle/morphology/ion-formation";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CanonicalPart } from "./canonical-morphology";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";

/** Scoped source lookup at Publish; learner readers use the frozen result. */
export async function loadSuffixImmediateBase(db: SupabaseClient, parts: readonly CanonicalPart[], familyKey: string, allowDistinctReviewedFamily = false, optional = false, options: { selection?: { wordId: string; senseId: string }; includeSimple?: boolean } = {}): Promise<SuffixAdjectiveSource | undefined> {
  if (parts.length <= 2 && !options.includeSimple) return undefined;
  const spelling = ionConnectorBaseSpelling(parts) ?? parts.slice(0, -1).map(part => part.sourceText).join("");
  const word = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .eq("normalised_word", spelling).eq("dialect_code", "en-GB").eq("row_status", "active").maybeSingle();
  if (word.error) throw new Error("Could not check the complete base word.");
  if (!word.data) { if (optional) return undefined; throw new Error("Review the complete base word before publishing this suffix lesson."); }
  const [bundle] = await loadReviewedMeaningBundles(db, [word.data.id]);
  const verbSenses = bundle?.senseSet.senses.filter(s => s.partOfSpeech === "verb" && bundle.analyses.some(a => a.senseId === s.id && a.familyKey)) ?? [];
  const matchingFamily = verbSenses.filter(s => bundle?.analyses.some(a => a.senseId === s.id && a.familyKey === familyKey));
  // A complete free verb can have its own reviewed family while the derived
  // word preserves a deeper bound-root family (invent versus in + vent + ion).
  // Exact source-part spelling and one reviewed verb sense are required; an
  // ambiguous verb still needs an explicit meaning/family resolution.
  if (options.selection && options.selection.wordId !== word.data.id)
    throw new Error("The selected complete base word changed. Choose its current approved meaning.");
  const eligible = matchingFamily.length || !allowDistinctReviewedFamily ? matchingFamily : verbSenses;
  const senses = options.selection ? eligible.filter(s => s.id === options.selection!.senseId) : eligible;
  const analysis = bundle?.analyses.find(a => a.senseId === senses[0]?.id);
  if (!bundle?.sourceSenseReviewedAt || senses.length !== 1 || !analysis?.familyKey) {
    if (optional) return undefined;
    throw new Error("Resolve the complete base word's approved verb meaning and family.");
  }
  return { wordId: bundle.wordId, displayWord: bundle.displayWord, senseId: senses[0].id,
    senseSet: { senses, pronunciations: bundle.senseSet.pronunciations.filter(p => p.id === senses[0].pronunciationId) },
    familyKey: analysis.familyKey, reviewedAt: bundle.sourceSenseReviewedAt };
}
