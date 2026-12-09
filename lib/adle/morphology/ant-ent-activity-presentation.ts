import type { MorphologyWordSnapshot } from "./payload";

/** Only display a change already evidenced by the frozen canonical base part. */
export function antEntBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText, ending = word.affixText;
  if (!base || !stem || !ending || !["ant", "ent"].includes(ending) || base === stem || word.displayWord !== `${stem}${ending}`
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  const explanation = base.endsWith("e") && stem === base.slice(0, -1) ? `Drop the final silent e before adding -${ending}.`
    : base.endsWith("ate") && stem === base.slice(0, -3) ? `Change the -ate ending to -${ending}.`
      : "Apply the reviewed spelling change shown in this word's parts.";
  return { base, stem, ending, result: word.displayWord, explanation };
}
