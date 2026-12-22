import type { IngLessonV1 } from "./contracts";

/** Frozen lesson coverage keeps previously issued activities unchanged. */
export function ingMeaningWords(lesson: IngLessonV1) {
  return lesson.sixWordPracticeVersion === 1 ? lesson.words : [lesson.words[0], lesson.words[2], lesson.words[4]];
}
export function ingCleaverWords(lesson: IngLessonV1) {
  return lesson.sixWordPracticeVersion === 1 ? lesson.words
    : lesson.queuedTargets.map(target => lesson.words.find(word => word.canonicalWordId === target.canonicalWordId)!);
}

/** A lesson has six words; only these pending slots carry target credit. */
export function ingTargetLimit(teaching: Pick<IngLessonV1, "sixWordPracticeVersion">): 4 | 6 {
  return teaching.sixWordPracticeVersion === 1 ? 4 : 6;
}
