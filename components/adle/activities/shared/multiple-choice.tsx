'use client';
import { useEffect, useRef, useState } from 'react';
import type { DegreeQuestion } from '@/lib/adle/inflection/contracts';
import { AnswerFeedback } from './answer-feedback';
import { playInteractionSound } from './sound';
import { LessonFooterAction } from '@/components/adle/first-impression/lesson-footer';

/** Shared question/feedback/retry engine. Presentation wrappers own no grading. */
export function MultipleChoice(props:{question:DegreeQuestion;muted?:boolean;feedbackIcons?:boolean;selectedOptionId?:string|null;onSelected?:(id:string)=>void;onContinue:()=>void;continueLabel?:string;autoAdvanceDelayMs?:number}){
  const [selected,setSelected]=useState<string|null>(props.selectedOptionId??null);
  const correct=selected===props.question.correctOptionId;
  const advanced=useRef(false);const {autoAdvanceDelayMs,onContinue}=props;
  useEffect(()=>{if(!correct||autoAdvanceDelayMs===undefined||advanced.current)return;const timer=setTimeout(()=>{advanced.current=true;onContinue();},autoAdvanceDelayMs);return()=>clearTimeout(timer);},[correct,autoAdvanceDelayMs,onContinue]);
  return <section className="grid gap-4 text-center" data-multiple-choice={props.question.id}>
    <AnswerFeedback enabled={props.feedbackIcons} correct={selected===null?null:correct} sound={false} attemptKey={selected??undefined}/>
    <h2 className="text-xl font-bold text-cyan-100">{props.question.prompt}</h2>
    <div role="group" aria-label="Choose one answer" className="grid gap-3">{props.question.options.map(option=><button type="button" key={option.id} disabled={correct} aria-pressed={selected===option.id} onClick={()=>{playInteractionSound(option.id===props.question.correctOptionId?'snap':'resist',props.muted);setSelected(option.id);props.onSelected?.(option.id);}}
      className={`min-h-16 rounded-2xl border p-4 text-left font-bold focus-visible:ring-4 focus-visible:ring-cyan-300 ${selected===option.id?correct?'bg-emerald-100 text-emerald-950':'bg-rose-100 text-rose-950':'border-cyan-300/40 bg-white/10 text-white'}`}>{option.text}</button>)}</div>
    <p aria-live="polite" className="min-h-6 text-cyan-100">{selected===null?'Choose one answer.':`${correct?'Correct.':'Not quite. Try again.'} ${props.question.explanation}`}</p>
    {correct&&props.autoAdvanceDelayMs===undefined?<LessonFooterAction><button type="button" autoFocus onClick={props.onContinue} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">{props.continueLabel??'Continue'}</button></LessonFooterAction>:null}
  </section>;
}
