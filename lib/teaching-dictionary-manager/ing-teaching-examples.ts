import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { IngDictionaryWordV1 } from "@/lib/adle/ing/contracts";
import { REGULAR_ING_EXAMPLE_BASES, regularIngTeachingPages, type RegularIngTeachingV2 } from "@/lib/adle/ing/regular-teaching";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { ingCanonicalFacts } from "./ing-canonical-facts";

/** Read only the bounded example spellings not already supplied by the selected lesson pool. */
export async function loadRegularIngTeachingExamples(db: SupabaseClient, pool: readonly IngDictionaryWordV1[]) {
  const examples = new Map<string, RegularIngTeachingV2["examples"][number]>();
  for (const w of pool) {
    if (w.facts) examples.set(w.word, { word: w.word, canonicalWordId: w.canonicalWordId, facts: w.facts });
  }
  const bases = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .in("normalised_word", [...REGULAR_ING_EXAMPLE_BASES]).eq("dialect_code", "en-GB").eq("row_status", "active").eq("review_status", "approved_for_first_exposure");
  if (bases.error) throw Error("Could not read the approved teaching-example bases.");
  for (const w of pool) if (w.baseFacts) {
    const b = bases.data.find(b => b.display_word === w.base);
    if (b) examples.set(w.base, { word: w.base, canonicalWordId: b.id, facts: w.baseFacts });
  }
  const spellings = REGULAR_ING_EXAMPLE_BASES.flatMap(b => [b, b + "ing"]);
  const missing = spellings.filter(s => !examples.has(s));
  const words = missing.length ? await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .in("normalised_word", missing).eq("dialect_code", "en-GB").eq("row_status", "active").eq("review_status", "approved_for_first_exposure") : { data: [], error: null };
  if (words.error) throw Error("Could not read the approved teaching examples.");
  const ids = words.data.map(w => w.id);
  const [bundles, metadata] = await Promise.all([loadReviewedMeaningBundles(db, ids), ids.length ? db.from("canonical_teaching_dictionary_word_metadata")
    .select("canonical_word_id,written_syllable_breakdown").in("canonical_word_id", ids).eq("row_status", "active").eq("review_status", "approved_for_first_exposure").order("created_at", { ascending: false }) : { data: [], error: null }]);
  if (metadata.error) throw Error("Could not read the approved example pronunciation divisions.");
  const blockers: string[] = [];
  // Derived forms first, so an ambiguous base can reuse the exact meaning in its approved part.
  for (const spelling of [...missing].sort((a, b) => Number(b.endsWith("ing")) - Number(a.endsWith("ing")))) {
    const bundle = bundles.find(b => b.displayWord === spelling);
    const gloss = examples.get(spelling + "ing")?.facts.parts.find(p => p.kind === "base" && p.sourceText === spelling)?.gloss;
    const senses = bundle?.senseSet.senses.filter(s => s.partOfSpeech === "verb" && (!gloss || s.definition === gloss)) ?? [];
    const facts = senses.length === 1 ? ingCanonicalFacts(bundle, senses[0].id, metadata.data.find(m => m.canonical_word_id === bundle!.wordId)?.written_syllable_breakdown ?? "") : null;
    if (!facts || !bundle) blockers.push(`${spelling}: approve its selected verb meaning, pronunciation, parts and spoken divisions.`);
    else examples.set(spelling, { word: spelling, canonicalWordId: bundle.wordId, facts });
  }
  if (blockers.length) return { regularTeaching: undefined, teachingBlockers: blockers };
  const regularTeaching: RegularIngTeachingV2 = { version: 2, examples: spellings.map(s => examples.get(s)!) };
  try { regularIngTeachingPages(regularTeaching); } catch { return { regularTeaching: undefined, teachingBlockers: ["Recheck the exact approved base meaning and -ing parts for the teaching examples."] }; }
  return { regularTeaching, teachingBlockers: [] as string[] };
}
