import type { DictionarySenseSet } from "./senses";

export type SuffixAdjectiveSource = {
  wordId: string; displayWord: string; senseId: string; senseSet: DictionarySenseSet;
  familyKey: string; reviewedAt: string;
};

export function suffixAdjectiveMeaning(source: SuffixAdjectiveSource | undefined) {
  const senseId = source?.senseId;
  const sense = (Array.isArray(source?.senseSet?.senses) ? source.senseSet.senses : []).find(sense => sense.id === senseId && sense.partOfSpeech === "adjective");
  return source && sense ? { text: source.displayWord, meaning: sense.definition } : undefined;
}

/** Only the source facts actually used by this lesson affect unchanged import. */
export function suffixAdjectiveLessonFacts(source: SuffixAdjectiveSource | undefined) {
  return source ? { wordId: source.wordId, senseId: source.senseId, familyKey: source.familyKey,
    ...suffixAdjectiveMeaning(source) } : null;
}
