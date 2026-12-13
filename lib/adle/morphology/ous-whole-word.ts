/** A reviewed whole-word analysis may support ending spelling, never an invented root. */
export function isOusWholeWordAnalysis(word: string, parts: readonly unknown[]) {
  const part = parts.length === 1 ? parts[0] : undefined;
  return Boolean(part && typeof part === "object" && "sourceText" in part && part.sourceText === word
    && (("kind" in part && part.kind === "base") || ("role" in part && part.role === "base"))
    && (("surfaceText" in part && part.surfaceText === word) || ("text" in part && part.text === word))
    && /(?:ous|ious|eous)$/u.test(word));
}
export function ousWholeWordRuntimeAllowed(skill: string, word: { displayWord: string; endingOnly?: boolean; meaningActivity?: string }, parts: readonly unknown[]) {
  return skill === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && word.endingOnly === true && word.meaningActivity === "meaning_match" && isOusWholeWordAnalysis(word.displayWord, parts);
}
