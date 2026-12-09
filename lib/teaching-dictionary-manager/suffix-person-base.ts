import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CanonicalPart } from "./canonical-morphology";
import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";
import { loadReviewedMeaningBundles } from "./multi-sense-export";

/** Freeze a same-family complete base at Publish. Never flatten approved roots. */
export async function loadSuffixPersonBase(db: SupabaseClient, parts: readonly CanonicalPart[], familyKey: string): Promise<SuffixAdjectiveSource | undefined> {
  if (parts.length <= 2) return undefined;
  const spelling = parts.slice(0, -1).map(part => part.sourceText).join("");
  const names = spelling.endsWith("c") ? [spelling, `${spelling}s`] : [spelling];
  const words = await db.from("canonical_teaching_dictionary_words").select("id,normalised_word")
    .in("normalised_word", names).eq("dialect_code", "en-GB").eq("row_status", "active");
  if (words.error) throw new Error("Could not check the complete -cian base word.");
  const bundles = await loadReviewedMeaningBundles(db, words.data.map(w => w.id));
  const candidates = bundles.flatMap(bundle => bundle.sourceSenseReviewedAt ? bundle.senseSet.senses.flatMap(sense => {
    const analysis = bundle.analyses.find(a => a.senseId === sense.id && a.familyKey === familyKey);
    const surface = analysis?.parts.map(p => p.surfaceText).join("");
    return analysis && ["noun", "adjective"].includes(sense.partOfSpeech) && surface === bundle.displayWord
      ? [{ bundle, sense, analysis }] : [];
  }) : []);
  const fields = candidates.filter(c => c.bundle.displayWord === `${spelling}s` && c.sense.partOfSpeech === "noun");
  const selected = fields.length ? fields : candidates.filter(c => c.bundle.displayWord === spelling);
  // Missing or ambiguous complete bases use approved component meanings.
  // Keep the follow-up visible without selecting an arbitrary sense.
  if (selected.length !== 1) return undefined;
  const { bundle, sense, analysis } = selected[0];
  return { wordId: bundle.wordId, displayWord: bundle.displayWord, senseId: sense.id,
    senseSet: { senses: [sense], pronunciations: bundle.senseSet.pronunciations.filter(p => p.id === sense.pronunciationId) },
    familyKey: analysis.familyKey, reviewedAt: bundle.sourceSenseReviewedAt };
}
