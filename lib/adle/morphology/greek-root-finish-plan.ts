import 'server-only';
import { fingerprintSnapshotValue } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import { onLessonCompleted } from '@/lib/adle/composer-completions';
import { learningItemFromRow,reviewPolicyFromRow,type LearningItemRow,type ReviewPolicyRow } from '@/lib/adle/loaders/rows';
import { hydratePersistedReviewSchedule,targetPolicyConfigFromRegistry,type PersistedReviewScheduleWordRow,type PersistedTargetTransitionRow,type PersistedReviewPolicyRow } from '@/lib/adle/review-policy/runtime-coexistence';
import { serializeTargetReducerState,type TargetTransitionSource } from '@/lib/adle/review-policy/target-transition-persistence';
import { TARGET_REVIEW_POLICY_VERSION,TARGET_PER_WORD_STATE_SHAPE_VERSION } from '@/lib/adle/review-policy/contracts';
import { decideControlledGraduationV1 } from '@/lib/adle/review-policy/controlled-graduation-v1';
import type {LessonFinishClock} from '@/lib/adle/lesson-finish-clock';
import { greekUuid } from './greek-root-canonical';
import { greekRootCompletionProjection } from './greek-root-completion';
import type { CompiledGreekRootSnapshotV3 } from './greek-root-snapshot';
import type { GreekNativeCheckpointV1 } from './greek-root-native-checkpoint';
import type { AdleSessionItem } from '@/lib/adle/loaders/daily-plan-surface';
interface StoredItem {id:string;source_entity_id:string;position:number;status:string;template_key:string;target_word:string|null;prompt_data:Record<string,unknown>;metadata:Record<string,unknown>}
export interface GreekFinishContext {
 schemaVersion:1;assignmentId:string;childId:string;parentUserId:string;assignmentDate:string;snapshotFingerprint:string;assignmentStatus:string;
 completionDay:LessonFinishClock;
 checkpoint:{stateVersion:number;payload:GreekNativeCheckpointV1};items:StoredItem[];learningItems:LearningItemRow[];
 schedules:PersistedReviewScheduleWordRow[];policies:(PersistedReviewPolicyRow&Record<string,unknown>)[];transitions:PersistedTargetTransitionRow[];completion:unknown;contextFingerprint:string;
}
export function planGreekRootFinish(input:{snapshot:CompiledGreekRootSnapshotV3;context:GreekFinishContext;bundleId:string},options:{allowSynthetic?:boolean}={}){
 const {snapshot:s,context:c,bundleId}=input,{contextFingerprint,...body}=c;
 const {observedAt,...stableDay}=c.completionDay;
 const stableBody={...body,completionDay:stableDay};
 if(Object.keys(c).length!==16||c.schemaVersion!==1||!greekUuid(c.assignmentId)||!greekUuid(bundleId)||c.childId!==s.assignment.childId||c.parentUserId!==s.assignment.parentUserId||c.assignmentDate!==s.assignment.date||c.snapshotFingerprint!==s.provenance.sourceFingerprint||c.assignmentStatus!=='pending'||c.completion!==null||fingerprintSnapshotValue(stableBody)!==contextFingerprint||!Number.isSafeInteger(c.checkpoint.stateVersion)||c.checkpoint.stateVersion<1||c.checkpoint.payload.state.trial.finished)throw Error('greek_finish_context_invalid');
 const items:AdleSessionItem[]=c.items.map(i=>({id:i.id,sourceEntityId:i.source_entity_id,position:i.position,status:i.status,templateKey:i.template_key,targetWord:i.target_word,promptData:i.prompt_data,itemMetadata:i.metadata,canonicalWordId:i.metadata.canonicalWordId as string|null,microSkillKey:i.metadata.microSkillKey as string|null,adleLearningItemRef:i.metadata.adleLearningItemRef as string|null,sectionKey:i.metadata.sectionKey as string}));
 const projection=greekRootCompletionProjection({snapshot:s,checkpoint:c.checkpoint.payload,assignmentId:c.assignmentId,items},options);
 const lineage=s.payload.resolvedLesson.lineage.filter(l=>l.learningItemId!==null);
 if(c.learningItems.length!==lineage.length||lineage.some(l=>!c.learningItems.some(i=>i.id===l.learningItemId&&i.child_id===c.childId&&i.canonical_word_id===l.canonicalWordId&&i.micro_skill_key===s.taxonomy.microSkillKey&&i.row_status==='active'&&['pending','pending_reteach'].includes(i.item_status)&&i.source_kind===l.sourceKind&&i.source_ref===l.sourceRef)))throw Error('greek_finish_lineage_changed');
 if(new Set(c.schedules.map(w=>w.canonical_word_id)).size!==c.schedules.length||c.schedules.some(w=>w.child_id!==c.childId||w.row_status!=='active'||!lineage.some(l=>l.canonicalWordId===w.canonical_word_id)))throw Error('greek_finish_schedules_invalid');
 const pinned=c.schedules.filter(w=>w.word_schedule_policy_version===TARGET_REVIEW_POLICY_VERSION&&w.word_schedule_version===TARGET_PER_WORD_STATE_SHAPE_VERSION);
 const policies=c.policies.filter(p=>p.is_active);
 if(policies.length!==1||policies[0].schedule_policy_version!=='review_policy_v1_2026-07-04'||!Array.isArray(policies[0].catch_up_offsets_days))throw Error('greek_finish_legacy_policy_invalid');
 const policy=reviewPolicyFromRow(policies[0] as unknown as ReviewPolicyRow);
 const legacy=onLessonCompleted(policy,{childId:c.childId,microSkillKey:s.taxonomy.microSkillKey,completedOn:c.completionDay.completedOn,sourceRef:projection.sourceRef,bundleId,producedWords:projection.producedWords,wordPolicies:projection.wordPolicies.map(p=>({...p,scheduleEligible:p.scheduleEligible&&!pinned.some(w=>w.canonical_word_id===p.canonicalWordId)})),learningItems:c.learningItems.map(learningItemFromRow)});
 const targetPlans=pinned.map(row=>{
  const hydrated=hydratePersistedReviewSchedule({row,transitions:c.transitions.filter(e=>e.schedule_word_id===row.id)});
  const registry=c.policies.find(p=>p.schedule_policy_version===row.word_schedule_policy_version),targetPolicy=registry?targetPolicyConfigFromRegistry(registry):null;
  if(hydrated.disposition!=='HYDRATED'||hydrated.schedule.kind!=='TARGET_REGRESSION_V1'||hydrated.schedule.executor.kind!=='TARGET_REVIEW_REGRESSION_V1'||!targetPolicy)throw Error('greek_finish_target_hydration_invalid');
  const cover=projection.attempts.find(a=>a.canonicalWordId===row.canonical_word_id&&a.attemptKind==='lesson_production')!,dictation=projection.attempts.find(a=>a.canonicalWordId===row.canonical_word_id&&a.attemptKind==='lesson_dictation')!;
  const decision=decideControlledGraduationV1({coverWrite:{eventId:cover.assignmentItemId,outcome:cover.isCorrect?'pass':'fail'},sentenceDictation:{eventId:dictation.assignmentItemId,outcome:dictation.isCorrect?'pass':'fail'}});
  const base={canonicalWordId:row.canonical_word_id,scheduleWordId:row.id,coverItemId:cover.assignmentItemId,dictationItemId:dictation.assignmentItemId,decision:decision.decision,decisionReason:decision.reason,expectedStateRevision:hydrated.schedule.stateRevision};
  if(decision.decision!=='PASS'||hydrated.schedule.state.route.membership!=='CONTROLLED_REACQUISITION')return {...base,transition:null};
  // This transient planner event is never persisted as a receipt identity.
  // SQL binds the reducer-produced state to the real receipt created in the
  // same Finish transaction, then invokes the existing transition RPC.
  const eventId=`greek-finish-plan:${c.assignmentId}:${row.canonical_word_id}`;
  const reduced=hydrated.schedule.executor.reduce(hydrated.schedule.state,{kind:'CONTROLLED_PASS',eventId,occurredOn:c.completionDay.completedOn},targetPolicy);
  if(reduced.disposition==='REJECTED'||reduced.finalRungDelegated)throw Error('greek_finish_target_reducer_rejected');
  const source:TargetTransitionSource={kind:'CONTROLLED_PASS_APPLIED',receipt:{id:eventId,child_id:c.childId,canonical_word_id:row.canonical_word_id,controlled_policy_version:'ADLE_CONTROLLED_GRADUATION_V1_OR',decision:'PASS',completed_on:c.completionDay.completedOn,decided_at:observedAt}};
  const toState=serializeTargetReducerState({state:reduced.nextState,previous:hydrated.schedule.persistedState,source,occurredOn:c.completionDay.completedOn,occurredAt:source.receipt.decided_at});
  if(!toState)throw Error('greek_finish_target_serialization_invalid');
  return {...base,transition:{fromState:hydrated.schedule.persistedState,toState,reason:reduced.reason,reducerVersion:TARGET_REVIEW_POLICY_VERSION}};
 });
 return {schemaVersion:1 as const,contextFingerprint,expectedStateVersion:c.checkpoint.stateVersion,beforePayloadFingerprint:fingerprintSnapshotValue(c.checkpoint.payload),projection,legacy,targetPlans};
}
export type GreekFinishPlan=ReturnType<typeof planGreekRootFinish>;
