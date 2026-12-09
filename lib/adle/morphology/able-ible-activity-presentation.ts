import type { MorphologyWordSnapshot } from "./payload";

/** Show only spelling changes evidenced by the immutable source/surface parts. */
export function ableIbleBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText, suffix = word.parts.at(-1);
  if (!base || !stem || suffix?.role !== "suffix" || !["able", "ible"].includes(suffix.sourceText)
    || suffix.text !== suffix.sourceText || word.affixText !== suffix.text
    || word.displayWord !== `${stem}${suffix.text}`
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  const explanation = base.endsWith("y") && stem === `${base.slice(0, -1)}i`
    ? `Change the final y to i before adding -${suffix.text}.`
    : base.endsWith("e") && stem === base.slice(0, -1)
      ? `Drop the final silent e before adding -${suffix.text}.`
      : stem === `${base}${base.at(-1)}`
        ? `Double the final ${base.at(-1)} before adding -${suffix.text}.` : null;
  return explanation ? { base, stem, ending: suffix.text, result: word.displayWord, explanation } : null;
}

export function ableIbleSpellingRule(word: MorphologyWordSnapshot) {
  const change = ableIbleBuildTransformation(word);
  if (change) return change.explanation;
  const base = word.semanticBaseText, suffix = word.parts.at(-1);
  if (!base || word.teachingBaseText !== base || suffix?.role !== "suffix"
    || !["able", "ible"].includes(suffix.sourceText) || suffix.text !== suffix.sourceText
    || word.displayWord !== `${base}${suffix.text}`) return undefined;
  return suffix.text === "able" && /[cg]e$/u.test(base)
    ? `Keep the final e to preserve the soft sound, then add -able.`
    : `Add -${suffix.text} without changing the ${word.semanticBaseKind === "root" ? "root" : "base word"} ${base}.`;
}
