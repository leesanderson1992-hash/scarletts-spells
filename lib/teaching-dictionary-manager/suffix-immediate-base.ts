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
  let word = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .eq("normalised_word", spelling).eq("dialect_code", "en-GB").eq("row_status", "active").maybeSingle();
  if (word.error) throw new Error("Could not check the complete base word.");
  let restoredFinalE = false;
  const stemParts = parts.slice(0, -1);
  if (!word.data && stemParts.at(-1)?.kind === "root" && !spelling.endsWith("e")) {
    word = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
      .eq("normalised_word", spelling + "e").eq("dialect_code", "en-GB").eq("row_status", "active").maybeSingle();
    if (word.error) throw new Error("Could not check the complete base word.");
    restoredFinalE = Boolean(word.data);
  }
  if (!word.data) { if (optional) return undefined; throw new Error("Review the complete base word before publishing this suffix lesson."); }
  const [bundle] = await loadReviewedMeaningBundles(db, [word.data.id]);
  const verbSenses = bundle?.senseSet.senses.filter(s => s.partOfSpeech === "verb" && bundle.analyses.some(a => a.senseId === s.id && a.familyKey
      && (!restoredFinalE || reviewedFinalEBaseMatches(stemParts, word.data!.display_word, a)))) ?? [];
  const matchingFamily = verbSenses.filter(s => bundle?.analyses.some(a => a.senseId === s.id && a.familyKey === familyKey));
  // A complete free verb can have its own reviewed family while the derived
  // word preserves a deeper bound-root family (invent versus in + vent + ion).
  // Matching reviewed source parts and one reviewed verb sense are required; an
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

/** Restore an e only when the approved base's own analysis proves it. This
 * keeps super + vis + ion canonical while selecting reviewed supervise. */
function reviewedFinalEBaseMatches(stem: readonly CanonicalPart[], word: string,
  analysis: { parts: readonly CanonicalPart[]; transformations: readonly { sourcePartId: string; sourceText: string; surfaceText: string }[] }) {
  const candidate = analysis.parts, last = candidate.at(-1), original = stem.at(-1);
  return Boolean(last && original && candidate.length === stem.length
    && candidate.map(p => p.surfaceText).join("") === word
    && candidate.every((p, i) => p.kind === stem[i].kind && p.sourceText === stem[i].sourceText
      && (i === candidate.length - 1 ? p.surfaceText === stem[i].surfaceText + "e" : p.surfaceText === stem[i].surfaceText))
    && analysis.transformations.some(t => t.sourcePartId === last.id
      && t.sourceText === last.sourceText && t.surfaceText === last.surfaceText));
}
