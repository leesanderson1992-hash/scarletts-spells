"use client";
import { useEffect, useRef, useState } from 'react';
import { SentenceDictation, type SentenceDictationProps } from '@/components/adle/activities/shared/sentence-dictation';
import { createGreekDeviceSpeech, greekSpeechReceiptValid, type GreekSpeechReceipt, type GreekSpeechState, type GreekSpeechTarget } from '@/lib/adle/morphology/greek-device-speech';
import { greekBrowserSpeechPort } from './greek-browser-speech';
type Props=Omit<SentenceDictationProps,'deviceSpeechGate'|'deviceSpeechRequired'|'recordingSrc'|'deviceAudioOnly'|'audioText'|'onCheck'> & { target:GreekSpeechTarget; initialReceipt?:GreekSpeechReceipt; onCheck:(receipt:GreekSpeechReceipt)=>void|Promise<void> };
/** Parent keys by canonical word + snapshot fingerprint; a different sentence never inherits readiness. */
export function GreekTrackedSentenceDictation(props:Props){
  const {target,initialReceipt,muted}=props;
  const {canonicalWordId,utteranceSha256,text}=target;
  const [state,setState]=useState<GreekSpeechState>(()=>greekSpeechReceiptValid(initialReceipt,target)?{status:'complete',receipt:structuredClone(initialReceipt)}:{status:'idle',receipt:null});
  const player=useRef<ReturnType<typeof createGreekDeviceSpeech>|null>(null);
  const initial=useRef(initialReceipt);
  useEffect(()=>{
    const controller=createGreekDeviceSpeech({target:{canonicalWordId,utteranceSha256,text},port:greekBrowserSpeechPort(),now:Date.now,onState:setState,initialReceipt:initial.current});
    player.current=controller;
    return ()=>{controller.dispose();if(player.current===controller)player.current=null;};
  },[canonicalWordId,utteranceSha256,text]);
  useEffect(()=>{player.current?.setMuted(Boolean(muted));},[muted,canonicalWordId,utteranceSha256,text]);
  const receipt=state.receipt;
  const ready=!muted && state.status==='complete' && greekSpeechReceiptValid(receipt,target);
  const message=muted?'Sound is off. Turn sound on, then play the whole sentence.':state.status==='unavailable'?'A British English device voice is not ready. Try Play again. If none is installed, enable one on this device.':state.status==='error'?'The sentence did not finish playing. Play it again before checking.':state.status==='loading'?'Loading British English device voices…':state.status==='speaking'?'Listen to the whole sentence.':state.status==='queued'?'Starting the sentence…':ready?'The sentence has finished playing.':'Play the whole sentence before checking.';
  return <SentenceDictation {...props} audioText={target.text} deviceAudioOnly muted={muted} onCheck={async()=>{if(!ready || !receipt || !greekSpeechReceiptValid(receipt,target))return;await props.onCheck(receipt);}} deviceSpeechGate={{ready,playbackControl:<button type="button" disabled={muted||state.status==='loading'} onClick={()=>player.current?.play()} className="min-h-12 rounded-full bg-cyan-300 px-5 font-black text-slate-950 disabled:opacity-40">{state.status==='loading'?'Checking device voices…':'▶ Play sentence'}</button>,status:<p role={state.status==='error'||state.status==='unavailable'?'alert':'status'} className="text-center font-semibold text-cyan-100">{message}</p>}}/>;
}
