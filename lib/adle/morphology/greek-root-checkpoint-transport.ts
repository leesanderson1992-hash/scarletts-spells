import { semanticJson } from '@/lib/adle/inflection/semantic-json';
import type { GreekNativeCheckpointV1 } from './greek-root-native-checkpoint';
export interface GreekCheckpointRequest {
 schemaVersion:1; parentUserId:string; assignmentId:string; snapshotFingerprint:string;
 requestId:string; expectedStateVersion:number; payload:GreekNativeCheckpointV1; payloadFingerprint:string;
}
export interface GreekCheckpointAck {ok:true;requestId:string;stateVersion:number;payloadFingerprint:string}
export interface GreekIntentStorage {getItem(key:string):string|null;setItem(key:string,value:string):void;removeItem(key:string):void}
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const hash=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export async function greekBrowserCheckpointHash(value:unknown):Promise<string>{const result=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(semanticJson(value)));return [...new Uint8Array(result)].map(b=>b.toString(16).padStart(2,'0')).join('');}
/** One authenticated assignment transport. The progress coordinator owns its
 * ordered queue; this transport forbids overlapping distinct saves. A local
 * intent is a retry aid, never server persistence or completion authority. */
export function createGreekCheckpointTransport(input:{parentUserId:string;assignmentId:string;snapshotFingerprint:string;stateVersion:number;storage:GreekIntentStorage;newRequestId:()=>string;hashPayload?:(value:unknown)=>Promise<string>;validPayload:(value:unknown)=>value is GreekNativeCheckpointV1;send:(request:GreekCheckpointRequest)=>Promise<GreekCheckpointAck>}){
 if(!uuid(input.parentUserId)||!uuid(input.assignmentId)||!hash(input.snapshotFingerprint)||!Number.isSafeInteger(input.stateVersion)||input.stateVersion<0)throw Error('greek_checkpoint_transport_identity_invalid');
 const identity={parentUserId:input.parentUserId,assignmentId:input.assignmentId,snapshotFingerprint:input.snapshotFingerprint};
 const key=`greek-native:${identity.parentUserId}:${identity.assignmentId}:${identity.snapshotFingerprint}:intent`;
 let version=input.stateVersion,disposed=false,active:{signature:string;promise:Promise<GreekCheckpointAck>}|null=null;
 const copy=<T>(v:T):T=>structuredClone(v);
 function load():GreekCheckpointRequest|null{
  const raw=input.storage.getItem(key);if(raw===null)return null;
  const r=JSON.parse(raw) as GreekCheckpointRequest;
  if(!r||typeof r!=='object'||Object.keys(r).length!==8||r.schemaVersion!==1||r.parentUserId!==identity.parentUserId||r.assignmentId!==identity.assignmentId||r.snapshotFingerprint!==identity.snapshotFingerprint||!uuid(r.requestId)||!Number.isSafeInteger(r.expectedStateVersion)||r.expectedStateVersion<0||!hash(r.payloadFingerprint)||!input.validPayload(r.payload)||r.payload.snapshotFingerprint!==identity.snapshotFingerprint)throw Error('greek_checkpoint_intent_invalid');
  return copy(r);
 }
 async function run(payload:GreekNativeCheckpointV1):Promise<GreekCheckpointAck>{
  const payloadFingerprint=await (input.hashPayload??greekBrowserCheckpointHash)(payload);
  if(disposed)throw Error('greek_checkpoint_transport_disposed');
  let request=load();
  if(request&&(request.payloadFingerprint!==payloadFingerprint||semanticJson(request.payload)!==semanticJson(payload)))throw Error('greek_checkpoint_retry_required');
  if(!request){const requestId=input.newRequestId();if(!uuid(requestId)||!hash(payloadFingerprint))throw Error('greek_checkpoint_request_invalid');request={schemaVersion:1,parentUserId:identity.parentUserId,assignmentId:identity.assignmentId,snapshotFingerprint:identity.snapshotFingerprint,requestId,expectedStateVersion:version,payload:copy(payload),payloadFingerprint};input.storage.setItem(key,JSON.stringify(request));}
  const ack=await input.send(copy(request));
  if(disposed)throw Error('greek_checkpoint_transport_disposed');
  if(!ack||Object.keys(ack).length!==4||ack.ok!==true||!Number.isSafeInteger(ack.stateVersion)||ack.requestId!==request.requestId||ack.payloadFingerprint!==request.payloadFingerprint||ack.stateVersion!==request.expectedStateVersion+1)throw Error('greek_checkpoint_ack_invalid');
  version=Math.max(version,ack.stateVersion);
  input.storage.removeItem(key);
  return copy(ack);
 }
 return {getStateVersion:()=>version,pendingIntent:async()=>{const r=load();if(!r)return null;const digest=await (input.hashPayload??greekBrowserCheckpointHash)(r.payload);if(disposed)throw Error("greek_checkpoint_transport_disposed");if(digest!==r.payloadFingerprint)throw Error("greek_checkpoint_intent_hash_invalid");return r;},save(payload:GreekNativeCheckpointV1):Promise<GreekCheckpointAck>{
  if(disposed)return Promise.reject(Error('greek_checkpoint_transport_disposed'));
  if(!input.validPayload(payload)||payload.snapshotFingerprint!==identity.snapshotFingerprint||payload.state.trial.finished)return Promise.reject(Error('greek_checkpoint_payload_invalid'));
  const frozen=structuredClone(payload);
  const signature=semanticJson(frozen);
  if(active)return active.signature===signature?active.promise:Promise.reject(Error('greek_checkpoint_save_in_flight'));
  const promise=Promise.resolve().then(()=>run(frozen)).finally(()=>{if(active?.promise===promise)active=null;});active={signature,promise};return promise;
 },dispose(){disposed=true;}};
}
