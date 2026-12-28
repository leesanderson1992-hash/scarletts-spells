import {analyseDictationSentence} from '../morphology/dictation-context';
import {onLessonCompleted,type CompletionWordPolicy,type ProducedWordAttempt} from '../composer-completions';
import {nativePluralActivityLesson,type NativePluralLessonV1} from './native-lesson';
import {pluralProgressValid} from './progress';
import type {Progress} from './lesson';

export function pluralCompletionFacts(lesson:NativePluralLessonV1,progress:Progress){
 const activity=nativePluralActivityLesson(lesson);
 if(!pluralProgressValid(progress,{lesson:activity,source:lesson.contentFingerprint,date:lesson.practiceDate})||!progress.finished)throw Error('plural_completion_incomplete');
 const producedWords:ProducedWordAttempt[]=lesson.words.map(w=>{
  const key=w.canonicalWordId+':'+w.senseId,raw=progress.dictationAttempts[key];
  const result=analyseDictationSentence(w.facts.dictationSentence,raw,w.facts.dictationTargetTokenIndex,w.acceptedSpellings);
  return {canonicalWordId:w.canonicalWordId,attemptText:result.targetAttemptedToken??'',correct:result.targetCorrect};
 });
 const wordPolicies:CompletionWordPolicy[]=lesson.words.map(w=>({canonicalWordId:w.canonicalWordId,evidenceEligible:w.learningItemId!==null,
  scheduleEligible:w.learningItemId!==null,learningItemTransitionEligible:w.learningItemId!==null,rewardEligible:w.learningItemId!==null}));
 return {producedWords,wordPolicies,
  controlledAttempts:new Map(lesson.words.map(w=>[w.canonicalWordId,progress.coverAttempts[w.canonicalWordId+':'+w.senseId]])),
  dictationAttempts:new Map(producedWords.map(w=>[w.canonicalWordId,w.attemptText])),
  dictationRawAttempts:new Map(lesson.words.map(w=>[w.canonicalWordId,progress.dictationAttempts[w.canonicalWordId+':'+w.senseId]]))};
}
export function pluralCompletionPartitions(input:{lesson:NativePluralLessonV1;childId:string;completedOn:string;sourceRef:string;bundleIdsBySkill:ReadonlyMap<string,string>;policy:import('../review-scheduler').ReviewPolicy;attempts:readonly ProducedWordAttempt[];learningItems:readonly import('../learning-items').LearningItemFact[];scheduleExcludedWordIds?:ReadonlySet<string>}){
 const l=input.lesson,targets=l.targets;
 if(new Set(input.attempts.map(a=>a.canonicalWordId)).size!==input.attempts.length||targets.some(t=>!input.learningItems.some(i=>i.learningItemId===t.learningItemId&&i.canonicalWordId===t.canonicalWordId&&i.microSkillKey===l.microSkillKey&&i.childId===input.childId&&i.rowStatus==='active'&&['pending','pending_reteach','in_lesson'].includes(i.itemStatus))))throw Error('plural_completion_lineage_changed');
 const bundleId=input.bundleIdsBySkill.get(l.microSkillKey);if(!bundleId)throw Error('plural_completion_bundle_required');
 return [{microSkillKey:l.microSkillKey,sourceRef:input.sourceRef+':'+l.microSkillKey,completion:onLessonCompleted(input.policy,{childId:input.childId,microSkillKey:l.microSkillKey,completedOn:input.completedOn,sourceRef:input.sourceRef+':'+l.microSkillKey,bundleId,
  producedWords:targets.map(t=>{const a=input.attempts.find(a=>a.canonicalWordId===t.canonicalWordId),w=l.words.find(w=>w.canonicalWordId===t.canonicalWordId);if(!a||!w||a.correct!==[w.word,...(w.acceptedSpellings??[])].includes(a.attemptText.trim().toLocaleLowerCase('en-GB')))throw Error('plural_completion_attempt_mismatch');return a;}),
  wordPolicies:targets.map(t=>({canonicalWordId:t.canonicalWordId,evidenceEligible:true,scheduleEligible:!input.scheduleExcludedWordIds?.has(t.canonicalWordId),learningItemTransitionEligible:true,rewardEligible:true})),
  learningItems:input.learningItems.filter(i=>targets.some(t=>t.learningItemId===i.learningItemId))})}];
}
