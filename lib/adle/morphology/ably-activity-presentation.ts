import type { MorphologyWordSnapshot } from "./payload";

/** Spelling-ending choices over a frozen approved adjective and -ly analysis. */
export function ablySpellingEnding(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, suffix = word.parts.at(-1);
  const ending = base?.endsWith("able") ? "ably" : base?.endsWith("ible") ? "ibly" : undefined;
  if (!base || !ending || word.affixPosition !== "after" || word.affixText !== ending
    || suffix?.role !== "suffix" || suffix.sourceText !== "ly" || suffix.text !== ending
    || word.displayWord !== `${base.slice(0, -1)}y`
    || word.parts.map(part => part.text).join("") !== word.displayWord) return null;
  return { base, baseLabel: "Adjective", ending, result: word.displayWord,
    splitPoint: word.displayWord.length - ending.length,
    explanation: `Start with ${base}. Replace the final e with y: -${ending === "ably" ? "able → -ably" : "ible → -ibly"}.` };
}

/** The visible letter replacement is separate from the canonical morphemes. */
export function ablyBuildTransformation(word: MorphologyWordSnapshot) {
  const choice = ablySpellingEnding(word);
  return choice ? { base: choice.base, stem: choice.result, ending: "", result: choice.result,
    explanation: "Replace the adjective’s final e with y to form the adverb." } : null;
}
