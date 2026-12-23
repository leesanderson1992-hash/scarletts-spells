import {analyseDictationSentence} from "../morphology/dictation-context";
import {onLessonCompleted} from "../composer-completions";
import type { CompletionWordPolicy, ProducedWordAttempt } from "../composer-completions";
import { pastProgressValid, type PastProgressV1 } from "./progress";
import type { IrregularPastLessonV1 } from "./contracts";



/** Raw spelling attempts are retained. Dictionary fill words never schedule learning items. */
export function pastCompletionFacts(lesson: IrregularPastLessonV1, progress: PastProgressV1) {
  if (!pastProgressValid(progress, lesson) || !progress.finished) throw new Error("past_completion_incomplete");
  const producedWords: ProducedWordAttempt[] = lesson.words.map(word => {
    const attemptText = progress.dictationValues[word.canonicalWordId];
    const result=analyseDictationSentence(word.facts.dictationSentence,attemptText,word.facts.dictationTargetTokenIndex);
    return { canonicalWordId: word.canonicalWordId, attemptText:result.targetAttemptedToken??"", correct:result.targetCorrect };
  });
  const wordPolicies: CompletionWordPolicy[] = lesson.words.map(word => ({ canonicalWordId: word.canonicalWordId,
    evidenceEligible: word.learningItemId !== null, scheduleEligible: word.learningItemId !== null,
    learningItemTransitionEligible: word.learningItemId !== null, rewardEligible: word.learningItemId !== null }));
  return { producedWords, wordPolicies, controlledAttempts: new Map(Object.entries(progress.coverAttempts)), dictationAttempts:new Map(producedWords.map(w=>[w.canonicalWordId,w.attemptText])),dictationRawAttempts:new Map(Object.entries(progress.dictationValues)) };
}

export function pastCompletionPartitions(input:{lesson:IrregularPastLessonV1;childId:string;completedOn:string;sourceRef:string;bundleIdsBySkill:ReadonlyMap<string,string>;policy:import('../review-scheduler').ReviewPolicy;attempts:readonly ProducedWordAttempt[];learningItems:readonly import('../learning-items').LearningItemFact[];scheduleExcludedWordIds?:ReadonlySet<string>}){
 const l=input.lesson,targets=l.targets;
 if(new Set(input.attempts.map(a=>a.canonicalWordId)).size!==input.attempts.length||targets.some(t=>!input.learningItems.some(i=>i.learningItemId===t.learningItemId&&i.canonicalWordId===t.canonicalWordId&&i.microSkillKey===l.microSkillKey&&i.childId===input.childId&&i.rowStatus==='active'&&['pending','pending_reteach','in_lesson'].includes(i.itemStatus))))throw Error('past_completion_lineage_changed');
 const bundleId=input.bundleIdsBySkill.get(l.microSkillKey);if(!bundleId)throw Error('past_completion_bundle_required');
 return [{microSkillKey:l.microSkillKey,sourceRef:input.sourceRef+':'+l.microSkillKey,completion:onLessonCompleted(input.policy,{childId:input.childId,microSkillKey:l.microSkillKey,completedOn:input.completedOn,sourceRef:input.sourceRef+':'+l.microSkillKey,bundleId,producedWords:targets.map(t=>{const a=input.attempts.find(a=>a.canonicalWordId===t.canonicalWordId),w=l.words.find(w=>w.canonicalWordId===t.canonicalWordId);if(!a||!w||a.correct!==(a.attemptText.trim().toLowerCase()===w.word))throw Error('past_completion_attempt_mismatch');return a;}),wordPolicies:targets.map(t=>({canonicalWordId:t.canonicalWordId,evidenceEligible:true,scheduleEligible:!input.scheduleExcludedWordIds?.has(t.canonicalWordId),learningItemTransitionEligible:true,rewardEligible:true})),learningItems:input.learningItems.filter(i=>targets.some(t=>t.learningItemId===i.learningItemId))})}];
}
