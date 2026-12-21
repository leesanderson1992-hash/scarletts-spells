import {edProgressValid} from "./progress";
import {analyseDictationSentence} from "../morphology/dictation-context";
import { onLessonCompleted, type ProducedWordAttempt } from "../composer-completions";
import type { LearningItemFact } from "../learning-items";
import type { ReviewPolicy } from "../review-scheduler";
import { edSoundWordIssues, type EdSoundsLesson } from "./contracts";

/** The caller persists every partition in ONE Finish transaction. No partial skill commits. */
export function edSoundsCompletionPartitions(input: {
  lesson: EdSoundsLesson; childId: string; completedOn: string; sourceRef: string;
  bundleIdsBySkill: ReadonlyMap<string, string>; policy: ReviewPolicy;
  scheduleExcludedWordIds?:ReadonlySet<string>;
  attempts: readonly ProducedWordAttempt[]; learningItems: readonly LearningItemFact[];
}) {
  const { lesson } = input;
  if (!lesson.targets.length || !input.sourceRef || lesson.words.some(word => edSoundWordIssues(word).length)
    || new Set(lesson.targets.map(target => target.canonicalWordId)).size !== lesson.targets.length
    || new Set(lesson.targets.map(target => target.learningItemId)).size !== lesson.targets.length)
    throw Error("ed_sounds_invalid_frozen_lesson");
  const attempts = new Map(input.attempts.map(attempt => [attempt.canonicalWordId, attempt]));
  if (attempts.size !== input.attempts.length) throw Error("ed_sounds_duplicate_attempt");
  if (input.attempts.some(attempt => !lesson.words.some(word => word.canonicalWordId === attempt.canonicalWordId)))
    throw Error("ed_sounds_foreign_attempt");
  for (const target of lesson.targets) {
    const word = lesson.words.find(word => word.canonicalWordId === target.canonicalWordId);
    const item = input.learningItems.find(item => item.learningItemId === target.learningItemId);
    const attempt = attempts.get(target.canonicalWordId);
    if (!word || word.microSkillKey !== target.microSkillKey || word.senseId !== target.senseId
      || !item || item.childId !== input.childId || item.canonicalWordId !== target.canonicalWordId
      || item.microSkillKey !== target.microSkillKey || item.rowStatus !== "active"
      || !["pending", "pending_reteach", "in_lesson"].includes(item.itemStatus) || !attempt
      || attempt.correct !== (attempt.attemptText.trim().toLocaleLowerCase("en-GB") === word.word.toLocaleLowerCase("en-GB")))
      throw Error("ed_sounds_target_lineage_or_attempt_mismatch");
  }
  const skills = [...new Set(lesson.targets.map(target => target.microSkillKey))].sort();
  if (new Set(lesson.microSkillKeys).size !== skills.length || skills.some(skill => !lesson.microSkillKeys.includes(skill)))
    throw Error("ed_sounds_participating_skills_mismatch");
  return skills.map(microSkillKey => {
    const bundleId = input.bundleIdsBySkill.get(microSkillKey);
    if (!bundleId) throw Error("ed_sounds_bundle_identity_missing");
    const targets = lesson.targets.filter(target => target.microSkillKey === microSkillKey);
    return { microSkillKey, sourceRef: `${input.sourceRef}:${microSkillKey}`,
      completion: onLessonCompleted(input.policy, { childId: input.childId, microSkillKey,
        completedOn: input.completedOn, sourceRef: `${input.sourceRef}:${microSkillKey}`, bundleId,
        producedWords: targets.map(target => attempts.get(target.canonicalWordId)!),
        wordPolicies:targets.map(target=>({canonicalWordId:target.canonicalWordId,evidenceEligible:true,scheduleEligible:!input.scheduleExcludedWordIds?.has(target.canonicalWordId),learningItemTransitionEligible:true,rewardEligible:true})),
        learningItems: input.learningItems.filter(item => targets.some(target => target.learningItemId === item.learningItemId)) }) };
  });
}

export function edCompletionFacts(lesson:import('./lesson').EdLessonV1,progress:import('./progress').EdProgressV1){
 if(!edProgressValid(progress,lesson)||!progress.finished)throw Error('ed_completion_incomplete');
 const producedWords=lesson.words.map(w=>{const result=analyseDictationSentence(w.dictationSentence,progress.dictationValues[w.canonicalWordId],w.dictationTargetTokenIndex);return {canonicalWordId:w.canonicalWordId,attemptText:result.targetAttemptedToken??'',correct:result.targetCorrect};});
 return {producedWords,controlledAttempts:new Map(Object.entries(progress.coverAttempts)),dictationAttempts:new Map(producedWords.map(w=>[w.canonicalWordId,w.attemptText])),dictationRawAttempts:new Map(Object.entries(progress.dictationValues))};
}
