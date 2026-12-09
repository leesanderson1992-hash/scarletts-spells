export const MENT_SKILL = "D4_MOR_SUFFIXES_MENT";
export const MENT_PARTS_MEANING = "dictionary_parts_v1";
export const MENT_EXPLANATION_LIMIT = 600;

/** A lesson explanation supplements the Dictionary definition; it never replaces it. */
export function mentExplanation(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > MENT_EXPLANATION_LIMIT)
    throw new Error("Keep the explanation to 600 characters or fewer.");
  return value.trim().replace(/\s+/gu, " ");
}

export const MENT_REVIEW_HELP = "This micro-skill teaches noun-forming -ment: adding -ment to a base word, usually a verb, to make a noun. Assign words for this teaching purpose, rather than choosing them only because their spelling ends in ment. Preserve deeper Dictionary parts and family links.";
