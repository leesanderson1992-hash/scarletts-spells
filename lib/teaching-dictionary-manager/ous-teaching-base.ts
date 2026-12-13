import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CanonicalPart } from "./canonical-morphology";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { ousCompleteBaseSpelling, type OusTeachingBase } from "./ous-teaching-base-facts";

/** Read only the selected meaning's approved families. A similar spelling or
 * an unrelated family label is never enough to select a base meaning. */
export async function loadOusTeachingBase(db: SupabaseClient, parts: readonly CanonicalPart[], connectedFamilyKeys: readonly string[]): Promise<OusTeachingBase | undefined> {
  const spelling = ousCompleteBaseSpelling(parts);
  const keys = [...new Set(connectedFamilyKeys.filter(Boolean))];
  if (!spelling || !keys.length) return undefined;
  const families = await db.from("teaching_dictionary_families_with_current_meaning")
    .select("family_key,revision,base_lemma,base_meaning,canonical_base_word_id,canonical_base_sense_id")
    .in("family_key", keys).eq("base_kind", "free_base").eq("is_current_family", true).eq("review_status", "approved");
  if (families.error) throw new Error("Could not check the approved complete-base family. Saved facts are retained; retry before publishing.");
  const matching = (families.data ?? []).filter(f => f.base_lemma?.toLocaleLowerCase("en-GB") === spelling.toLocaleLowerCase("en-GB")
    && f.canonical_base_word_id && f.canonical_base_sense_id && f.base_meaning?.trim());
  if (!matching.length) return undefined;
  const ids = [...new Set(matching.map(f => f.canonical_base_word_id as string))];
  const bundles = await loadReviewedMeaningBundles(db, ids);
  const candidates = matching.flatMap(family => {
    const bundle = bundles.find(b => b.wordId === family.canonical_base_word_id && b.displayWord === spelling && b.sourceSenseReviewedAt);
    const sense = bundle?.senseSet.senses.find(s => s.id === family.canonical_base_sense_id && ["verb", "noun", "adjective"].includes(s.partOfSpeech));
    const analysis = bundle?.analyses.find(a => a.senseId === sense?.id && (a.familyKey === family.family_key || a.familyLinks?.some(link => link.familyKey === family.family_key)));
    if (!bundle || !sense || !analysis || analysis.parts.map(part => part.surfaceText).join("") !== spelling) return [];
    return [{ wordId: bundle.wordId, displayWord: bundle.displayWord, senseId: sense.id,
      senseSet: { senses: [sense], pronunciations: bundle.senseSet.pronunciations.filter(p => p.id === sense.pronunciationId) },
      familyKey: family.family_key, familyMeaning: family.base_meaning, familyRevision: family.revision, reviewedAt: bundle.sourceSenseReviewedAt } satisfies OusTeachingBase];
  });
  // Several meanings/families need editorial selection; keep the root meanwhile.
  return candidates.length === 1 ? candidates[0] : undefined;
}
