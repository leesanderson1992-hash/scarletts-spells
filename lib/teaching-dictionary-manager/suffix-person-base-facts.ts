import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";

/** A reviewed field/quality can be the complete base above a deeper root. */
export function suffixPersonBaseMeaning(source: SuffixAdjectiveSource | undefined) {
  const sense = source?.senseSet?.senses.find(s => s.id === source.senseId && ["noun", "adjective"].includes(s.partOfSpeech));
  return source?.wordId && source.familyKey && source.reviewedAt && sense?.definition.trim()
    ? { text: source.displayWord, meaning: sense.definition } : undefined;
}

export function suffixPersonBaseLessonFacts(source: SuffixAdjectiveSource | undefined) {
  const meaning = suffixPersonBaseMeaning(source);
  return source && meaning ? { wordId: source.wordId, senseId: source.senseId, familyKey: source.familyKey, ...meaning } : null;
}

export const CIAN_BASE_FOLLOWUP = "Complete teaching base still needed. ADLE can use the approved suffix and base/root meanings meanwhile; this does not block Publish.";

/** An editorial follow-up, separate from publication blockers. */
export function suffixPersonBaseFollowup(parts: readonly unknown[], source: SuffixAdjectiveSource | undefined) {
  return parts.length > 2 && !suffixPersonBaseMeaning(source) ? CIAN_BASE_FOLLOWUP : undefined;
}

export function suffixPersonBasePreviewFollowup(preview: unknown) {
  if (!preview || typeof preview !== "object" || !("routeContent" in preview)) return undefined;
  const route = preview.routeContent;
  if (!route || typeof route !== "object" || !("content" in route)) return undefined;
  const content = route.content;
  return content && typeof content === "object" && "personBaseFollowup" in content && content.personBaseFollowup === CIAN_BASE_FOLLOWUP
    ? CIAN_BASE_FOLLOWUP : undefined;
}
