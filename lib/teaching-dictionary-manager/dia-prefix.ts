export const DIA_PREFIX_SKILL = "D4_MOR_PREFIXES_DIA";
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
