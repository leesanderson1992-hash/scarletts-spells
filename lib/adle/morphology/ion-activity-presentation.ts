import { frozenWordPartTexts } from "./frozen-word-part-texts";
import { ateIonResult } from "./ion-formation";
import type { MorphologyWordSnapshot } from "./payload";

/** The spelling cut crosses the true -ion boundary; approved source parts remain intact. */
export function ionSpellingEnding(word: MorphologyWordSnapshot) {
  const suffix = word.parts.at(-1), base = word.semanticBaseText;
  if (!base || word.affixPosition !== "after" || suffix?.role !== "suffix" || !["ion", "tion", "sion", "ssion"].includes(suffix.sourceText ?? "")
    || (word.displayWord.endsWith("ation") && !ateIonResult(base, word.displayWord)) || word.parts.map(part => part.text).join("") !== word.displayWord) return null;
  const ending = ["ssion", "tion", "sion"].find(ending => word.displayWord.endsWith(ending));
  if (!ending || word.affixText !== ending || (suffix.sourceText !== "ion" && suffix.sourceText !== ending)) return null;
  const splitPoint = word.displayWord.length - ending.length;
  if (splitPoint <= 0) return null;
  return { base, ending, result: word.displayWord, splitPoint,
    explanation: suffix.sourceText === "ion"
      ? `The spelling ending is -${ending}. The suffix in the word parts is -ion; the earlier letters may belong to the base.`
      : `The spelling ending is -${ending}. Use the reviewed word sum to see the suffix, connector and any spelling change.` };
}

export function ionBuildTransformation(word: MorphologyWordSnapshot) {
  const ending = ionSpellingEnding(word);
  if (!ending) return null;
  const suffix = word.parts.at(-1)!.sourceText;
  const base = ending.base, stem = word.displayWord.slice(0, -suffix.length);
  const sourceParts = frozenWordPartTexts(word);
  const connector = suffix !== "ion" && sourceParts.at(-2) === "i" && sourceParts.at(-1) === suffix;
  if (base === stem) return null;
  const explanation = connector && stem === base + "i"
    ? `Add the connector i before -${suffix}.`
    : connector && base.endsWith("e") && stem === base.slice(0, -1) + "i"
      ? `Drop the final e, then add the connector i before -${suffix}.`
      : base.endsWith("e") && stem === base.slice(0, -1)
    ? "Drop the final e before adding -ion."
    : base.endsWith("mit") && stem === `${base.slice(0, -1)}ss`
      ? "Change the final t to ss before adding -ion."
      : base.endsWith("de") && stem === `${base.slice(0, -2)}s`
        ? "Replace the final -de with s before adding -ion."
        : base.endsWith("d") && stem === `${base.slice(0, -1)}s`
          ? "Change the final d to s before adding -ion."
          : base.endsWith("d") && stem === `${base.slice(0, -1)}t`
            ? "In this word, change the final d to t before adding -ion. Remember this exception."
            : "Apply the reviewed base spelling shown in the word parts before adding -ion.";
  return { base, stem, ending: suffix, result: word.displayWord, explanation };
}
