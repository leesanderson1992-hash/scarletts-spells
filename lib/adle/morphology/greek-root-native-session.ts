import type { CompiledGreekRootSnapshotV3 } from './greek-root-snapshot';
import type { GreekSessionRead } from './greek-root-session-service';
import { createGreekProgressSession } from '@/lib/adle/morphology/greek-root-progress-session';
import type { GreekRootProgressV1 } from '@/lib/adle/morphology/greek-root-progress';
import { greekNativeProgressContext,greekNativeCheckpointValid,greekNativeCheckpointTransitionValid,type GreekNativeCheckpointV1 } from './greek-root-native-checkpoint';
import { createGreekCheckpointTransport,greekBrowserCheckpointHash,type GreekCheckpointRequest,type GreekCheckpointAck,type GreekIntentStorage } from './greek-root-checkpoint-transport';
import { greekSpeechReceiptValid,type GreekSpeechReceipt } from './greek-device-speech';
import { semanticJson } from '@/lib/adle/inflection/semantic-json';
type Intent={id:string;payload:GreekNativeCheckpointV1;signature:string;request:GreekCheckpointRequest|null};
type Journal={schemaVersion:1;assignmentId:string;parentUserId:string;snapshotFingerprint:string;intents:Intent[]};
const copy=<T>(v:T):T=>structuredClone(v);
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
/** Only unsubmitted text drafts may supersede an unsent draft. Original
 * attempts, speech receipts, activity facts and navigation keep their order. */
function replaceableDraft(previous:GreekRootProgressV1,next:GreekRootProgressV1){
 if(previous.stage!=='trial'||next.stage!=='trial'||previous.trial.phase!==next.trial.phase||previous.trial.activeWordId!==next.trial.activeWordId)return false;
 const p=copy(previous),id=p.trial.activeWordId;
 if(p.trial.phase==='reflect')p.trial.reflection=next.trial.reflection;
 else if(p.trial.phase==='dictate'&&!Object.hasOwn(p.trial.sentenceAttempts,id))p.trial.sentenceDrafts=copy(next.trial.sentenceDrafts);
 else if(p.trial.phase==='cover'&&!Object.hasOwn(p.trial.coverAttempts,id)&&p.trial.coverStates[id]?.state==='write'&&next.trial.coverStates[id]?.state==='write')p.trial.coverStates[id].attempt=next.trial.coverStates[id].attempt;
 else return false;
 return semanticJson(p)===semanticJson(next);
}
/** Authenticated read supplies the baseline. The full ordered intent queue is
 * written before RPCs, so an original answer queued behind a draft survives
 * reload. Local intents never replace the server's ownership/CAS authority. */
export async function createGreekNativeSession(input:{snapshot:CompiledGreekRootSnapshotV3;assignmentId:string;parentUserId:string;read:GreekSessionRead;storage:GreekIntentStorage;newRequestId:()=>string;hashPayload?:(v:unknown)=>Promise<string>;send:(request:GreekCheckpointRequest)=>Promise<GreekCheckpointAck>}){
 const s=copy(input.snapshot),fp=s.provenance.sourceFingerprint,assignmentId=input.assignmentId,parentUserId=input.parentUserId,read=copy(input.read),context=greekNativeProgressContext(s);
 if(!uuid(assignmentId)||!uuid(parentUserId)||s.assignment.parentUserId!==parentUserId||!read||Object.keys(read).length!==8||read.schemaVersion!==1||read.snapshotFingerprint!==fp||read.completed!==false||read.assignmentStatus!=='pending'||read.sessionStage!=='specialist_lesson'||!Number.isSafeInteger(read.stateVersion)||read.stateVersion<0||(read.lastRequestId!==null&&!uuid(read.lastRequestId))||(read.checkpoint===null?(read.stateVersion!==0||read.lastRequestId!==null):(!greekNativeCheckpointValid(read.checkpoint,s)||read.checkpoint.state.trial.finished||read.stateVersion<1)))throw Error('greek_native_session_read_invalid');
 const key=`greek-native:${parentUserId}:${assignmentId}:${fp}:queue`,transportKey=`greek-native:${parentUserId}:${assignmentId}:${fp}:intent`;
 const hash=input.hashPayload??greekBrowserCheckpointHash;
 let acknowledged=copy(read.checkpoint),intents:Intent[]=[];
 const receipts:Record<string,GreekSpeechReceipt>={...copy(read.checkpoint?.speechReceipts??{})};
 const raw=input.storage.getItem(key);let journalRaw=raw,started=false;
 if(raw!==null){
  const j=JSON.parse(raw) as Journal;
  if(!j||Object.keys(j).length!==5||j.schemaVersion!==1||j.assignmentId!==assignmentId||j.parentUserId!==parentUserId||j.snapshotFingerprint!==fp||!Array.isArray(j.intents))throw Error('greek_native_journal_invalid');
  let prior=acknowledged;
  for(const item of j.intents){
   if(!item||Object.keys(item).length!==4||!uuid(item.id)||item.signature!==semanticJson(item.payload)||!greekNativeCheckpointTransitionValid(prior,item.payload,s))throw Error('greek_native_journal_conflict');
   if(item.request!==null){const r=item.request;if(Object.keys(r).length!==8||r.schemaVersion!==1||r.parentUserId!==parentUserId||r.assignmentId!==assignmentId||r.snapshotFingerprint!==fp||r.requestId!==item.id||r.expectedStateVersion<0||!Number.isSafeInteger(r.expectedStateVersion)||semanticJson(r.payload)!==item.signature||r.payloadFingerprint!==await hash(r.payload))throw Error('greek_native_journal_request_invalid');}
   prior=item.payload;
  }
  if(new Set(j.intents.map(i=>i.id)).size!==j.intents.length)throw Error('greek_native_journal_invalid');
  intents=copy(j.intents);for(const i of intents)Object.assign(receipts,copy(i.payload.speechReceipts));
 }
 function persist(next:Intent[]){
  // Another tab may have written an original answer since this instance read
  // the queue. Never overwrite it with this tab's stale in-memory queue.
  if(input.storage.getItem(key)!==journalRaw)throw Error('greek_native_journal_changed');
  const encoded=next.length?JSON.stringify({schemaVersion:1,assignmentId,parentUserId,snapshotFingerprint:fp,intents:next} satisfies Journal):null;
  if(encoded!==null)input.storage.setItem(key,encoded);else input.storage.removeItem(key);
  journalRaw=encoded;
 }
 const transport=createGreekCheckpointTransport({parentUserId,assignmentId,snapshotFingerprint:fp,stateVersion:read.stateVersion,newRequestId:()=>{if(!intents[0])throw Error('greek_native_intent_missing');return intents[0].id;},hashPayload:hash,validPayload:(v):v is GreekNativeCheckpointV1=>greekNativeCheckpointValid(v,s),send:input.send,storage:{
  getItem(k){if(k!==transportKey)throw Error('greek_native_transport_scope');return intents[0]?.request?JSON.stringify(intents[0].request):null;},
  setItem(k,v){if(k!==transportKey||!intents[0])throw Error('greek_native_transport_scope');const request=JSON.parse(v) as GreekCheckpointRequest;if(request.requestId!==intents[0].id||semanticJson(request.payload)!==intents[0].signature)throw Error('greek_native_transport_intent_conflict');const next=copy(intents);next[0].request=request;persist(next);intents=next;},
  // Queue removal is committed together after the acknowledgement. Keeping
  // the pinned head request makes a failed cleanup safely retryable.
  removeItem(k){if(k!==transportKey)throw Error('greek_native_transport_scope');},
 }});
 function envelope(state:GreekRootProgressV1):GreekNativeCheckpointV1{return {schemaVersion:1,snapshotFingerprint:fp,state:copy(state),speechReceipts:Object.fromEntries(Object.keys(state.trial.sentenceAttempts).map(id=>{if(!receipts[id])throw Error('greek_native_speech_receipt_missing');return [id,copy(receipts[id])];}))};}
 const coordinator=createGreekProgressSession({context,initialProgress:read.checkpoint?.state,pendingProgress:intents.map(i=>i.payload.state),canReplacePending:replaceableDraft,onReplaceIntent:(previous,nextState)=>{
  const tail=intents.at(-1),payload=envelope(nextState);
  if(!tail||tail.request!==null||tail.signature!==semanticJson(envelope(previous))||!greekNativeCheckpointTransitionValid(intents.at(-2)?.payload??acknowledged,payload,s))throw Error('greek_native_draft_replace_invalid');
  const next=copy(intents);next[next.length-1]={...tail,payload,signature:semanticJson(payload)};persist(next);intents=next;
 },onIntent:state=>{
  const payload=envelope(state),signature=semanticJson(payload);if(intents.at(-1)?.signature===signature)return;
  if(!greekNativeCheckpointTransitionValid(intents.at(-1)?.payload??acknowledged,payload,s))throw Error('greek_native_intent_transition_invalid');
  const id=input.newRequestId();if(!uuid(id)||intents.some(i=>i.id===id))throw Error('greek_native_intent_id_invalid');const next=[...intents,{id,payload,signature,request:null}];persist(next);intents=next;
 },checkpoint:async state=>{
  const payload=envelope(state);if(!intents[0]||intents[0].signature!==semanticJson(payload))throw Error('greek_native_intent_order_conflict');
  await transport.save(payload);const next=intents.slice(1);persist(next);intents=next;acknowledged=copy(payload);
 }});
 return {getSnapshot:coordinator.getSnapshot,subscribe:coordinator.subscribe,current:coordinator.current,start(){started=true;coordinator.start();},retry:coordinator.retry,flush:coordinator.flush,
  update(edit:(state:GreekRootProgressV1)=>void){if(!started)return Promise.reject(Error('greek_native_session_not_started'));return coordinator.update(next=>{edit(next);if(semanticJson(next.trial.sentenceAttempts)!==semanticJson(coordinator.current().trial.sentenceAttempts))throw Error('greek_native_sentence_submit_required');});},
  async submitSentence(receipt:GreekSpeechReceipt){if(!started)throw Error('greek_native_session_not_started');const p=coordinator.current(),id=p.trial.activeWordId,u=s.payload.teaching.utterances.find(u=>u.canonicalWordId===id);if(p.stage!=='trial'||p.trial.phase!=='dictate'||!u||!greekSpeechReceiptValid(receipt,u))throw Error('greek_native_speech_receipt_invalid');if(Object.hasOwn(p.trial.sentenceAttempts,id)){await coordinator.flush();return;}const previous=receipts[id];receipts[id]=copy(receipt);try{await coordinator.update(n=>{n.trial.sentenceAttempts[id]=n.trial.sentenceDrafts[id]??'';});}catch(error){if(previous)receipts[id]=previous;else delete receipts[id];throw error;}},
  receipts:()=>copy(receipts),stateVersion:transport.getStateVersion,dispose(){coordinator.dispose();transport.dispose();},
 };
}
