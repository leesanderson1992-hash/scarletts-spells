import type { MorphologyWordSnapshot } from "./payload";

/** Reveal only the drop-e spelling change evidenced in the published word parts. */
export function alBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText;
  if (!base?.endsWith("e") || !stem || stem !== base.slice(0, -1) || word.displayWord !== `${stem}al`
    || word.parts.filter(part => part.role === "suffix" && part.sourceText === "al" && part.text === "al").length !== 1
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  return { base, stem, ending: "al", result: word.displayWord, explanation: "Drop the final e before adding -al." };
}

/** Compose the teaching choice from the selected canonical suffix and base meanings. */
export function canonicalAlActivityMeaning(word: Pick<MorphologyWordSnapshot, "parts" | "baseMeaning" | "semanticBaseText"> | undefined): string | null {
  if (!word) return null;
  const suffixes = word.parts.filter(part => part.role === "suffix" && part.sourceText === "al" && part.text === "al");
  const frame = suffixes.length === 1 ? suffixes[0].gloss?.trim().replace(/[.!]$/u, "") : undefined;
  if (!frame || !/^(to do with|connected (with|to)|relating to)$/iu.test(frame)) return null;
  const separator = word.baseMeaning.indexOf(":");
  const definition = separator >= 0 && word.baseMeaning.slice(0, separator).trim().toLowerCase() === word.semanticBaseText?.toLowerCase()
    ? word.baseMeaning.slice(separator + 1).trim() : word.baseMeaning.trim();
  return definition ? `${frame[0].toUpperCase()}${frame.slice(1)} ${definition[0].toLowerCase()}${definition.slice(1)}` : null;
}
