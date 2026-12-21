/** Taxonomy is separate from the shared lesson and its assessment routes. */
export const ED_SOUNDS_CLUSTER = "D4_INF_ED_ENDING_SOUNDS" as const;
export const ED_SOUNDS_ROUTE = "ed_ending_sounds_word_lab" as const;
export const ED_SOUNDS_LEGACY_SKILL = "D4_INF_PAST_TENSE_ED_SOUND_VARIANTS" as const;
export const ED_SOUND_SKILLS = [
  "D4_INF_PAST_TENSE_ED_T_SOUND",
  "D4_INF_PAST_TENSE_ED_D_SOUND",
  "D4_INF_PAST_TENSE_ED_ID_SOUND",
] as const;
export type EdSoundSkill = typeof ED_SOUND_SKILLS[number];
export type EdSound = "t" | "d" | "id";
export type EdFunction = "past_tense" | "past_participle" | "adjective";
export const ED_SOUNDS_WORD_COUNT = 4;
export const ED_SKILL_FOR_SOUND: Record<EdSound, EdSoundSkill> = {
  t: ED_SOUND_SKILLS[0], d: ED_SOUND_SKILLS[1], id: ED_SOUND_SKILLS[2],
};
export function isEdSoundSkill(key: unknown): key is EdSoundSkill {
  return typeof key === "string" && (ED_SOUND_SKILLS as readonly string[]).includes(key);
}
/** Keep the final vowel separate from /eɪ/, /aɪ/ and /ɔɪ/ diphthongs. */
export function edSoundFromIpa(ipa:string,baseSource?:string):EdSound|null {
  const spoken=ipa.replaceAll("/", "").replaceAll(".", "").trim();
  return /(?:^|[^aeɔ])ɪd$/u.test(spoken)?(/[yi]$/iu.test(baseSource??"")?"d":"id"):spoken.endsWith("t")?"t":spoken.endsWith("d")?"d":null;
}
export function edSoundForSkill(key: EdSoundSkill): EdSound {
  return key === ED_SOUND_SKILLS[0] ? "t" : key === ED_SOUND_SKILLS[1] ? "d" : "id";
}
/** Reviewed pronunciation and canonical base context distinguish the suffix from a base vowel. */
export interface EdSoundWord {
  canonicalWordId: string;
  senseId: string;
  pronunciationId: string;
  pronunciationIpa: string;
  /** Approved underlying base from the canonical word parts; not a new lexical entry. */
  baseSource?: string;
  spokenSyllableCount: number;
  baseSpokenSyllableCount: number;
  /** Syllables of the reviewed inflection host, including its own prefixes.
   * A later prefix (un- in unsolved) is not part of this comparison. */
  endingSyllableCount?: 0 | 1;
  inflectionHostSyllableCount?: number;
  inflectedHostSyllableCount?: number;
  word: string;
  meaning: string;
  sound: EdSound;
  microSkillKey: EdSoundSkill;
  dictationSentence: string;
  dictationTargetTokenIndex: number;
  approvalRef: string;
}
export interface EdSoundTarget {
  canonicalWordId: string;
  senseId: string;
  microSkillKey: EdSoundSkill;
  learningItemId: string;
}
export interface EdSoundsLesson {
  schemaVersion: 1;
  routeId: typeof ED_SOUNDS_ROUTE;
  clusterKey: typeof ED_SOUNDS_CLUSTER;
  assignmentKey: string;
  /** These are participating assessed skills, not a fourth score. */
  microSkillKeys: readonly EdSoundSkill[];
  words: readonly EdSoundWord[];
  targets: readonly EdSoundTarget[];
  deferredLearningItemIds: readonly string[];
}
export function edSoundWordIssues(word: EdSoundWord): string[] {
  const issues: string[] = [];
  if (!word.canonicalWordId || !word.senseId || !word.pronunciationId || !word.pronunciationIpa.trim()
    || !word.meaning.trim() || !word.approvalRef.trim()) issues.push("reviewed_selected_sense_required");
  if (!isEdSoundSkill(word.microSkillKey) || ED_SKILL_FOR_SOUND[word.sound] !== word.microSkillKey)
    issues.push("reviewed_sound_skill_mismatch");
  if(edSoundFromIpa(word.pronunciationIpa,word.baseSource)!==word.sound)issues.push("reviewed_pronunciation_sound_mismatch");
  const ipa = word.pronunciationIpa.replaceAll("/", "").trim();
  const hostCount = word.inflectionHostSyllableCount ?? word.baseSpokenSyllableCount;
  const inflectedCount = word.inflectedHostSyllableCount ?? word.spokenSyllableCount;
  if (!Number.isInteger(word.spokenSyllableCount) || word.spokenSyllableCount < 1
    || !Number.isInteger(hostCount) || hostCount < 1 || !Number.isInteger(inflectedCount)
    || (word.endingSyllableCount === undefined ? inflectedCount !== hostCount + (word.sound === "id" ? 1 : 0) : word.endingSyllableCount !== (word.sound === "id" ? 1 : 0))
    || !ipa.endsWith(word.sound === "t" ? "t" : "d"))
    issues.push("reviewed_pronunciation_sound_mismatch");
  const tokens = word.dictationSentence.trim().split(/\s+/u);
  if (!Number.isInteger(word.dictationTargetTokenIndex) || word.dictationTargetTokenIndex < 0
    || tokens[word.dictationTargetTokenIndex]?.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "").toLocaleLowerCase("en-GB") !== word.word.toLocaleLowerCase("en-GB"))
    issues.push("exact_dictation_target_required");
  return issues;
}
