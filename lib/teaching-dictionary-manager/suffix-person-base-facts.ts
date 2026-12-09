import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";

/** A reviewed field/quality can be the complete base above a deeper root. */
export function suffixPersonBaseMeaning(source: SuffixAdjectiveSource | undefined) {
  const sense = source?.senseSet?.senses.find(s => s.id === source.senseId && ["noun", "adjective"].includes(s.partOfSpeech));
  return source?.wordId && source.familyKey && source.reviewedAt && sense?.definition.trim()
    ? { text: source.displayWord, meaning: sense.definition } : undefined;
}

export function suffixPersonBaseLessonFacts(source: SuffixAdjectiveSource | undefined) {
  const meaning = suffixPersonBaseMeaning(source);
  return source && meaning ? { wordId: source.wordId, senseId: source.senseId, familyKey: source.familyKey, ...meaning } : null;
}
