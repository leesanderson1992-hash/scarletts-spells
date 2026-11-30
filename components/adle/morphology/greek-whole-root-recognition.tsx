"use client";
import {useState} from 'react';

/** An explicit guided acknowledgement, with no fabricated internal boundary. */
export function GreekWholeRootRecognition(props:{word:string;meaning:string;recognised:boolean;onRecognise:()=>Promise<void>;onContinue:()=>void;continueLabel:string}){
 const [pending,setPending]=useState(false),[failed,setFailed]=useState(false);
 async function recognise(){
  if(pending||(props.recognised&&!failed))return;
  setPending(true);setFailed(false);
  try{await props.onRecognise();}catch{setFailed(true);}finally{setPending(false);}
 }
 return <section className="grid gap-4 text-center" aria-label="Whole-word root" aria-busy={pending}>
  <p><strong>{props.word}</strong> is the retained whole-word root, meaning <strong>{props.meaning}</strong>. There is no internal root boundary to cut.</p>
  <button type="button" className="brand-primary-btn" disabled={pending||(props.recognised&&!failed)} onClick={()=>void recognise()}>{props.recognised?'Whole root recognised':pending?'Saving…':'Recognise the whole root'}</button>
  {failed?<p role="alert">That recognition could not be saved. Please try again.</p>:null}
  <button type="button" className="brand-primary-btn" disabled={!props.recognised||pending||failed} onClick={props.onContinue}>{props.continueLabel}</button>
 </section>;
}
