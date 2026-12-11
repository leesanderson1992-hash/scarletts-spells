import type { CanonicalPart, CanonicalJoin } from "./canonical-morphology";
import type { DictionarySenseSet } from "./senses";

export type SuffixAdjectiveSource = {
  wordId: string; displayWord: string; senseId: string; senseSet: DictionarySenseSet;
  familyKey: string; reviewedAt: string;
  morphology?: { parts: CanonicalPart[]; joins: CanonicalJoin[]; transformations: unknown[]; wordSum: string };
};

export function suffixAdjectiveMeaning(source: SuffixAdjectiveSource | undefined) {
  const senseId = source?.senseId;
  const sense = (Array.isArray(source?.senseSet?.senses) ? source.senseSet.senses : []).find(sense => sense.id === senseId && sense.partOfSpeech === "adjective");
  return source && sense ? { text: source.displayWord, meaning: sense.definition } : undefined;
}

/** Only the source facts actually used by this lesson affect unchanged import. */
export function suffixAdjectiveLessonFacts(source: SuffixAdjectiveSource | undefined) {
  return source ? { wordId: source.wordId, senseId: source.senseId, familyKey: source.familyKey,
    ...suffixAdjectiveMeaning(source), ...(source.morphology ? { morphology: source.morphology } : {}) } : null;
}

/** Remove only the approved target suffix, restoring its preceding part's
 * underlying spelling. Internal adjective parts remain a single teaching base. */
export function lyAdjectiveSpelling(parts: readonly CanonicalPart[], word: string) {
  const suffix = parts.at(-1), before = parts.slice(0, -1), last = before.at(-1);
  if (!last || suffix?.kind !== "suffix" || !["ly", "ally"].includes(suffix.sourceText)
    || parts.map(part => part.surfaceText).join("") !== word)
    throw new Error("Review the approved word parts before adding -ly/-ally.");
  return before.slice(0, -1).map(part => part.surfaceText).join("") + last.sourceText;
}
