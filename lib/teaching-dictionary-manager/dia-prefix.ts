export const DIA_PREFIX_SKILL = "D4_MOR_PREFIXES_DIA";
/** A reviewed prefix + suffix grouping has no base/root family to invent. */
export function diaSuffixOnlyRemainder(parts: readonly unknown[]): { text: string; meaning: string } | null {
  if (parts.length !== 2 || parts.some(part => !part || typeof part !== "object" || Array.isArray(part))) return null;
  const [prefix, suffix] = parts as Record<string, unknown>[];
  return prefix.kind === "prefix" && prefix.sourceText === "dia" && prefix.surfaceText === "dia"
    && suffix.kind === "suffix" && typeof suffix.sourceText === "string" && suffix.sourceText.length > 0
    && suffix.sourceText === suffix.surfaceText && typeof suffix.gloss === "string" && suffix.gloss.trim()
    ? { text: suffix.sourceText, meaning: suffix.gloss } : null;
}
export const DIA_PREFIX_MEANINGS = [
  { id: "through_across", label: "Through or across", prefix: "dia", gloss: "through or across" },
  { id: "apart", label: "Apart", prefix: "dia", gloss: "apart" },
  { id: "between", label: "Between", prefix: "dia", gloss: "between" },
] as const;

/** Origin is an explanation alongside the modern definition, never a replacement. */
export function prefixOriginExplanation(value: unknown): string {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > 1200)
    throw new Error("Keep the prefix origin explanation to 1,200 characters or fewer.");
  return value.trim().replace(/\s+/gu, " ");
}
