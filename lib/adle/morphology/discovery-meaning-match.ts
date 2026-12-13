import type { MorphologyLessonPayloadV1, MorphologyDiscoveryCardV1 } from "./payload";

/** One matching board covers the selected words; literal cards each keep their turn. */
export function nextDiscoveryIndex(cards: readonly MorphologyDiscoveryCardV1[], current: number) {
  const firstMatch = cards.findIndex(card => card.meaningActivity === "meaning_match");
  for (let index = current + 1; index < cards.length; index++) {
    if (cards[index].meaningActivity !== "meaning_match" || index === firstMatch) return index;
  }
  return null;
}
export function discoveryMeaningMatchTargets(payload: MorphologyLessonPayloadV1) {
  const cards = payload.activities.find(activity => activity.type === "discovery")?.discoveryCards ?? [];
  // Change words can fill the board, but this never changes their classification
  // or makes a Match-only word eligible for the literal activity.
  if (!cards.some(card => card.meaningActivity === "meaning_match")) return [];
  return cards.filter(card => card.meaningActivity === "meaning_match" || card.meaningActivity === "meaning_change").flatMap(card => {
    const word = payload.words.lesson.find(word => word.displayWord === card.word);
    return word ? [{ canonicalWordId: word.canonicalWordId, word: word.displayWord,
      audioText: word.audioText, definition: word.derivedMeaning }] : [];
  });
}
