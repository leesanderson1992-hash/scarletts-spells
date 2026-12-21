'use client';
import { useState } from 'react';
import type { EdSpellingQuestion } from '@/lib/adle/ed-sounds/lesson';
import { MultipleChoice } from './multiple-choice';
import { HearWordButton } from './authored-audio';
export interface EdRocketChoiceProps {question:EdSpellingQuestion;energy:number;stageCount:number;selectedOptionId:string|null;muted:boolean;onSelected:(id:string)=>void;onContinue:()=>void;last:boolean}
/** The rocket is presentation. The shared MultipleChoice owns answers and retry. */
export function EdRocketChoice(p:EdRocketChoiceProps){
 const [launched,setLaunched]=useState(false);const position=p.question.sentence.toLocaleLowerCase('en-GB').indexOf(p.question.answer);
 const before=p.question.sentence.slice(0,position),after=p.question.sentence.slice(position+p.question.answer.length);
 return <section className="ed-rocket-task grid gap-4 text-cyan-50" data-ed-rocket-energy={p.energy}>
  <p className="text-center text-sm font-black uppercase tracking-widest">Charging stage {p.question.stage+1} of {p.stageCount}</p>
  <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]"><div className="grid gap-4">
   <p className="rounded-3xl bg-white p-5 text-center text-xl font-bold text-slate-950">{before}________{after}</p>
   <div className="flex flex-wrap justify-center gap-3"><HearWordButton word={p.question.sentence} label="Hear sentence" kind="dictation" muted={p.muted}/><HearWordButton word={p.question.answer} selection={{senseId:p.question.senseId,ipa:p.question.ipa}} fallbackPronunciation={{word:p.question.answer,ipa:p.question.ipa}} label="Hear word" muted={p.muted}/></div>
   <MultipleChoice key={p.question.id} question={{id:p.question.id,kind:'why',prompt:'Choose the spelling that fits',options:p.question.options,correctOptionId:p.question.answer,explanation:p.question.explanation}} selectedOptionId={p.selectedOptionId} muted={p.muted} feedbackIcons onSelected={p.onSelected} onContinue={()=>{if(p.last){setLaunched(true);setTimeout(p.onContinue,1000);}else p.onContinue();}} continueLabel={p.last?'Launch rocket!':'Continue'}/>
  </div><div className="ed-rocket-panel grid gap-4 overflow-hidden rounded-3xl bg-indigo-950 p-5 text-center text-white">
   <svg viewBox="0 0 180 220" className={`mx-auto h-52 w-44 motion-safe:transition-transform motion-safe:duration-1000 ${launched?'motion-safe:-translate-y-64':''}`} role="img" aria-label={launched?'Rocket launching':'Rocket charging'}><path d="M70 165Q90 225 110 165" fill="#fbbf24" opacity={p.energy>=50?1:.15}/><path d="M65 115L35 165L65 155M115 115L145 165L115 155" fill="#f472b6"/><path d="M65 155V70Q70 30 90 12Q110 30 115 70V155Q90 170 65 155" fill="#fff"/><path d="M66 70Q70 30 90 12Q110 30 114 70" fill="#db2777"/><circle cx="90" cy="95" r="17" fill="#a5f3fc" stroke="#0891b2" strokeWidth="5"/><path d="M80 130H100V160H80Z" fill="#8b5cf6"/></svg>
   <p className="font-black">Rocket energy: {launched?100:p.energy}%</p><div className="flex gap-2" aria-label="Four energy cells">{[25,50,75,100].map(n=><span key={n} className={`h-4 flex-1 rounded ${p.energy>=n||launched?'bg-pink-400':'bg-white/20'}`}/>)}</div><p>{launched?'3, 2, 1… lift-off!':p.energy>=75?'Engines rumbling':p.energy>=50?'Engines charging':p.energy>=25?'Controls and lights on':'Dormant'}</p>
  </div></div>
 </section>;
}
