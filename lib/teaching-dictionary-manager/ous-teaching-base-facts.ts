import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";
import type { CanonicalPart } from "./canonical-morphology";
export type OusTeachingBase = SuffixAdjectiveSource & { familyMeaning: string; familyRevision: number };

export function ousCompleteBaseSpelling(parts: readonly CanonicalPart[]) {
  const suffix = parts.at(-1);
  if (parts.length < 2 || suffix?.kind !== "suffix" || !["ous", "ious", "eous"].includes(suffix.sourceText)) return undefined;
  return parts.slice(0, -1).map(part => part.sourceText).join("");
}
/** A reviewed whole-base family is preferred; the root remains the fallback. */
export function ousTeachingBaseMeaning(source: OusTeachingBase | undefined, parts: readonly CanonicalPart[]) {
  const sense = source?.senseSet?.senses.find(sense => sense.id === source.senseId && ["verb", "noun", "adjective"].includes(sense.partOfSpeech));
  return source?.wordId && source.familyKey && source.reviewedAt && sense?.definition.trim() && source.familyMeaning?.trim()
    && source.displayWord === ousCompleteBaseSpelling(parts)
    ? { text: source.displayWord, meaning: source.familyMeaning } : undefined;
}
export function ousTeachingBaseLessonFacts(source: OusTeachingBase | undefined, parts: readonly CanonicalPart[]) {
  const meaning = ousTeachingBaseMeaning(source, parts);
  return source && meaning ? { wordId: source.wordId, senseId: source.senseId, familyKey: source.familyKey, ...meaning } : null;
}
