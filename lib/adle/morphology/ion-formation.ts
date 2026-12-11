import type { CanonicalPart } from "@/lib/teaching-dictionary-manager/canonical-morphology";

export function ateIonResult(base: string, word: string) {
  return base.endsWith("ate") && word === base.slice(0, -1) + "ion";
}

/** The approved Dictionary sum owns eligibility. An -ation spelling can be
 * -ion after an -ate base, but a true -ation suffix stays in its own lesson. */
export function ionFormationEligible(word: string, parts: readonly CanonicalPart[]) {
  if (parts.at(-1)?.kind !== "suffix" || parts.at(-1)?.sourceText !== "ion") return false;
  return !word.endsWith("ation") || ateIonResult(parts.slice(0, -1).map(p=>p.sourceText).join(""), word);
}
