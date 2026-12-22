import type { IngLessonV1 } from "./contracts";

/** Frozen lesson coverage keeps previously issued activities unchanged. */
export function ingMeaningWords(lesson: IngLessonV1) {
  return lesson.sixWordPracticeVersion ? lesson.words : [lesson.words[0], lesson.words[2], lesson.words[4]];
}
export function ingCleaverWords(lesson: IngLessonV1) {
  return lesson.sixWordPracticeVersion ? lesson.words
    : lesson.queuedTargets.map(target => lesson.words.find(word => word.canonicalWordId === target.canonicalWordId)!);
}

/** Build every pending target, filling to four only when necessary. */
export function ingBuildWords(lesson: IngLessonV1) {
 if(lesson.sixWordPracticeVersion!==2)return [lesson.words[1],lesson.words[3],lesson.words[5]];
 const targets=lesson.words.filter(w=>w.learningItemId!==null);
 return [...targets,...lesson.words.filter(w=>w.learningItemId===null).slice(0,Math.max(0,4-targets.length))];
}

/** A lesson has six words; only these pending slots carry target credit. */
export function ingTargetLimit(teaching: Pick<IngLessonV1, "sixWordPracticeVersion">): 4 | 6 {
  return teaching.sixWordPracticeVersion === 1 ? 4 : 6;
}
