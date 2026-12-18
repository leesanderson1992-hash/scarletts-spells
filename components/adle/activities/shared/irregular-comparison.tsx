"use client";

import { useState } from "react";
import type { SentenceSuffixBuilderProps } from "./sentence-suffix-builder";
import type { TransformTargetProps } from "./split-handle";
import { CanonicalWordFacts } from "./canonical-word-facts";

/** Whole-word choices: the saved identity is the Dictionary word, never a fictitious suffix. */
export function IrregularSentenceChoice(props: SentenceSuffixBuilderProps) {
  const [saved, setSaved] = useState(props.initialProgress ?? {rail:{placedIds:[null], completed:false}, placed:false});
  const [message, setMessage] = useState("");
  const selected = props.forms.find(w => w.canonicalWordId === saved.rail.placedIds[0]);
  function choose(id: string) {
    const word = props.forms.find(w => w.canonicalWordId === id)!;
    const correct = word.degree === props.sentence.degree;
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
export function IrregularComparisonMatch(props: TransformTargetProps) {
  const [saved, setSaved] = useState(props.initialProgress ?? {revealed:false, questionShown:false, selectedOptionId:null});
  const t = props.transformation;
  function change(next: typeof saved) {setSaved(next); props.onProgress?.(next);}
  const correct = saved.selectedOptionId === props.question.correctOptionId;
  return <section className="grid gap-5 text-center text-cyan-50">
    <p className="text-xs font-black uppercase tracking-widest text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-3xl font-black">{t.result}</h2>
    {!saved.revealed ? <button type="button" onClick={() => change({...saved, revealed:true, questionShown:true})} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">Reveal its comparison base</button> : <>
      <p className="text-2xl font-black">{t.base} → {t.result}</p>
      <p>{t.explanation}</p>
      <h3 className="text-xl font-bold">{props.question.prompt}</h3>
      <div className="grid gap-3">{props.question.options.map(option => <button key={option.id} type="button" disabled={correct} onClick={() => change({...saved, selectedOptionId:option.id})} className="min-h-12 rounded-xl border border-cyan-300 p-3">{option.text}</button>)}</div>
      {saved.selectedOptionId !== null ? <p role="status">{correct ? "Correct." : "Try again. Learn the whole irregular form."}</p> : null}
      {correct ? <button type="button" onClick={props.onContinue} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">Continue</button> : null}
    </>}
  </section>;
}
