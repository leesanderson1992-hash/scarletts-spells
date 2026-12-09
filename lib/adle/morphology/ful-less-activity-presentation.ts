import type { MorphologyWordSnapshot } from "./payload";

/** The selected canonical part supplies the meaning, never its final letters.
 * Keep unsupported/verb-based legacy senses for the later Dictionary review. */
export function canonicalFulLessActivityMeaning(word: Pick<MorphologyWordSnapshot, "parts" | "baseMeaning" | "semanticBaseText"> | undefined): string | null {
  if (!word) return null;
  const suffixes = word.parts.filter(part => part.role === "suffix" && ["ful", "less"].includes(part.sourceText) && part.sourceText === part.text);
  if (suffixes.length !== 1 || !suffixes[0].gloss?.trim()) return null;
  const frame = suffixes[0].gloss.trim().replace(/[.!]$/u, "");
  if (!/\b(of|having|without|lacking|by)$/iu.test(frame)) return null;
  const separator = word.baseMeaning.indexOf(":");
  const definition = separator >= 0 && word.baseMeaning.slice(0, separator).trim().toLowerCase() === word.semanticBaseText?.toLowerCase()
    ? word.baseMeaning.slice(separator + 1).trim() : word.baseMeaning.trim();
  if (!definition || /^to\s+/iu.test(definition)) return null;
  return `${frame[0].toUpperCase()}${frame.slice(1)} ${definition[0].toLowerCase()}${definition.slice(1)}`;
}

/** Only animate a spelling change evidenced by the frozen source and surface. */
export function fulLessBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText;
  const suffixes = word.parts.filter(part => part.role === "suffix" && ["ful", "less"].includes(part.sourceText) && part.text === part.sourceText);
  if (!base || !stem || base === stem || suffixes.length !== 1 || !base.endsWith("y") || stem !== `${base.slice(0, -1)}i`
    || word.displayWord !== `${stem}${suffixes[0].text}` || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  return { base, stem, ending: suffixes[0].text, result: word.displayWord, explanation: `Change the final y to i before adding -${suffixes[0].text}.` };
}
