import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CanonicalPart } from "./canonical-morphology";
import type { DictionarySenseSet } from "./senses";

import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { reuseApprovedLegacyDictionaryFacts } from "./reuse-approved-legacy-facts";
import { auditCanonicalMorphology } from "./canonical-morphology";
import { lyAdjectiveSpelling } from "./suffix-adjective-source-facts";
import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";

/** The source adjective is shared Dictionary content, frozen alongside the
 * derived word. Do not invent its meaning from the root's gloss. */
export async function loadSuffixAdjectiveSource(db: SupabaseClient, parts: readonly CanonicalPart[], familyKey: string, derivedWord: string, mode: "ably" | "ity" | "ly" = "ably"): Promise<SuffixAdjectiveSource | undefined> {
  if (mode === "ly") return loadLyAdjectiveSource(db, parts, familyKey, derivedWord);
  const beforeSuffix = parts.slice(0, -1);
  const anchor = beforeSuffix.find(part => part.kind === "base" || part.kind === "root");
  if (mode === "ity" && parts.length === 2) return undefined; // The reviewed free adjective supplies the meaning.
  if (mode === "ably" && parts.length === 2 && anchor && /(?:able|ible)$/.test(anchor.sourceText)) return undefined; // Reviewed free adjective anchor already supplies the meaning.
  if (mode === "ably" && !/(?:ably|ibly)$/.test(derivedWord)) throw new Error("Review the related -able or -ible adjective for this adverb.");
  if (mode === "ity" && (parts.at(-1)?.sourceText !== "ity" || beforeSuffix.map(part => part.surfaceText).join("") + "ity" !== derivedWord))
    throw new Error("Review the word parts before adding -ity.");
  const spelling = mode === "ity" ? beforeSuffix.slice(0, -1).map(part => part.surfaceText).join("") + beforeSuffix.at(-1)?.sourceText
    : derivedWord.slice(0, -1) + "e";
  const word = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .eq("normalised_word", spelling.toLowerCase()).eq("dialect_code", "en-GB").eq("row_status", "active").maybeSingle();
  if (word.error || !word.data) throw new Error("Add or review the related adjective in the Dictionary before publishing this suffix lesson.");
  const [review, families] = await Promise.all([
    db.from("teaching_dictionary_reviewed_sense_sets").select("sense_set,reviewed_at").eq("canonical_word_id", word.data.id).maybeSingle(),
    reviewedSpellingFamilyMemberships(db, { wordIds: [word.data.id] }).select("sense_id,family_key")
      .eq("canonical_word_id", word.data.id).eq("family_key", familyKey),
  ]);
  const set = review.data?.sense_set as DictionarySenseSet | undefined;
  const senses = set?.senses.filter(sense => sense.partOfSpeech === "adjective" &&
    families.data?.some(row => row.sense_id === sense.id)) ?? [];
  if (review.error || families.error || !set || !review.data?.reviewed_at || senses.length !== 1)
    throw new Error("Resolve the related adjective's approved meaning and family in the Dictionary before publishing this suffix lesson.");
  return { wordId: word.data.id, displayWord: word.data.display_word, senseId: senses[0].id,
    senseSet: { senses, pronunciations: set.pronunciations.filter(pronunciation => pronunciation.id === senses[0].pronunciationId) },
    familyKey, reviewedAt: review.data.reviewed_at };
}


async function loadLyAdjectiveSource(db: SupabaseClient, parts: readonly CanonicalPart[], familyKey: string, derivedWord: string): Promise<SuffixAdjectiveSource> {
  const spelling = lyAdjectiveSpelling(parts, derivedWord);
  const word = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .eq("normalised_word", spelling.toLowerCase()).eq("dialect_code", "en-GB").eq("row_status", "active")
    .eq("review_status", "approved_for_first_exposure").maybeSingle();
  if (word.error) throw new Error("Could not load the approved supporting adjective.");
  if (!word.data) throw new Error(`Add the missing adjective “${spelling}” to the Dictionary. Existing parts remain unchanged.`);
  let [bundle] = await loadReviewedMeaningBundles(db, [word.data.id]);
  if (!bundle) {
    // Read-only representation of existing approvals. No fact or part is saved
    // merely because another word needs this adjective for a lesson.
    try { bundle = await reuseApprovedLegacyDictionaryFacts(db, "", word.data.id, false); }
    catch { throw new Error(`Resolve the missing approved adjective facts for “${spelling}”. Existing approvals and parts remain unchanged.`); }
  }
  const adjectives = bundle?.senseSet.senses.filter(sense => sense.partOfSpeech === "adjective" &&
    bundle.analyses.some(analysis => analysis.senseId === sense.id && auditCanonicalMorphology({
      parts: analysis.parts, joins: analysis.joins, displayWord: bundle.displayWord, linkedToFamily: false
    }).status === "canonical")) ?? [];
  const matched = adjectives.filter(sense => bundle.analyses.some(analysis => analysis.senseId === sense.id &&
    (analysis.familyKey === familyKey || analysis.familyLinks?.some(link => link.familyKey === familyKey))));
  const choices = matched.length ? matched : adjectives;
  if (!bundle?.sourceSenseReviewedAt || choices.length !== 1)
    throw new Error(`Choose the approved adjective meaning of “${spelling}” for this lesson; keep its existing Dictionary parts.`);
  const sense = choices[0], analysis = bundle.analyses.find(analysis => analysis.senseId === sense.id)!;
  return { wordId: bundle.wordId, displayWord: bundle.displayWord, senseId: sense.id,
    senseSet: { senses: [sense], pronunciations: bundle.senseSet.pronunciations.filter(p => p.id === sense.pronunciationId) },
    familyKey: analysis.familyKey, reviewedAt: bundle.sourceSenseReviewedAt,
    morphology: { parts: analysis.parts, joins: analysis.joins, transformations: analysis.transformations, wordSum: analysis.wordSum } };
}
