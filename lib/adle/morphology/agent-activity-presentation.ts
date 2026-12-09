import type { MorphologyWordSnapshot } from "./payload";

export function agentBaseSpellingRule(base: string, stem: string, ending: string) {
  return base === stem ? `Just add -${ending}.`
    : base.endsWith("e") && stem === base.slice(0, -1)
      ? `Drop the final e before adding -${ending}.`
      : stem === `${base}${base.at(-1)}`
        ? `Double the final ${base.at(-1)} before adding -${ending}.`
        : base.endsWith("y") && stem === `${base.slice(0, -1)}i`
          ? `Change the final y to i before adding -${ending}.`
          : "Apply the reviewed spelling change shown in this word's parts.";
}

/** Explain only spelling changes evidenced by the frozen canonical base. */
export function agentBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText, ending = word.affixText;
  if (!base || !stem || !ending || !["er", "or", "ar"].includes(ending) || base === stem
    || word.displayWord !== `${stem}${ending}`
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  const explanation = agentBaseSpellingRule(base, stem, ending);
  return { base, stem, ending, result: word.displayWord, explanation };
}
