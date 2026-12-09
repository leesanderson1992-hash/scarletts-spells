import type { MorphologyWordSnapshot } from "./payload";

/** Lesson framing, not a replacement for either approved Dictionary definition. */
export function nessMeaningFrame(base: string) {
  return `The state or quality of being ${base}.`;
}

/** Owner-requested activity wording; preserve the approved base definition. */
export function nessActivityMeaning(baseDefinition: string) {
  return `Being ${baseDefinition}`;
}

/** Only reveal the y→i change actually present in the frozen word spelling. */
export function nessBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText;
  const stem = word.teachingBaseText;
  if (!base || !stem || !base.endsWith("y") || stem !== `${base.slice(0, -1)}i`
    || word.displayWord !== `${stem}ness`
    || !word.parts.some(part => part.role === "suffix" && part.sourceText === "ness" && part.text === "ness")
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  return { base, stem, ending: "ness", result: word.displayWord,
    explanation: "Change the final y to i before adding -ness." };
}
