/** Whole-word spelling reminders have approved meanings, but do not pretend
 * that an opaque word has a free base plus a suffix. Freeze them at Publish. */
export type SuffixSpellingReference = {
  wordId: string; senseId: string; displayWord: string; definition: string;
  familyKey?: string; baseText?: string;
};

export const OUS_SPELLING_REFERENCE_WORDS = ["curious", "gorgeous"] as const;

export function ousSpellingReferencesValid(references: readonly SuffixSpellingReference[] | undefined): references is readonly SuffixSpellingReference[] {
  return Array.isArray(references) && references.length === OUS_SPELLING_REFERENCE_WORDS.length
    && OUS_SPELLING_REFERENCE_WORDS.every((word, index) => {
      const reference = references[index];
      return reference?.displayWord === word && Boolean(reference.wordId && reference.senseId && reference.definition?.trim());
    });
}

export const ABLE_SPELLING_REFERENCE_WORDS = ["flexible"] as const;
export function ableSpellingReferencesValid(references: readonly SuffixSpellingReference[] | undefined): references is readonly SuffixSpellingReference[] {
  return Array.isArray(references) && references.length === 1 && references[0]?.displayWord === "flexible"
    && Boolean(references[0].wordId && references[0].senseId && references[0].definition?.trim());
}


export const ANT_ENT_REFERENCE_SPECS = [
  { word: "observation", partOfSpeech: "noun", base: "observe" },
  { word: "hesitation", partOfSpeech: "noun", base: "hesitate" },
  { word: "confidential", partOfSpeech: "adjective", base: "confide" },
  { word: "residential", partOfSpeech: "adjective", base: "reside" },
  { word: "innocent", partOfSpeech: "adjective" },
  { word: "intelligent", partOfSpeech: "adjective" },
  { word: "frequent", partOfSpeech: "adjective" },
] as const;
export function antEntReferencesValid(refs: readonly SuffixSpellingReference[] | undefined): refs is readonly SuffixSpellingReference[] {
  return Array.isArray(refs) && refs.length === ANT_ENT_REFERENCE_SPECS.length && ANT_ENT_REFERENCE_SPECS.every((spec, index) => {
    const ref = refs[index];
    return ref?.displayWord === spec.word && Boolean(ref.wordId && ref.senseId && ref.definition?.trim())
      && (!("base" in spec) || ref.baseText === spec.base && Boolean(ref.familyKey));
  });
}
