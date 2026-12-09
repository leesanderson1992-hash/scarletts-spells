import type { MorphologyWordSnapshot } from "./payload";

/** A spelling ending can cross the true suffix boundary: music + ian, for example. */
export function cianSpellingEnding(word: MorphologyWordSnapshot) {
  const suffix = word.parts.at(-1), base = word.semanticBaseText;
  if (!base || word.affixPosition !== "after" || suffix?.role !== "suffix" || !["ian", "ician"].includes(suffix.sourceText ?? "")
    || word.affixText !== "cian" || !word.displayWord.endsWith("cian")
    || word.parts.map(part => part.text).join("") !== word.displayWord) return null;
  const components = (word.componentMeaningFallback || word.semanticBaseKind === "root") ? word.canonicalWordSum?.split(" → ")[0]?.split(" + ").slice(0, -1).join(" + ") : undefined;
  return { base: components || base, ending: "cian", result: word.displayWord, splitPoint: word.displayWord.length - 4,
    explanation: `The spelling ending is -cian. Use the reviewed word sum to see the actual suffix and any spelling change.` };
}

export function cianBuildTransformation(word: MorphologyWordSnapshot) {
  const pattern = cianSpellingEnding(word), suffix = word.parts.at(-1)?.sourceText;
  if (!pattern || !suffix || (word.componentMeaningFallback || word.semanticBaseKind === "root")) return null;
  const base = pattern.base, stem = word.displayWord.slice(0, -suffix.length);
  if (base === stem) return null;
  const explanation = base.endsWith("cs") && stem === base.slice(0, -1)
    ? "Remove the final s before adding -ian. The finished word has the -cian spelling ending."
    : suffix === "ician" && base.endsWith("y") && stem === base.slice(0, -1)
      ? "In this word, remove the final y and add -ician. Remember the -cian spelling ending."
      : "Use this word's reviewed spelling change and word sum. Remember the -cian spelling ending.";
  return { base, stem, ending: suffix, result: word.displayWord, explanation };
}

/** Literal approved-component frame, never a replacement Dictionary definition. */
export function canonicalCianActivityMeaning(word: Pick<MorphologyWordSnapshot, "semanticBaseKind" | "componentMeaningFallback" | "baseMeaning" | "parts"> | undefined) {
  if (!word?.componentMeaningFallback && word?.semanticBaseKind !== "root") return null;
  const suffix = word.parts.at(-1);
  const meaning = suffix?.gloss?.trim(), rootMeaning = word.baseMeaning?.trim();
  return suffix?.role === "suffix" && meaning && rootMeaning
    ? meaning + " " + rootMeaning[0].toLowerCase() + rootMeaning.slice(1) : null;
}
