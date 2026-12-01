import 'server-only';
import { randomUUID } from 'node:crypto';
import { fingerprintSnapshotValue } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import { greekUuid } from './greek-root-canonical';
import { validateGreekRootSnapshotV3, type CompiledGreekRootSnapshotV3 } from './greek-root-snapshot';
import { greekNativeCheckpointValid,greekNativeFinishReadValid, type GreekNativeCheckpointV1 } from './greek-root-native-checkpoint';
import { planGreekRootFinish,type GreekFinishContext } from './greek-root-finish-plan';
import type { GreekCheckpointRequest, GreekCheckpointAck } from './greek-root-checkpoint-transport';
export interface GreekSessionRead {schemaVersion:1;snapshotFingerprint:string;stateVersion:number;checkpoint:GreekNativeCheckpointV1|null;lastRequestId:string|null;completed:boolean;assignmentStatus:'pending'|'completed';sessionStage:'specialist_lesson'|'session_complete'}
export interface GreekFinishRequest {assignmentId:string;snapshotFingerprint:string;expectedStateVersion:number}
export interface GreekOwnedAssignment {childId:string;parentUserId:string;date:string;snapshot:unknown;metadata:unknown}
export interface GreekSessionServicePorts {
 currentUser:()=>Promise<{id:string}|null>;
 ownedAssignment:(userId:string,assignmentId:string)=>Promise<GreekOwnedAssignment|null>;
 rpc:(name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:{message:string}|null}>;
}
function errorCode(message:string){if(message.includes('SAFETY_REVOKED'))return 'greek_session_safety_revoked';if(message.includes('VERSION_CONFLICT'))return 'greek_checkpoint_version_conflict';if(message.includes('REQUEST_REUSE_CONFLICT'))return 'greek_checkpoint_request_conflict';return 'greek_session_operation_failed';}
/** Session identity always comes from authentication and an owned database row.
 * Client parent/child fields never select a privileged RPC's ownership scope. */
export function createGreekSessionService(ports:GreekSessionServicePorts){
 async function owned(assignmentId:string):Promise<{userId:string;header:GreekOwnedAssignment;snapshot:CompiledGreekRootSnapshotV3}>{
  if(!greekUuid(assignmentId))throw Error('greek_session_assignment_invalid');
  const user=await ports.currentUser();if(!user)throw Error('greek_session_not_authenticated');
  const header=await ports.ownedAssignment(user.id,assignmentId);
  if(!header||header.parentUserId!==user.id||!greekUuid(header.childId))throw Error('greek_session_assignment_not_owned');
  const result=validateGreekRootSnapshotV3(header.snapshot,{lessonRouteMetadata:header.metadata,assignment:{childId:header.childId,parentUserId:user.id,date:header.date}});
  if(!result.ok)throw Error('greek_session_snapshot_invalid');
  return {userId:user.id,header,snapshot:result.snapshot};
 }
 return {
  async finish(value:unknown):Promise<GreekSessionRead>{
   if(!value||typeof value!=='object'||Array.isArray(value))throw Error('greek_finish_request_invalid');
   const request=value as GreekFinishRequest;
   if(Object.keys(request).length!==3||!Number.isSafeInteger(request.expectedStateVersion)||request.expectedStateVersion<1||request.expectedStateVersion>2147483646)throw Error('greek_finish_request_invalid');
   const {userId,header,snapshot}=await owned(request.assignmentId);
   if(request.snapshotFingerprint!==snapshot.provenance.sourceFingerprint)throw Error('greek_finish_snapshot_invalid');
   const args={p_assignment_id:request.assignmentId,p_child_id:header.childId,p_parent_user_id:userId};
   const loaded=await ports.rpc('adle_greek_finish_context_finish_day_v2',args);
   if(loaded.error)throw Error(errorCode(loaded.error.message));
   const context=loaded.data as GreekFinishContext;
   if(!context||context.assignmentId!==request.assignmentId||context.childId!==header.childId||context.parentUserId!==userId||context.snapshotFingerprint!==request.snapshotFingerprint||!context.checkpoint||!greekNativeCheckpointValid(context.checkpoint.payload,snapshot))throw Error('greek_finish_context_invalid');
   const before=structuredClone(context.checkpoint.payload);
   let plan:ReturnType<typeof planGreekRootFinish>|null=null;
   if(context.assignmentStatus==='completed')before.state.trial.finished=false;
   else{
    if(context.checkpoint.stateVersion!==request.expectedStateVersion)throw Error('greek_checkpoint_version_conflict');
    plan=planGreekRootFinish({snapshot,context,bundleId:randomUUID()});
   }
   const result=await ports.rpc('complete_adle_greek_root_finish_day_v2',{...args,p_snapshot_fingerprint:request.snapshotFingerprint,p_expected_state_version:request.expectedStateVersion,p_plan:plan});
   if(result.error)throw Error(errorCode(result.error.message));
   if(!greekNativeFinishReadValid(result.data,snapshot,before,request.expectedStateVersion))throw Error('greek_finish_ack_invalid');
   return structuredClone(result.data);
  },
  async load(assignmentId:string){
   const {userId,header,snapshot}=await owned(assignmentId);
   const adopted=await ports.rpc('adopt_adle_greek_session_v1',{p_assignment_id:assignmentId,p_child_id:header.childId,p_parent_user_id:userId});
   if(adopted.error)throw Error(errorCode(adopted.error.message));
   const adoption=adopted.data as {ok?:unknown;adopted?:unknown;nextMajorStage?:unknown};
   if(!adoption||Object.keys(adoption).length!==3||adoption.ok!==true||adoption.adopted!==true||!['specialist_lesson','session_complete'].includes(String(adoption.nextMajorStage)))throw Error('greek_session_adoption_invalid');
   const result=await ports.rpc('load_adle_greek_checkpoint_v1',{p_assignment_id:assignmentId,p_child_id:header.childId,p_parent_user_id:userId});
   if(result.error)throw Error(errorCode(result.error.message));
   const r=result.data as GreekSessionRead;
   if(!r||Object.keys(r).length!==8||r.schemaVersion!==1||r.snapshotFingerprint!==snapshot.provenance.sourceFingerprint||!Number.isSafeInteger(r.stateVersion)||r.stateVersion<0||typeof r.completed!=='boolean'||r.assignmentStatus!==(r.completed?'completed':'pending')||r.sessionStage!==(r.completed?'session_complete':'specialist_lesson')||(r.lastRequestId!==null&&!greekUuid(r.lastRequestId))||(r.checkpoint===null?(r.stateVersion!==0||r.completed||r.lastRequestId!==null):(!greekNativeCheckpointValid(r.checkpoint,snapshot)||r.stateVersion<1||r.checkpoint.state.trial.finished!==r.completed)))throw Error('greek_session_restore_invalid');
   return {assignmentId,childId:header.childId,parentUserId:userId,snapshot,checkpoint:structuredClone(r)};
  },
  async save(value:unknown):Promise<GreekCheckpointAck>{
   if(!value||typeof value!=='object'||Array.isArray(value))throw Error('greek_checkpoint_request_invalid');
   const request=value as GreekCheckpointRequest;
   const {userId,header,snapshot}=await owned(request.assignmentId);
   if(Object.keys(request).length!==8||request.schemaVersion!==1||request.parentUserId!==userId||request.snapshotFingerprint!==snapshot.provenance.sourceFingerprint||!greekUuid(request.requestId)||!Number.isSafeInteger(request.expectedStateVersion)||request.expectedStateVersion<0||!greekNativeCheckpointValid(request.payload,snapshot)||request.payload.state.trial.finished||fingerprintSnapshotValue(request.payload)!==request.payloadFingerprint)throw Error('greek_checkpoint_request_invalid');
   const result=await ports.rpc('persist_adle_greek_checkpoint_v1',{p_assignment_id:request.assignmentId,p_child_id:header.childId,p_parent_user_id:userId,p_request:structuredClone(request)});
   if(result.error)throw Error(errorCode(result.error.message));
   const ack=result.data as GreekCheckpointAck;
   if(!ack||Object.keys(ack).length!==4||ack.ok!==true||ack.requestId!==request.requestId||ack.payloadFingerprint!==request.payloadFingerprint||ack.stateVersion!==request.expectedStateVersion+1)throw Error('greek_checkpoint_ack_invalid');
   return structuredClone(ack);
  },
 };
}
