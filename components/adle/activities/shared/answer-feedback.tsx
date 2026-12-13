"use client";
import { useEffect, useRef } from "react";
import { playInteractionSound } from "./sound";
import { useReducedMotion } from "./motion";
/** Display-only feedback: the owning activity supplies its existing result. */
export function AnswerFeedback({enabled,correct,muted,sound=true,attemptKey,label}:{enabled?:boolean;correct:boolean|null;muted?:boolean;sound?:boolean;attemptKey?:string|number;label?:string}) {
 const previous=useRef({correct,attemptKey});
 const reducedMotion=useReducedMotion();
 useEffect(()=>{
  const changed=previous.current.correct!==correct || previous.current.attemptKey!==attemptKey;
  previous.current={correct,attemptKey};
  if(enabled && sound && changed && correct!==null) playInteractionSound(correct ? "sparkle" : "resist",muted);
 },[enabled,correct,attemptKey,muted,sound]);
 if(!enabled || correct===null)return null;
 return <div className="answer-feedback" data-answer-feedback={correct?"correct":"incorrect"} role="status" aria-live="polite">
  <span key={String(attemptKey)+String(correct)} className="answer-feedback-symbol" aria-hidden="true">{correct?"✓":"✕"}{correct&&!reducedMotion?<span className="answer-feedback-sparkles">✦ ✧ ✦</span>:null}</span>
  <span>{label??(correct?"Correct!":"Not quite — try again.")}</span>
 </div>;
}
