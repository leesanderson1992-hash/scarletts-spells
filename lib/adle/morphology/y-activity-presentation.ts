import type { MorphologyWordSnapshot } from "./payload";

/** Show the complete base, then only the spelling change evidenced in the snapshot. */
export function yBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText;
  const suffixes = word.parts.filter(part => part.role === "suffix" && part.sourceText === "y" && part.text === "y");
  if (!base || !stem || base === stem || suffixes.length !== 1 || word.displayWord !== `${stem}y`
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  const explanation = base.endsWith("e") && stem === base.slice(0, -1) ? "Drop the final e before adding -y."
    : /[bcdfghjklmnpqrstvz]$/u.test(base) && stem === base + base.slice(-1) ? `Double the final ${base.slice(-1)} before adding -y.` : null;
  return explanation ? { base, stem, ending: "y", result: word.displayWord, explanation } : null;
}
