'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import type {EdSpellingQuestion} from '@/lib/adle/ed-sounds/lesson';
import {MultipleChoice} from './multiple-choice';
import {HearWordButton} from './authored-audio';
import {playInteractionSound} from './sound';
export interface EdRocketChoiceProps {question:EdSpellingQuestion;energy:number;stageCount:number;selectedOptionId:string|null;muted:boolean;onSelected:(id:string)=>void;onContinue:()=>void;last:boolean}
function Rocket({launching=false}:{launching?:boolean}){
 return <svg viewBox="0 0 180 250" className={launching?'ed-launch-rocket':'mx-auto h-52 w-44'} role="img" aria-label={launching?'Rocket blasting off':'Rocket charging'}>
  <path d="M66 162Q70 238 90 248Q110 238 114 162" fill="#ff8d24"/><path d="M76 162Q78 214 90 235Q102 214 104 162" fill="#ffe766"/>
  <path d="M65 115L35 165L65 155M115 115L145 165L115 155" fill="#f472b6"/><path d="M65 155V70Q70 30 90 12Q110 30 115 70V155Q90 170 65 155" fill="#fff"/>
  <path d="M66 70Q70 30 90 12Q110 30 114 70" fill="#db2777"/><circle cx="90" cy="95" r="17" fill="#a5f3fc" stroke="#0891b2" strokeWidth="5"/><path d="M80 130H100V160H80Z" fill="#8b5cf6"/>
 </svg>;
}
/** Shared MultipleChoice owns grading; this wrapper only controls pace and celebration. */
export function EdRocketChoice(p:EdRocketChoiceProps){
 const [launched,setLaunched]=useState(false),live=useRef({onContinue:p.onContinue,muted:p.muted});
 useEffect(()=>{live.current={onContinue:p.onContinue,muted:p.muted};},[p.onContinue,p.muted]);
 useEffect(()=>{if(!launched)return;playInteractionSound('rocket_launch',live.current.muted);playInteractionSound('spell_cast',live.current.muted);const timer=setTimeout(()=>live.current.onContinue(),3000);return()=>clearTimeout(timer);},[launched]);
 const position=p.question.sentence.toLocaleLowerCase('en-GB').indexOf(p.question.answer),before=p.question.sentence.slice(0,position),after=p.question.sentence.slice(position+p.question.answer.length);
 return <section className="ed-rocket-task grid gap-3 text-cyan-50" data-ed-rocket-energy={p.energy} data-ed-launch={launched?'blast-off':'charging'}>
  <p className="text-center text-sm font-black uppercase tracking-widest">Charging stage {p.question.stage+1} of {p.stageCount}</p>
  <div className="grid items-start gap-4 lg:grid-cols-[1.5fr_1fr]"><div className="grid gap-3">
   <p className="ed-rocket-sentence rounded-2xl bg-white p-4 text-center text-xl font-bold text-slate-950">{before}________{after}</p>
   <div className="flex flex-wrap justify-center gap-3"><HearWordButton word={p.question.sentence} label="Hear sentence" kind="dictation" muted={p.muted}/><HearWordButton word={p.question.answer} selection={{senseId:p.question.senseId,ipa:p.question.ipa}} fallbackPronunciation={{word:p.question.answer,ipa:p.question.ipa}} label="Hear word" muted={p.muted}/></div>
   <MultipleChoice key={p.question.id} question={{id:p.question.id,kind:'why',prompt:'Choose the spelling that fits',options:p.question.options,correctOptionId:p.question.answer,explanation:p.question.explanation}} selectedOptionId={p.selectedOptionId} muted={p.muted} feedbackIcons onSelected={p.onSelected} autoAdvanceDelayMs={700} onContinue={()=>{if(p.last)setLaunched(true);else p.onContinue();}}/>
  </div><div className="ed-rocket-panel grid gap-3 overflow-hidden rounded-3xl p-4 text-center text-white">
   <Rocket/><p className="font-black">Rocket energy: {launched?100:p.energy}%</p>
   <div className="ed-rocket-charge" role="progressbar" aria-label="Rocket energy" aria-valuenow={p.energy} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${p.energy}%`}}/></div>
   <p>{p.energy>=75?'Engines rumbling':p.energy>=50?'Engines charging':p.energy>0?'Controls and lights on':'Ready to charge'}</p>
  </div></div>
  {launched?<div className="ed-launch-celebration" data-adie-inline="off" role="status" aria-label="Rocket blast-off celebration"><h2>3, 2, 1… LIFT OFF!</h2><Rocket launching/>
   <div className="ed-launch-smoke" aria-hidden="true">{Array.from({length:9},(_,i)=><span key={i} style={{left:`${i*12-5}%`,animationDelay:`${i%3*.08}s`}}/>)}</div>
   <div className="ed-launch-sparks" aria-hidden="true">{Array.from({length:18},(_,i)=><span key={i} style={{'--spark-x':`${(i%6-2.5)*120}px`,'--spark-y':`${-60-Math.floor(i/6)*110}px`,animationDelay:`${i%4*.06}s`} as CSSProperties}>✦</span>)}</div>
  </div>:null}
 </section>;
}
