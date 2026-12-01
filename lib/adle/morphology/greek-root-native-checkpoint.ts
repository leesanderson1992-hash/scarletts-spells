import { greekRootComponent, greekRootTreeParts } from './greek-root-ancestry';
import type { CompiledGreekRootSnapshotV3 } from './greek-root-snapshot';
import type { GreekRootProgressContext, GreekRootProgressV1 } from '@/lib/adle/morphology/greek-root-progress';
import { greekRootProgressValid, greekRootProgressTransitionValid, initialGreekRootProgress } from '@/lib/adle/morphology/greek-root-progress';
import { greekSpeechReceiptValid, type GreekSpeechReceipt } from './greek-device-speech';
import { semanticJson } from '@/lib/adle/inflection/semantic-json';
import type { GreekSessionRead } from './greek-root-session-service';
export interface GreekNativeCheckpointV1 { schemaVersion:1; snapshotFingerprint:string; state:GreekRootProgressV1; speechReceipts:Record<string,GreekSpeechReceipt> }
/** Client-safe projection of an already server-validated immutable snapshot. */
export function greekNativeProgressContext(s:CompiledGreekRootSnapshotV3):GreekRootProgressContext{
 const l=s.payload.resolvedLesson;
 return {content:{id:l.contentVersion,families:l.facts.families.map(f=>({id:f.familyKey,root:f.root,meaning:f.meaning,origin:'Greek',words:l.facts.words.filter((_,i)=>l.roster[i].familyKey===f.familyKey).map(w=>({id:w.canonicalWordId,word:w.spelling,meaning:w.definition,sentence:w.sentence,wordSum:w.wordSum,familyRootPartId:l.roster.find(r=>r.canonicalWordId===w.canonicalWordId)!.componentPartId,parts:greekRootTreeParts(w,l.roster.find(r=>r.canonicalWordId===w.canonicalWordId)!.componentPartId).map(p=>({id:p.id,text:p.surfaceText,sourceText:p.sourceText,role:p.kind,meaning:p.gloss}))}))}))},oraclePageCount:s.payload.teaching.oracle.pages.length+1,
 words:l.facts.words.map((w,i)=>{const bank=s.payload.teaching.forge.banks[i],choices=s.payload.teaching.archery.choices[i];return {id:w.canonicalWordId,rootRange:greekRootComponent(w,l.roster[i].componentPartId).displayRange,expectedForgePieceIds:bank.expectedIds,...(w.rootAncestry?{canonicalForgePartCount:w.parts.length}:{}),forgeBankPieceIds:bank.bank.map(p=>p.id),archeryChoices:choices.options.map(o=>({id:o.id,correct:o.id===choices.correctChoiceId}))};})};
}
export function initialGreekNativeCheckpoint(s:CompiledGreekRootSnapshotV3):GreekNativeCheckpointV1{return {schemaVersion:1,snapshotFingerprint:s.provenance.sourceFingerprint,state:initialGreekRootProgress(greekNativeProgressContext(s)),speechReceipts:{}};}
export function greekNativeCheckpointValid(value:unknown,s:CompiledGreekRootSnapshotV3):value is GreekNativeCheckpointV1{
 try{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==4)return false;
  const p=value as GreekNativeCheckpointV1;
  if(p.schemaVersion!==1||p.snapshotFingerprint!==s.provenance.sourceFingerprint||!greekRootProgressValid(p.state,greekNativeProgressContext(s))||!p.speechReceipts||typeof p.speechReceipts!=='object'||Array.isArray(p.speechReceipts))return false;
  const submitted=Object.keys(p.state.trial.sentenceAttempts);
  return Object.keys(p.speechReceipts).length===submitted.length && submitted.every(id=>{const utterance=s.payload.teaching.utterances.find(u=>u.canonicalWordId===id);return !!utterance&&greekSpeechReceiptValid(p.speechReceipts[id],utterance);});
 }catch{return false;}
}
/** Completion belongs only to atomic Finish, never an ordinary checkpoint. */
export function greekNativeCheckpointTransitionValid(previous:unknown,next:unknown,s:CompiledGreekRootSnapshotV3):next is GreekNativeCheckpointV1{
 if(!greekNativeCheckpointValid(next,s)||next.state.trial.finished)return false;
 if(previous===null)return semanticJson(next)===semanticJson(initialGreekNativeCheckpoint(s));
 if(!greekNativeCheckpointValid(previous,s)||previous.state.trial.finished||!greekRootProgressTransitionValid(previous.state,next.state,greekNativeProgressContext(s)))return false;
 for(const [id,receipt] of Object.entries(previous.speechReceipts))if(semanticJson(receipt)!==semanticJson(next.speechReceipts[id]))return false;
 return Object.keys(next.speechReceipts).filter(id=>!Object.hasOwn(previous.speechReceipts,id)).every(id=>previous.state.stage==='trial'&&previous.state.trial.phase==='dictate'&&previous.state.trial.activeWordId===id&&!Object.hasOwn(previous.state.trial.sentenceAttempts,id)&&Object.hasOwn(next.state.trial.sentenceAttempts,id));
}
/** UI celebration follows an atomic server completion readback. Ordinary
 * save acknowledgements and locally finished flags cannot reach this state. */
export function greekNativeFinishReadValid(value:unknown,s:CompiledGreekRootSnapshotV3,before:GreekNativeCheckpointV1,expectedVersion:number):value is GreekSessionRead{
 const r=value as GreekSessionRead;
 return !!r&&Object.keys(r).length===8&&r.schemaVersion===1&&r.snapshotFingerprint===s.provenance.sourceFingerprint&&r.completed===true&&r.assignmentStatus==='completed'&&r.sessionStage==='session_complete'&&(r.lastRequestId===null||typeof r.lastRequestId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(r.lastRequestId))&&Number.isSafeInteger(expectedVersion)&&expectedVersion>=1&&r.stateVersion===expectedVersion+1&&greekNativeCheckpointValid(before,s)&&!before.state.trial.finished&&greekNativeCheckpointValid(r.checkpoint,s)&&r.checkpoint.state.trial.finished&&semanticJson(r.checkpoint)===semanticJson({...before,state:{...before.state,trial:{...before.state.trial,finished:true}}});
}
