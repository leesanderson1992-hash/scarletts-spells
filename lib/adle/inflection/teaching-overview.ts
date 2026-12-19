import type { TeachingPageConfig } from "@/components/adle/first-impression/teaching-pages";
import type { DegreeWord } from "./contracts";
import type { ComparativeLessonV1 } from "./contracts";
import { canonicalStructureBlockers, parseSyllableBreakdown, targetOccurrences } from "@/lib/teaching-dictionary-manager/authoring";
import { stressPatternErrors } from "@/lib/teaching-dictionary-manager/stress-pattern";
import { emptyMorphology, type WordDraftPayload } from "@/lib/teaching-dictionary-manager/contracts";

/** Introduction examples are frozen supporting facts, never additional queued targets. */
export interface ComparisonTeachingReference {
  canonicalWordId: string;
  word: string;
  partOfSpeech: "adjective" | "adverb" | "determiner";
  facts: NonNullable<DegreeWord["facts"]>;
}

export const COMPARISON_OVERVIEW_WORDS = [
  "good", "better", "best", "bad", "worse", "worst", "far", "farther", "further", "farthest", "furthest",
  "little", "less", "least", "many", "much", "more", "most",
  "fast", "faster", "fastest", "beautiful", "small", "smaller", "smallest", "clever", "cleverer", "cleverest",
  "interesting", "expensive", "nice", "nicer", "nicest", "big", "bigger", "biggest", "happy", "happier", "happiest",
] as const;

export function comparisonOverviewBlockers(words: readonly ComparisonTeachingReference[]): string[] {
  const blockers: string[] = [];
  for (const spelling of COMPARISON_OVERVIEW_WORDS) {
    const matches = words.filter(w => w.word === spelling);
    if (matches.length !== 1) { blockers.push(`${spelling}: select one approved published teaching meaning.`); continue; }
    const word = matches[0], f = word.facts;
    const pos = ["little", "less", "least", "many", "much", "more", "most"].includes(spelling) ? "determiner"
      : ["far", "farther", "further", "farthest", "furthest"].includes(spelling) ? "adverb" : "adjective";
    if (!word.canonicalWordId || !f?.senseId || !f.meaning?.trim() || word.partOfSpeech !== pos
      || !f.pronunciation?.ipa || !f.pronunciation.spokenSyllableCount || !f.pronunciation.stressPattern
      || stressPatternErrors(f.pronunciation.stressPattern, f.pronunciation.spokenSyllableCount).length
      || parseSyllableBreakdown(spelling, f.spokenDivisions)?.length !== f.pronunciation.spokenSyllableCount
      || !f.parts?.length || !f.wordSum?.trim()
      || canonicalStructureBlockers({...emptyMorphology(), analysisStatus:"approved", parts:f.parts, joins:f.joins,
        transformations:f.transformations as WordDraftPayload["canonicalMorphology"]["transformations"], wordSum:f.wordSum}, spelling).length
      || !f.dictationSentence || !targetOccurrences(f.dictationSentence, spelling).includes(f.dictationTargetTokenIndex))
      blockers.push(`${spelling}: resolve the selected meaning, pronunciation/stress, divisions, parts and dictation facts.`);
  }
  if (new Set(words.map(w => w.canonicalWordId)).size !== words.length) blockers.push("Use one supporting reference per Dictionary word identity.");
  if (words.some(w => !(COMPARISON_OVERVIEW_WORDS as readonly string[]).includes(w.word))) blockers.push("Keep the supporting closure scoped to the reviewed overview examples.");
  return blockers;
}

/** Called only after the reviewed reference closure passes; does not grant approval. */
export function irregularComparisonOverviewPages(words: readonly ComparisonTeachingReference[]): readonly TeachingPageConfig[] {
  const blockers = comparisonOverviewBlockers(words);
  if (blockers.length) throw new Error(blockers.join(" "));
  return [
    { id:"comparison", type:"teaching", centered:true, title:"Comparative and superlative",
      paragraphs:["A comparative compares two things, people, quantities or distances.", "A superlative picks out the greatest degree in a group."],
      sections:[{tone:"gold", heading:"Helpful sentence clues", paragraphs:["‘Than’ often helps you spot a comparative. ‘The’ often comes before a superlative. These are useful clues in our examples, not rules for every sentence."]}] },
    { id:"irregular-comparison-overview-v2", type:"teaching", centered:true, comparisonTeachingLayout:"overview", title:"Irregular comparatives and superlatives",
      paragraphs:["Most adjectives form the comparative and superlative with -er / -est or more / most."],
      sections:[
        {heading:"Regular patterns", paragraphs:[], comparisonFamilies:[["fast","faster","fastest"],["beautiful","more beautiful","most beautiful"]]},
        {heading:"Irregular comparison families", tone:"gold", paragraphs:["A small group of common words does not follow these regular patterns. These are known as irregular comparatives and superlatives.", "Some of the most important examples are:"],
          comparisonFamilies:[["good","better","best"],["bad","worse","worst"],["far","farther / further","farthest / furthest"],["little","less","least"],["many / much","more","most"]],
          afterParagraphs:["Here, little means a small amount, rather than small in size. Many and much also compare quantities; far and its forms here compare physical distance.", "These forms are extremely common, so they are worth learning as complete comparison families rather than trying to apply the normal comparative rules."]},
      ] },
    { id:"comparison-rules-overview-v2", type:"teaching", centered:true, comparisonTeachingLayout:"rules", title:"Comparative & Superlative rules", paragraphs:[],
      sections:[
        {heading:"Short adjectives", paragraphs:["Most one-syllable adjectives, and some two-syllable adjectives, use -er for the comparative and -est for the superlative:"], comparisonFamilies:[["small","smaller","smallest"],["fast","faster","fastest"],["clever","cleverer","cleverest"]]},
        {heading:"Longer adjectives", tone:"gold", paragraphs:["Most adjectives with three or more syllables, and many two-syllable adjectives, use more and most:"], comparisonFamilies:[["interesting","more interesting","most interesting"],["expensive","more expensive","most expensive"]]},
        {heading:"Common spelling changes", paragraphs:["Some regular adjectives need a spelling change:"], comparisonFamilies:[["nice","nicer","nicest"],["big","bigger","biggest"],["happy","happier","happiest"]],
          comparisonNotes:["Drop a final e.","For these one-syllable adjectives, double the final consonant after one vowel letter representing a short vowel. Final w, x and y do not double.","Change consonant + y to i."]},
      ] },
  ];
}

/** Keep every activity, queued target and its selected facts intact. Issued input is never mutated. */
export function withIrregularComparisonOverview(lesson: ComparativeLessonV1, words: readonly ComparisonTeachingReference[]): ComparativeLessonV1 {
  if (lesson.families.some(f => f.rule !== "irregular")) throw new Error("The irregular overview belongs to the irregular micro-skill.");
  const pages = irregularComparisonOverviewPages(words);
  return structuredClone({...lesson, teachingReferences:words, teaching:{...lesson.teaching,pages}});
}
