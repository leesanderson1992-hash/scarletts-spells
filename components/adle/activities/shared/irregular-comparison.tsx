"use client";

import { useId, useState } from "react";
import type { SentenceSuffixBuilderProps } from "./sentence-suffix-builder";
import type { TransformTargetProps } from "./split-handle";
import { playInteractionSound } from "./sound";
import { CanonicalWordFacts } from "./canonical-word-facts";
import { MeaningConnectionActivity } from "@/components/adle/morphology/meaning-connection-activity";
import type { MeaningConnectionTarget } from "@/lib/adle/meaning-connection-contract";
import type { IrregularMeaningMatchProgress } from "@/lib/adle/inflection/irregular-practice";

/** Whole-word choices: the saved identity is the Dictionary word, never a fictitious suffix. */
export function IrregularSentenceChoice(props: SentenceSuffixBuilderProps) {
  return props.challenge ? <IrregularChallengeChoice {...props} /> : <LegacyIrregularSentenceChoice {...props} />;
}

function IrregularChallengeChoice(props: SentenceSuffixBuilderProps) {
  const challenge=props.challenge!;
  const [saved,setSaved]=useState(props.initialProgress??{rail:{placedIds:[null],completed:false},placed:false});
  const selected=challenge.choices.find(c=>c.id===saved.rail.placedIds[0]);
  const canonical=props.forms.find(w=>w.canonicalWordId===challenge.correctWordId)!;
  function choose(id:string){
    if(saved.placed)return;
    const correct=id===challenge.correctWordId;
    playInteractionSound(correct?"snap":"resist",props.muted);
    const next={rail:{placedIds:[id],completed:correct},placed:correct};
    setSaved(next);props.onProgress?.(next);
  }
  return <section className="grid gap-5 text-center text-cyan-50">
    <p className="text-xs font-black uppercase tracking-widest text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-2xl font-black">Can you spot the rule breaker?</h2>
    <p className="rounded-3xl bg-white p-5 text-xl font-bold text-slate-950">{props.sentence.before}<strong>{saved.placed?canonical.word:"________"}</strong>{props.sentence.after}</p>
    <div className="flex flex-wrap justify-center gap-4">{challenge.choices.map(choice=><button key={choice.id} type="button" disabled={saved.placed} aria-pressed={selected?.id===choice.id}
      onClick={()=>choose(choice.id)} className="min-h-12 rounded-xl border-2 border-cyan-300 px-6 py-3 text-2xl font-bold disabled:opacity-60">{choice.text}</button>)}</div>
    <p role="status">{selected ? saved.placed ? "Correct! Learn the whole comparison family." : "This is a rule breaker. The usual ending or more/most pattern does not work here. Try again." : "Some choices are spelling traps. Read the sentence and choose carefully."}</p>
    {saved.placed ? <><p className="text-2xl font-black">{challenge.familyForms.join(" → ")}</p><CanonicalWordFacts word={canonical.word} facts={canonical.facts!} />
      <button type="button" onClick={props.onContinue} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">Continue</button></> : null}
  </section>;
}

function LegacyIrregularSentenceChoice(props: SentenceSuffixBuilderProps) {
  const [saved, setSaved] = useState(props.initialProgress ?? {rail:{placedIds:[null], completed:false}, placed:false});
  const [message, setMessage] = useState("");
  const selected = props.forms.find(w => w.canonicalWordId === saved.rail.placedIds[0]);
  function choose(id: string) {
    const word = props.forms.find(w => w.canonicalWordId === id)!;
    const correct = word.degree === props.sentence.degree;
    playInteractionSound(correct?"snap":"resist",props.muted);
    const next = {rail:{placedIds:[id], completed:correct}, placed:correct};
    setSaved(next); props.onProgress?.(next);
    setMessage(correct ? "Correct. Notice the comparison meaning." : "Read the sentence again. Does it compare two, or pick one from a group?");
  }
  return <section className="grid gap-5 text-center text-cyan-50">
    <p className="text-xs font-black uppercase tracking-widest text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-2xl font-black">Choose the whole comparison word</h2>
    <p className="rounded-3xl bg-white p-5 text-xl font-bold text-slate-950">{props.sentence.before}<strong>{saved.placed ? selected?.word : "________"}</strong>{props.sentence.after}</p>
    <div className="flex flex-wrap justify-center gap-4">{props.forms.map(word => <button key={word.canonicalWordId} type="button" disabled={saved.placed} onClick={() => choose(word.canonicalWordId)} className="min-h-12 rounded-xl border-2 border-cyan-300 px-6 py-3 text-2xl font-bold disabled:opacity-60">{word.word}</button>)}</div>
    <p aria-live="polite">{message}</p>
    {saved.placed && selected?.facts ? <CanonicalWordFacts word={selected.word} facts={selected.facts} /> : null}
    {saved.placed ? <button type="button" onClick={props.onContinue} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">Continue</button> : null}
  </section>;
}

/** Relate complete forms and answer the reviewed rule question; there is nothing to cleave. */
export interface IrregularComparisonMatchProps extends TransformTargetProps {
  appearance?: "rule-breaker";
  matching?: {
    targets: readonly MeaningConnectionTarget[];
    progress: IrregularMeaningMatchProgress;
    onProgress: (progress:{connected:string[];misses:Record<string,number>})=>void;
    onComplete: (progress:{connected:string[];misses:Record<string,number>})=>void;
  };
}
export function IrregularComparisonMatch(props: IrregularComparisonMatchProps) {
  const [saved, setSaved] = useState(props.initialProgress ?? {revealed:false, questionShown:false, selectedOptionId:null});
  const questionId = useId();
  const t = props.transformation;
  function change(next: typeof saved) {setSaved(next); props.onProgress?.(next);}
  const correct = saved.selectedOptionId === props.question.correctOptionId;
  function chooseOption(id:string){
    if(correct)return;
    playInteractionSound(id===props.question.correctOptionId?"snap":"resist",props.muted);
    change({...saved,selectedOptionId:id});
  }
  if(props.matching && !props.matching.progress.complete) return <MeaningConnectionActivity
    title="Match each comparison word to its meaning" continueLabel="Continue" eyebrow="Comparison families"
    instruction="Choose a word, then choose its meaning. Use touch, pointer or keyboard."
    wrongFeedback="Try again. Think about the whole word and the comparison it describes."
    targets={props.matching.targets} muted={props.muted} initialConnected={props.matching.progress.connected}
    initialMisses={props.matching.progress.misses} onProgress={props.matching.onProgress} onComplete={props.matching.onComplete} />;
  if(props.appearance === "rule-breaker" && saved.revealed) return <section className="comparison-rule-quiz" aria-labelledby={questionId}>
    <header className="comparison-rule-quiz-header">
      <p className="comparison-rule-quiz-family-inline" aria-label={`${t.base} comparison family`}><strong>{t.base}</strong><span aria-hidden="true">→</span><strong>{t.result}</strong></p>
      <p className="comparison-rule-quiz-step">{props.stepLabel?.replace("Word ","Question ")}</p>
    </header>
    <p className="comparison-rule-quiz-reminder">{t.explanation}</p>
    <div className="comparison-rule-quiz-question"><p className="comparison-rule-quiz-eyebrow"><span aria-hidden="true">✦</span> Rule-breaker check</p><h2 id={questionId}>{props.question.prompt}</h2><p>Choose one answer.</p></div>
    <div className="comparison-rule-quiz-options" role="group" aria-labelledby={questionId}>
      {props.question.options.map((option,index)=>{
        const selected=saved.selectedOptionId===option.id;
        const state=selected ? correct ? "correct" : "retry" : "idle";
        return <button key={option.id} type="button" className="comparison-rule-quiz-option" data-answer-state={state}
          aria-pressed={selected} disabled={correct} onClick={()=>chooseOption(option.id)}>
          <span className="comparison-rule-quiz-letter" aria-hidden="true">{String.fromCharCode(65+index)}</span>
          <span>{option.text}</span><span className="comparison-rule-quiz-result" aria-hidden="true">{selected ? correct ? "✓" : "↻" : ""}</span>
        </button>;
      })}
    </div>
    {saved.selectedOptionId!==null ? <div className="comparison-rule-quiz-feedback" data-answer-state={correct?"correct":"retry"}>
      <p role="status" data-adie-inline="off">{correct ? `Correct! ${props.question.explanation}` : "Not quite. Learn the whole irregular form, then try another answer."}</p>
      {correct ? <button type="button" onClick={props.onContinue} className="comparison-rule-quiz-continue">Continue <span aria-hidden="true">→</span></button> : null}
    </div> : null}
  </section>;
  return <section className="grid gap-5 text-center text-cyan-50">
    <p className="text-xs font-black uppercase tracking-widest text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-3xl font-black">{t.result}</h2>
    {!saved.revealed ? <button type="button" onClick={() => change({...saved, revealed:true, questionShown:true})} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">Reveal its comparison base</button> : <>
      <p className="text-2xl font-black">{t.base} → {t.result}</p>
      <p>{t.explanation}</p>
      <h3 className="text-xl font-bold">{props.question.prompt}</h3>
      <div className="grid gap-3">{props.question.options.map(option => <button key={option.id} type="button" disabled={correct} onClick={() => chooseOption(option.id)} className="min-h-12 rounded-xl border border-cyan-300 p-3">{option.text}</button>)}</div>
      {saved.selectedOptionId !== null ? <p role="status">{correct ? "Correct." : "Try again. Learn the whole irregular form."}</p> : null}
      {correct ? <button type="button" onClick={props.onContinue} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">Continue</button> : null}
    </>}
  </section>;
}
