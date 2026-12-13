import { frozenWordPartTexts } from "./frozen-word-part-texts";
import { cianSpellingEnding } from "./cian-activity-presentation";
import { ionSpellingEnding } from "./ion-activity-presentation";
import type { MorphologyWordSnapshot } from "./payload";

/** Changes are evidenced by the frozen source and surface parts, not inferred
 * from the last letters of an unrelated word. -ious/-eous remain spelling labels. */
export function ousBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText, suffix = word.parts.at(-1);
  if (!base || !stem || suffix?.role !== "suffix" || suffix.sourceText !== "ous" || suffix.text !== "ous"
    || word.affixText !== "ous" || word.displayWord !== `${stem}ous`
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  const explanation = /y$/u.test(base) && stem === `${base.slice(0, -1)}i` ? "Change the final y to i before adding -ous."
    : base.endsWith("e") && stem === base.slice(0, -1) ? "Drop the final silent e before adding -ous."
    : base.endsWith("our") && stem === `${base.slice(0, -3)}or` ? "Change -our to -or before adding -ous."
    : base.endsWith("e") && stem === `${base.slice(0, -1)}i` ? "For this spelling, change the final e to i before adding -ous." : null;
  return explanation ? { base, stem, ending: "ous", result: word.displayWord, explanation } : null;
}

export function ousSpellingRule(word: MorphologyWordSnapshot) {
  const changed = ousBuildTransformation(word);
  if (changed) return changed.explanation;
  const base = word.semanticBaseText;
  if (!base || word.teachingBaseText !== base || word.affixText !== "ous" || word.displayWord !== `${base}ous`) return undefined;
  return base.endsWith("ge") ? "Keep the final e to preserve the soft g sound, then add -ous."
    : `Just add -ous without changing ${base}.`;
}

export function canonicalOusActivityMeaning(word: Pick<MorphologyWordSnapshot, "parts" | "baseMeaning" | "semanticBaseText"> | undefined): string | null {
  const suffix = word?.parts.at(-1), meaning = word?.baseMeaning.trim();
  if (!meaning || suffix?.role !== "suffix" || !["ous", "ious", "eous"].includes(suffix.sourceText)) return null;
  const gloss = suffix.gloss?.trim().replace(/[.!]$/u, "").toLowerCase();
  const frame = gloss === "full of" ? "Full of" : gloss === "having" ? "Having"
    : gloss === "full of or having" ? "Full of or having"
    : gloss === "having the qualities of" ? "Having the qualities of" : undefined;
  return frame ? `${frame} ${meaning[0].toLowerCase()}${meaning.slice(1)}` : null;
}

/** An ending-pattern view over immutable, published word facts. It does not
 * redefine the morpheme boundary or infer eligibility from final letters. */
export function ousSpellingEnding(word: MorphologyWordSnapshot) {
  const suffix = word.parts.at(-1), stem = word.teachingBaseText;
  if (!word.semanticBaseText || !stem || word.affixPosition !== "after"
    || suffix?.role !== "suffix" || !["ous", "ious", "eous"].includes(suffix.sourceText)
    || !["ous", "ious", "eous"].includes(word.affixText ?? "") || ![suffix.sourceText, suffix.text].includes(word.affixText ?? "") || !suffix.text || word.displayWord !== `${stem}${suffix.text}`
    || word.parts.map(part => part.text).join("") !== word.displayWord) return null;
  const ending = word.displayWord.endsWith("eous") ? "eous" : word.displayWord.endsWith("ious") ? "ious" : "ous";
  const splitPoint = word.displayWord.length - ending.length;
  if (splitPoint <= 0) return null;
  return { base: word.endingOnly ? word.displayWord.slice(0, splitPoint) : word.semanticBaseText, ending, result: word.displayWord, splitPoint,
    explanation: ending === "eous" && word.displayWord === `${word.semanticBaseText}ous` && word.semanticBaseText.endsWith("e")
      ? `The spelling ending is -eous. The e is already in ${word.semanticBaseText}; keep it and add -ous.`
      : `The finished word ends in -${ending}.` };
}

/** Shared by Cleaver and Cover Check, so the two activities mark one ending. */
export function morphologyActivitySplitPoints(skill: string | undefined, word: MorphologyWordSnapshot): number[] {
  const ending = skill === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? ousSpellingEnding(word) : skill === "D4_MOR_SUFFIXES_ION_NOUNS" ? ionSpellingEnding(word) : skill === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? cianSpellingEnding(word) : null;
  return ending ? [ending.splitPoint] : word.splitPoints;
}

/** Build the canonical suffix onto every predecessor; ending spelling cuts belong to Cleaver. */
export function ousBuildEnding(word: MorphologyWordSnapshot) {
  if (word.endingOnly) return ousSpellingEnding(word);
  const parts = frozenWordPartTexts(word), ending = parts.at(-1);
  if (!ending || !["ous", "ious", "eous"].includes(ending) || parts.length < 2 || !word.displayWord.endsWith(ending))
    return ousSpellingEnding(word);
  return { base: parts.slice(0, -1).join(""), ending, result: word.displayWord,
    splitPoint: word.displayWord.length - ending.length, explanation: `Add -${ending} to the parts before it.` };
}
