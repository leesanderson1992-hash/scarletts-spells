import type { CanonicalPart } from "@/lib/teaching-dictionary-manager/canonical-morphology";

export function ateIonResult(base: string, word: string) {
  return base.endsWith("ate") && word === base.slice(0, -1) + "ion";
}

/** A reviewed terminal -i- is structural; keep the complete verb spelling.
 * Internal combining vowels still belong to a compound base. */
export function ionConnectorBaseSpelling(parts: readonly CanonicalPart[]) {
  const suffix = parts.at(-1), connector = parts.at(-2);
  return suffix?.kind === "suffix" && suffix.sourceText === "tion" && suffix.surfaceText === "tion"
    && connector?.kind === "connector" && connector.sourceText === "i" && connector.surfaceText === "i"
    ? parts.slice(0, -2).map(part => part.sourceText).join("") || undefined : undefined;
}

/** The approved Dictionary sum owns eligibility. An -ation spelling can be
 * -ion after an -ate base, but a true -ation suffix stays in its own lesson. */
export function ionFormationEligible(word: string, parts: readonly CanonicalPart[]) {
  const connectorBase = ionConnectorBaseSpelling(parts);
  if (connectorBase) return parts.map(part => part.surfaceText).join("") === word
    && (!word.endsWith("ation") || ateIonResult(connectorBase, word));
  if (parts.at(-1)?.kind !== "suffix" || parts.at(-1)?.sourceText !== "ion") return false;
  return !word.endsWith("ation") || ateIonResult(parts.slice(0, -1).map(p=>p.sourceText).join(""), word);
}
