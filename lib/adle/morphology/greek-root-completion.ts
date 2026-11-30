import 'server-only';
import type { AdleSessionItem } from '@/lib/adle/loaders/daily-plan-surface';
import type { AssignmentAttemptEventWrite } from '@/lib/adle/loaders/session-completion-loader';
import type { ProducedWordAttempt,CompletionWordPolicy } from '@/lib/adle/composer-completions';
import { isExactGovernedFormCorrect } from '@/lib/adle/session-correctness';
import { extractCanonicalSentenceTarget } from '@/lib/adle/sentence-dictation-contract';
import { semanticJson } from '@/lib/adle/inflection/semantic-json';
import { greekUuid } from './greek-root-canonical';
import { greekAssignmentItems,validateGreekRootSnapshotV3,type CompiledGreekRootSnapshotV3 } from './greek-root-snapshot';
import { greekNativeCheckpointValid,greekNativeProgressContext,type GreekNativeCheckpointV1 } from './greek-root-native-checkpoint';
import { greekRootReadyToFinish } from '@/lib/adle/morphology/greek-root-progress';
/** Builds effects only from a server-loaded immutable snapshot/checkpoint and
 * its exact stored lesson items. It performs no writes or reward transitions.
 * The atomic Finish boundary must recheck ownership/CAS and this projection. */
export function greekRootCompletionProjection(input:{snapshot:CompiledGreekRootSnapshotV3;checkpoint:GreekNativeCheckpointV1;assignmentId:string;items:readonly AdleSessionItem[]},options:{allowSynthetic?:boolean}={}){
 const {snapshot:s,checkpoint,assignmentId}=input;
 if(!greekUuid(assignmentId)||!validateGreekRootSnapshotV3(s,options).ok||!greekNativeCheckpointValid(checkpoint,s)||!greekRootReadyToFinish(checkpoint.state,greekNativeProgressContext(s)))throw Error('greek_completion_frozen_state_invalid');
 const expected=greekAssignmentItems(s.payload.resolvedLesson,s.assignment),items=[...input.items].sort((a,b)=>a.position-b.position);
 if(items.length!==expected.length||new Set(items.map(i=>i.id)).size!==items.length)throw Error('greek_completion_items_invalid');
 for(let n=0;n<items.length;n++){
  const item=items[n],e=expected[n];
  if(!greekUuid(item.id)||!['ready','pending','completed'].includes(item.status)||item.position!==e.position||item.sourceEntityId!==e.sourceEntityId||item.sectionKey!==e.metadata.sectionKey||item.canonicalWordId!==e.metadata.canonicalWordId||item.microSkillKey!==e.metadata.microSkillKey||item.adleLearningItemRef!==e.metadata.adleLearningItemRef||item.targetWord!==e.targetWord||item.templateKey!==e.templateKey||semanticJson(item.itemMetadata)!==semanticJson(e.metadata)||semanticJson(item.promptData)!==semanticJson(e.promptData))throw Error('greek_completion_item_binding_invalid');
 }
 const lesson=s.payload.resolvedLesson,state=checkpoint.state.trial,sourceRef=`lesson:${s.assignment.childId}:${s.assignment.date}:${lesson.microSkillKey}`;
 const words=new Map(lesson.facts.words.map(w=>[w.canonicalWordId,w]));
 const attempts:AssignmentAttemptEventWrite[]=items.map(item=>{
  const base={childId:s.assignment.childId,parentUserId:s.assignment.parentUserId,dailyAssignmentId:assignmentId,assignmentItemId:item.id,canonicalWordId:item.canonicalWordId,microSkillKey:item.microSkillKey,sectionKey:item.sectionKey,templateKey:item.templateKey,targetWord:item.targetWord};
  if(item.sectionKey==='lesson_intro'||item.sectionKey==='guided_practice')return {...base,attemptText:'completed',isCorrect:null,attemptKind:'guided_practice',evidenceClass:'guided_practice_attempt',sourceRef:`${sourceRef}:guided:${item.id}`};
  const w=words.get(item.canonicalWordId!)!;
  if(item.sectionKey==='lesson_production')return {...base,attemptText:state.coverAttempts[w.canonicalWordId],isCorrect:isExactGovernedFormCorrect(state.coverAttempts[w.canonicalWordId],w.spelling),attemptKind:'lesson_production',evidenceClass:'first_exposure_lesson_attempt',sourceRef:`${sourceRef}:${item.position}`};
  if(item.sectionKey==='lesson_dictation')return {...base,attemptText:state.sentenceAttempts[w.canonicalWordId],isCorrect:isExactGovernedFormCorrect(extractCanonicalSentenceTarget(state.sentenceAttempts[w.canonicalWordId],{kind:'token',tokenIndex:w.targetTokenIndex}),w.spelling),attemptKind:'lesson_dictation',evidenceClass:'first_exposure_lesson_attempt',sourceRef:`${sourceRef}:${item.position}`};
  throw Error('greek_completion_section_invalid');
 });
 // Existing legacy bundle scheduling uses both original opportunities. Pinned
 // target schedules consume their existing governed OR-pair policy separately.
 const producedWords:ProducedWordAttempt[]=lesson.facts.words.map(w=>({canonicalWordId:w.canonicalWordId,attemptText:extractCanonicalSentenceTarget(state.sentenceAttempts[w.canonicalWordId],{kind:'token',tokenIndex:w.targetTokenIndex}),correct:isExactGovernedFormCorrect(state.coverAttempts[w.canonicalWordId],w.spelling)&&isExactGovernedFormCorrect(extractCanonicalSentenceTarget(state.sentenceAttempts[w.canonicalWordId],{kind:'token',tokenIndex:w.targetTokenIndex}),w.spelling)}));
 const wordPolicies:CompletionWordPolicy[]=lesson.lineage.map(line=>({canonicalWordId:line.canonicalWordId,evidenceEligible:line.learningItemId!==null,scheduleEligible:line.learningItemId!==null,learningItemTransitionEligible:line.learningItemId!==null,rewardEligible:line.learningItemId!==null}));
 const rewardWordItems=items.filter(i=>i.sectionKey==='lesson_production'&&wordPolicies.some(w=>w.canonicalWordId===i.canonicalWordId&&w.rewardEligible)).map(i=>({assignmentItemId:i.id,targetWord:i.targetWord!}));
 return {sourceRef,attempts,producedWords,wordPolicies,rewardWordItems,reflection:{childId:s.assignment.childId,parentUserId:s.assignment.parentUserId,assignmentId,microSkillKey:lesson.microSkillKey,contentVersion:lesson.contentVersion,promptKey:`greek-root:${lesson.microSkillKey}:reflection:v1`,promptText:s.payload.teaching.reflectionPrompt,reflectionText:state.reflection}};
}
