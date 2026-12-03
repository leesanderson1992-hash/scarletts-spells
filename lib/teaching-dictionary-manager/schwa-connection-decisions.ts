import type { WordDraftPayload } from "./contracts";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";
/** Activity decisions survive editorial changes, but not a changed pronunciation. */
export function schwaDraftPronunciationMatches(previous: WordDraftPayload | undefined, bundle: MultiSenseCsvBundle, senseId: string, skill: string) {
  const oldSense = previous?.senseSet?.senses.find(s => s.id === senseId);
  const oldPronunciation = previous?.senseSet?.pronunciations.find(p => p.id === oldSense?.pronunciationId);
  const sense = bundle.senseSet.senses.find(s => s.id === senseId);
  const pronunciation = bundle.senseSet.pronunciations.find(p => p.id === sense?.pronunciationId);
  const facts = (p: NonNullable<typeof pronunciation>) => [p.ipa, p.spokenSyllableCount, p.stressPattern];
  return Boolean(previous?.skillSenseIds?.[skill] === senseId && pronunciation && oldPronunciation
    && semanticJson(facts(pronunciation)) === semanticJson(facts(oldPronunciation)));
}
