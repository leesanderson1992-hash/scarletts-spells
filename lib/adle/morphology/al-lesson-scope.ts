/** The approved part boundary decides the suffix. A retained i/u in the stem
 * is not a connector; an added i/u cannot be hidden in a renamed stem. */
export function isAlLessonSpelling(word: string, parts?: readonly unknown[]): boolean {
  const spelling = word.toLocaleLowerCase("en-GB");
  if (!spelling.endsWith("al")) return false;
  // A spelling alone can enter review; reviewed facts decide eligibility.
  if (!parts?.length) return true;
  const suffix = reviewedPart(parts.at(-1));
  if (suffix?.kind !== "suffix" || suffix.sourceText.toLowerCase() !== "al" || suffix.surfaceText.toLowerCase() !== "al") return false;
  const stem = reviewedPart(parts.at(-2));
  if (!stem) return false;
  const surface = stem.surfaceText.toLowerCase();
  if (stem.kind === "connector" && /^[iu]$/.test(surface)) return false;
  if (/[iu]al$/.test(spelling) && /[iu]$/.test(surface) && !stem.sourceText.toLowerCase().startsWith(surface)) return false;
  return true;
}

function reviewedPart(value: unknown): { kind: string; sourceText: string; surfaceText: string } | null {
  if (!value || typeof value !== "object") return null;
  const part = value as Record<string, unknown>;
  if (typeof part.kind !== "string" || typeof part.sourceText !== "string" || typeof part.surfaceText !== "string") return null;
  return { kind: part.kind, sourceText: part.sourceText, surfaceText: part.surfaceText };
}
