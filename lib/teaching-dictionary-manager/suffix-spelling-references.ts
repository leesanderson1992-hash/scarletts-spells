import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { ANT_ENT_REFERENCE_SPECS, OUS_SPELLING_REFERENCE_WORDS, type SuffixSpellingReference } from "./suffix-spelling-reference-facts";

/** Scoped named words; called while preparing a reviewed publication, never by
 * the learner's runtime reader. Unpublished edits cannot enter issued lessons. */
export async function loadOusSpellingReferences(db: SupabaseClient, referenceWords: readonly string[] = OUS_SPELLING_REFERENCE_WORDS): Promise<SuffixSpellingReference[]> {
  const words = await db.from("canonical_teaching_dictionary_words").select("id,normalised_word")
    .in("normalised_word", [...referenceWords]).eq("dialect_code", "en-GB")
    .eq("row_status", "active").eq("review_status", "approved_for_first_exposure");
  if (words.error || words.data.length !== referenceWords.length)
    throw new Error(`Review ${referenceWords.join(" and ")} in the Dictionary before publishing these spelling reminders.`);
  const bundles = await loadReviewedMeaningBundles(db, words.data.map(word => word.id));
  return referenceWords.map(word => {
    const bundle = bundles.find(bundle => bundle.wordId === words.data.find(row => row.normalised_word === word)?.id);
    const senses = bundle?.senseSet.senses.filter(sense => sense.partOfSpeech === "adjective" && sense.definition.trim()) ?? [];
    if (!bundle?.sourceSenseReviewedAt || senses.length !== 1 || !bundle.analyses.some(analysis => analysis.senseId === senses[0].id && analysis.familyKey))
      throw new Error(`Resolve the approved adjective meaning and family for ${word} in the Dictionary.`);
    return { wordId: bundle.wordId, senseId: senses[0].id, displayWord: word, definition: senses[0].definition };
  });
}


/** Whole-word reminders never assert new parts. Family clues additionally
 * require a reviewed meaning-family anchor, and all values freeze at Publish. */
export async function loadAntEntTeachingReferences(db: SupabaseClient): Promise<SuffixSpellingReference[]> {
  const words = await db.from("canonical_teaching_dictionary_words").select("id,normalised_word")
    .in("normalised_word", ANT_ENT_REFERENCE_SPECS.map(spec => spec.word)).eq("dialect_code", "en-GB")
    .eq("row_status", "active").eq("review_status", "approved_for_first_exposure");
  if (words.error || words.data.length !== ANT_ENT_REFERENCE_SPECS.length) throw new Error("Review the seven -ant/-ent teaching reference words in the Dictionary.");
  const bundles = await loadReviewedMeaningBundles(db, words.data.map(word => word.id));
  const keys = [...new Set(bundles.flatMap(bundle => bundle.analyses.map(analysis => analysis.familyKey)).filter(Boolean))];
  const families = keys.length ? await db.from("teaching_dictionary_families_with_current_meaning").select("family_key,base_lemma,review_status,is_current_family").in("family_key", keys) : { data: [], error: null };
  if (families.error) throw new Error("Could not verify the -ant/-ent teaching families.");
  return ANT_ENT_REFERENCE_SPECS.map(spec => {
    const bundle = bundles.find(bundle => bundle.wordId === words.data.find(row => row.normalised_word === spec.word)?.id);
    const senses = bundle?.senseSet.senses.filter(sense => sense.partOfSpeech === spec.partOfSpeech && sense.definition.trim()) ?? [];
    const sense = senses[0];
    if (!bundle?.sourceSenseReviewedAt || senses.length !== 1 || !sense) throw new Error(`Review the selected ${spec.partOfSpeech} meaning for ${spec.word}.`);
    const analysis = bundle.analyses.find(analysis => analysis.senseId === sense.id);
    const family = families.data.find(family => family.family_key === analysis?.familyKey && family.review_status === "approved" && family.is_current_family);
    if ("base" in spec && family?.base_lemma !== spec.base) throw new Error(`Resolve the ${spec.base} family connection for ${spec.word}.`);
    return { wordId: bundle.wordId, senseId: sense.id, displayWord: spec.word, definition: sense.definition,
      ...("base" in spec ? { familyKey: family!.family_key, baseText: spec.base } : {}) };
  });
}
