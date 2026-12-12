import type { MorphologyWordSnapshot } from "./payload";
import { frozenWordPartTexts } from "./frozen-word-part-texts";

/** Only display a change already evidenced by the frozen canonical base part. */
export function antEntBuildTransformation(word: MorphologyWordSnapshot) {
  const stem = word.teachingBaseText, ending = word.affixText;
  const parts = frozenWordPartTexts(word);
  // A grouped teaching part can name only the root while its surface includes
  // prefixes. Compare the whole frozen pre-suffix form, not that root alone.
  const base = parts.at(-1) === ending ? parts.slice(0, -1).join("") : word.semanticBaseText;
  if (!base || !stem || !ending || !["ant", "ent"].includes(ending) || base === stem || word.displayWord !== `${stem}${ending}`
    || !word.parts.some(part => part.text === stem && (part.sourceText === base || parts.length > 2 && part.start === 0))) return null;
  const explanation = base.endsWith("e") && stem === base.slice(0, -1) ? `Drop the final silent e before adding -${ending}.`
    : base.endsWith("ate") && stem === base.slice(0, -3) ? `Change the -ate ending to -${ending}.`
      : "Apply the reviewed spelling change shown in this word's parts.";
  return { base, stem, ending, result: word.displayWord, explanation };
}
