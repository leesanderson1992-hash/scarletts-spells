'use client';
import {useState} from 'react';
import type {EdLessonWord} from '@/lib/adle/ed-sounds/lesson';
import {edFunctionQuestion} from '@/lib/adle/ed-sounds/lesson';
import type {EdProgressV1} from '@/lib/adle/ed-sounds/progress';
import {SplitHandle} from './split-handle';
import {MultipleChoice} from './multiple-choice';
export function EdCleaver(props:{word:EdLessonWord;stepLabel:string;muted:boolean;initialProgress?:EdProgressV1['cleaverProgress'][string];onProgress:(p:EdProgressV1['cleaverProgress'][string])=>void;onContinue:()=>void}){
 const [state,setState]=useState(props.initialProgress??{revealed:false,questionShown:false,selectedOptionId:null,firstSelectedOptionId:null,splitMisses:0});
 const parts=props.word.facts.parts;
 function change(update:Partial<typeof state>){const next={...state,...update};setState(next);props.onProgress(next);}
 return <section className="grid gap-5 text-center"><p className="text-xs font-black uppercase tracking-widest text-cyan-200">{props.stepLabel}</p>
 {!state.questionShown?<SplitHandle word={props.word.word} splitPoints={[parts.at(-1)!.displayRange.start]} isolatedComponentIndex={parts.length-1} components={parts.map(p=>p.sourceText)} componentMeanings={parts.map(p=>p.gloss)} misses={state.splitMisses??0} correct={state.revealed} muted={props.muted} feedbackIcons prompt="Find the suffix -ed. Split at the gap before it." onMiss={splitMisses=>change({splitMisses})} onCorrect={()=>change({revealed:true})} onContinue={()=>change({questionShown:true})} continueLabel="Continue"/>:
 <><p className="text-3xl font-black text-white">{props.word.word}</p><MultipleChoice question={edFunctionQuestion(props.word)} muted={props.muted} feedbackIcons selectedOptionId={state.selectedOptionId} onSelected={selectedOptionId=>change({selectedOptionId,firstSelectedOptionId:state.firstSelectedOptionId??selectedOptionId})} onContinue={props.onContinue}/></>}
 </section>;
}
