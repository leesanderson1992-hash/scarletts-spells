import type { MorphologyWordSnapshot } from "./payload";

/** The lesson cut groups reviewed morphology; it does not rewrite that analysis. */
export function lyBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText, ending = word.affixText, suffix = word.parts.at(-1);
  if (!base || !stem || !ending || !["ly", "ally"].includes(ending) || suffix?.role !== "suffix"
    || !["ly", "ally"].includes(suffix.sourceText) || suffix.text !== ending || word.displayWord !== `${stem}${ending}`
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  const explanation = ending === "ally" && base.endsWith("ic") && stem === base ? "For a word ending in -ic, add -ally."
    : ending === "ly" && /[^aeiou]y$/u.test(base) && stem === `${base.slice(0, -1)}i` ? "Change the final y to i before adding -ly."
    : ending === "ly" && /[^aeiou]le$/u.test(base) && stem === base.slice(0, -2) ? "Change final -le to -ly: replace the final e with y."
    : ending === "ly" && base.endsWith("e") && stem === base.slice(0, -1) ? "For this exception, drop the final e before adding -ly." : null;
  return explanation ? { base, stem, ending, result: word.displayWord, explanation } : null;
}

export function lySpellingRule(word: MorphologyWordSnapshot) {
  const changed = lyBuildTransformation(word);
  if (changed) return changed.explanation;
  const base = word.semanticBaseText;
  if (!base || word.teachingBaseText !== base || word.displayWord !== `${base}ly`) return undefined;
  return base.endsWith("e") ? "Keep the final silent e and add -ly." : `Just add -ly without changing ${base}.`;
}

/** Canonical suffix meaning licenses the owner's literal adjective-to-adverb frame. */
export function canonicalLyActivityMeaning(word: Pick<MorphologyWordSnapshot, "parts" | "semanticBaseText"> | undefined): string | null {
  const suffix = word?.parts.at(-1), base = word?.semanticBaseText;
  if (!base || suffix?.role !== "suffix" || !["ly", "ally"].includes(suffix.sourceText)
    || !/^in (?:a |the |that |this )?(?:certain |particular )?(?:way|manner)[.!]?$/iu.test(suffix.gloss?.trim() ?? "")) return null;
  return `In ${/^[aeiou]/iu.test(base) ? "an" : "a"} ${base} way.`;
}
