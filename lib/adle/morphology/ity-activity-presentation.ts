import type { MorphologyWordSnapshot } from "./payload";

/** Whole-adjective transfer, supported by the frozen parts before the final -ity. */
export function ityBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText, last = word.parts.at(-1);
  if (!base || !stem || base === stem || last?.role !== "suffix" || last.sourceText !== "ity" || last.text !== "ity"
    || word.displayWord !== `${stem}ity` || word.parts.slice(0, -1).map(part => part.text).join("") !== stem) return null;
  const before = word.parts.slice(0, -1), changed = before.at(-1);
  const evidencedBase = before.length === 1 ? before[0].sourceText
    : before.slice(0, -1).map(part => part.text).join("") + changed?.sourceText;
  if (base !== evidencedBase) return null;
  const leToIl = /(?:able|ible)$/u.test(base) && stem === `${base.slice(0, -2)}il`;
  const dropE = base.endsWith("e") && stem === base.slice(0, -1);
  const explanation = leToIl ? `Change the final le to il before adding -ity (${base.endsWith("able") ? "-able → -ability" : "-ible → -ibility"}).`
    : dropE ? "Drop the final e before adding -ity." : null;
  return explanation ? { base, stem, ending: "ity", result: word.displayWord, explanation } : null;
}

/** The canonical gloss authorises the state/quality frame; definitions stay shared. */
export function canonicalItyActivityMeaning(word: Pick<MorphologyWordSnapshot, "parts" | "baseMeaning" | "semanticBaseText"> | undefined): string | null {
  const suffix = word?.parts.at(-1);
  if (!word || suffix?.role !== "suffix" || suffix.sourceText !== "ity" || suffix.text !== "ity"
    || !/^(?:the )?state or quality(?: of being)?[.!]?$/iu.test(suffix.gloss?.trim() ?? "")) return null;
  const separator = word.baseMeaning.indexOf(":");
  const definition = separator >= 0 && word.baseMeaning.slice(0, separator).trim().toLowerCase() === word.semanticBaseText?.toLowerCase()
    ? word.baseMeaning.slice(separator + 1).trim() : word.baseMeaning.trim();
  return definition ? `Being ${definition[0].toLowerCase()}${definition.slice(1)}` : null;
}
