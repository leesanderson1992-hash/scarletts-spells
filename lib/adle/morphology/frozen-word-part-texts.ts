import type { MorphologyWordSnapshot } from "./payload";

/** Source spellings from this immutable lesson, including parts grouped for teaching. */
export function frozenWordPartTexts(word: MorphologyWordSnapshot): string[] {
  const ending = " → " + word.displayWord;
  const sum = word.canonicalWordSum;
  if (sum?.endsWith(ending)) {
    const parts = sum.slice(0, -ending.length).split(" + ");
    if (parts.every(part => part.trim())) return parts;
  }
  return word.partsMeaning?.components.map(part => part.text) ?? word.parts.map(part => part.sourceText);
}
