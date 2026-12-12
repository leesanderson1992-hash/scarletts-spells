import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";

/** A complete verb before the final suffix can contain earlier morphemes. */
export function suffixImmediateBaseMeaning(source: SuffixAdjectiveSource | undefined) {
  const sense = source?.senseSet?.senses.find(s => s.id === source.senseId && s.partOfSpeech === "verb");
  return source?.wordId && source.familyKey && source.reviewedAt && sense?.definition.trim()
    ? { text: source.displayWord, meaning: sense.definition } : undefined;
}

/** Stress comes from the selected approved verb pronunciation, frozen in the lesson. */
export function suffixImmediateBaseStressPattern(source: SuffixAdjectiveSource | undefined) {
  const sense = source?.senseSet.senses.find(s => s.id === source.senseId && s.partOfSpeech === "verb");
  return source?.senseSet.pronunciations.find(p => p.id === sense?.pronunciationId)?.stressPattern;
}

/** Ignore provenance timestamps and pronunciations unused by this activity. */
export function suffixImmediateBaseLessonFacts(source: SuffixAdjectiveSource | undefined, includeStress = false) {
  const meaning = suffixImmediateBaseMeaning(source);
  return source && meaning ? { wordId: source.wordId, senseId: source.senseId, familyKey: source.familyKey, ...meaning, ...(includeStress ? { baseStressPattern: suffixImmediateBaseStressPattern(source) } : {}) } : null;
}
