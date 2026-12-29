"use client";
import { AnswerFeedback } from "@/components/adle/activities/shared/answer-feedback";
import { LessonFooterAction } from "@/components/adle/first-impression/lesson-footer";
/* eslint-disable react-hooks/refs -- the SVG overlay intentionally reads measured button geometry. */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "@/components/adle/activities/shared/motion";
import { playInteractionSound } from "@/components/adle/activities/shared/sound";
import type { MeaningConnectionTarget } from "@/lib/adle/meaning-connection-contract";

export type { MeaningConnectionTarget } from "@/lib/adle/meaning-connection-contract";
type Point = { x: number; y: number };
function seededOrder<T>(values: readonly T[], seed: string): T[] {
  let state = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 1);
  const ordered = [...values];
  for (let index = ordered.length - 1; index > 0; index -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const swapIndex = Math.floor((state / 2 ** 32) * (index + 1));
    [ordered[index], ordered[swapIndex]] = [ordered[swapIndex], ordered[index]];
  }
  return ordered;
}

type ConnectionCard = { id: string; leftText: string; rightText: string; componentMeanings?: readonly string[]; componentToWholeRelationship?: string };
type ConnectionProps = { appearance?: "discus"; title?: string; eyebrow?: string; instruction?: string; wrongFeedback?: string; continueLabel?: string; targets: readonly ConnectionCard[]; leftHeading?: string; rightHeading?: string; shuffleSeed?: string; muted?: boolean; feedbackIcons?: boolean; initialConnected?: readonly string[]; initialMisses?: Readonly<Record<string, number>>; onProgress?: (progress: { connected: string[]; misses: Record<string, number> }) => void; onComplete: (progress: { connected: string[]; misses: Record<string, number> }) => void };
type SharedConnectionProps = Omit<ConnectionProps, 'targets'>;
export interface CanonicalWordPair { pairId:string; singular:{wordId:string;senseId:string;word:string;label?:string}; plural:{wordId:string;senseId:string;word:string;label?:string} }

/** Word pairs are display bindings with two explicit identities, never definitions. */
export function WordPairConnectionActivity(props: SharedConnectionProps & {pairs:readonly CanonicalWordPair[]}) {
 const targets=useMemo(()=>props.pairs.map(p=>({id:p.pairId,leftText:p.singular.label??p.singular.word,rightText:p.plural.label??p.plural.word,componentToWholeRelationship:`The plural of ${p.singular.word} is ${p.plural.word}.`})),[props.pairs]);
 return <ConnectionBoard {...props} targets={targets} leftHeading="Singular" rightHeading="Plural" />;
}
export function MeaningConnectionActivity(props: SharedConnectionProps & {targets:readonly MeaningConnectionTarget[]}) {
 const targets=useMemo(()=>props.targets.map(t=>({id:t.canonicalWordId,leftText:t.word,rightText:t.definition,componentMeanings:t.componentMeanings,componentToWholeRelationship:t.componentToWholeRelationship})),[props.targets]);
 return <ConnectionBoard {...props} targets={targets}/>;
}
function ConnectionBoard(props: ConnectionProps) {
  const [answerResult, setAnswerResult] = useState<boolean | null>(null);
  const [answerAttempt, setAnswerAttempt] = useState(0);
  const markerId = useId().replaceAll(":", "");
  const reducedMotion = useReducedMotion();
  const discus = props.appearance === "discus";
  const [wrongTarget, setWrongTarget] = useState<string | null>(null);
  const [flight, setFlight] = useState<{ start: Point; end: Point; correct: boolean; id: number } | null>(null);
  const words = useMemo(() => seededOrder(props.targets, (props.shuffleSeed ?? "meaning-match") + "-words"), [props.targets, props.shuffleSeed]); const definitions = useMemo(() => seededOrder(props.targets, (props.shuffleSeed ?? "meaning-match") + "-definitions"), [props.targets, props.shuffleSeed]);
  const board = useRef<HTMLDivElement>(null); const wordButtons = useRef<Record<string, HTMLButtonElement | null>>({}); const definitionButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const [selected, setSelected] = useState<string | null>(null); const [cursor, setCursor] = useState<Point | null>(null); const [lines, setLines] = useState<Record<string, Point>>({}); const [connected, setConnected] = useState<string[]>(() => [...(props.initialConnected ?? [])]); const [misses, setMisses] = useState<Record<string, number>>(() => ({ ...(props.initialMisses ?? {}) })); const [feedback, setFeedback] = useState(""); const complete = connected.length === props.targets.length;
  const onProgress = useRef(props.onProgress);
  useEffect(() => { onProgress.current = props.onProgress; }, [props.onProgress]);
  useEffect(() => { onProgress.current?.({ connected, misses }); }, [connected, misses]);
  function startPoint(id: string): Point | null { const container = board.current?.getBoundingClientRect(), button = wordButtons.current[id]?.getBoundingClientRect(); return container && button ? { x: button.right - container.left, y: button.top + button.height / 2 - container.top } : null; }
  function pointer(event: React.PointerEvent<HTMLDivElement>) { const rect = board.current?.getBoundingClientRect(); if (selected && rect) setCursor({ x: event.clientX - rect.left, y: event.clientY - rect.top }); }
  function chooseDefinition(target: ConnectionCard) {
    if (!selected || complete) return;
    setAnswerResult(selected === target.id); setAnswerAttempt(value => value + 1);
    const selectedId = selected;
    const from = startPoint(selectedId);
    const boardRect = board.current?.getBoundingClientRect();
    const targetRect = definitionButtons.current[target.id]?.getBoundingClientRect();
    if (discus && from && boardRect && targetRect) setFlight(previous => ({ start: from, end: { x: targetRect.left - boardRect.left + 18, y: targetRect.top + targetRect.height / 2 - boardRect.top }, correct: selectedId === target.id, id: (previous?.id ?? 0) + 1 }));
    setWrongTarget(selectedId === target.id ? null : target.id);
    if (selectedId === target.id) {
      const rect = board.current?.getBoundingClientRect(), button = definitionButtons.current[target.id]?.getBoundingClientRect(); if (rect && button) setLines((current) => ({ ...current, [target.id]: { x: button.left - rect.left + (discus ? 18 : 0), y: button.top + button.height / 2 - rect.top } }));
      const nextConnected = connected.includes(target.id) ? connected : [...connected, target.id]; setConnected(nextConnected); setFeedback(target.componentToWholeRelationship || `${target.leftText} matches that meaning.`); playInteractionSound("snap", props.muted);
      const next = words.find((word) => !nextConnected.includes(word.id)); if (next) window.requestAnimationFrame(() => wordButtons.current[next.id]?.focus());
    } else { setMisses((value) => ({ ...value, [selectedId]: (value[selectedId] ?? 0) + 1 })); setFeedback(props.wrongFeedback ?? (discus ? "× Not quite. That meaning does not match this word. Try again." : "Read the meaning again. Which word parts give you a clue?")); playInteractionSound("resist", props.muted); window.requestAnimationFrame(() => wordButtons.current[selectedId]?.focus()); }
    setSelected(null); setCursor(null);
  }
  return <section className="grid gap-5 text-cyan-50" aria-labelledby="meaning-connection-title" data-testid="meaning-connection"><div className="text-center"><p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">{props.eyebrow ?? (props.appearance === "discus" ? "Discus Throw" : "Meaning workshop")}</p><h2 id="meaning-connection-title" className="mt-2 text-3xl font-black text-white">{props.title ?? "Connect each word to its meaning"}</h2><p className="mt-2 font-semibold text-cyan-100">{props.instruction ?? (discus ? "Choose a word, then throw its discus to the matching meaning." : "Choose a word, then choose its definition. The connection works with touch, pointer, or keyboard.")}</p></div><AnswerFeedback enabled={props.feedbackIcons} correct={answerResult} attemptKey={answerAttempt} sound={false} /><div ref={board} onPointerMove={pointer} className="meaning-match-board relative grid min-h-[300px] gap-8 rounded-3xl border border-cyan-300/30 bg-slate-950/45 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-16"><svg className={`pointer-events-none absolute inset-0 h-full w-full ${discus ? "discus-flight-overlay" : ""}`} aria-hidden="true"><defs><marker id={markerId} markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">{discus ? <circle cx="4" cy="3" r="3" fill="#eac263" /> : <path d="M0,0 L0,6 L9,3 z" fill="var(--adie-cyan)" />}</marker></defs>{connected.map((id) => { const start = startPoint(id), rect = board.current?.getBoundingClientRect(), button = definitionButtons.current[id]?.getBoundingClientRect(); const end = rect && button ? { x: button.left - rect.left + (discus ? 18 : 0), y: button.top + button.height / 2 - rect.top } : lines[id]; return start && end ? <line key={id} x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="var(--adie-cyan)" strokeWidth="4" markerEnd={discus ? undefined : `url(#${markerId})`} /> : null; })}{selected && cursor && startPoint(selected) ? <line x1={startPoint(selected)!.x} y1={startPoint(selected)!.y} x2={cursor.x} y2={cursor.y} stroke="var(--adie-gold)" strokeWidth="4" strokeDasharray="7 7" markerEnd={discus ? undefined : `url(#${markerId})`} /> : null}{discus && selected && cursor ? <circle className="greek-flying-discus" cx={cursor.x} cy={cursor.y} r="15" fill="#eac263" stroke="#8b5b1e" strokeWidth="4" /> : null}{discus && flight ? <circle key={flight.id} data-discus-flight data-correct={flight.correct} className="greek-flying-discus" cx={reducedMotion ? flight.end.x : 0} cy={reducedMotion ? flight.end.y : 0} r="15" fill={flight.correct ? "#eac263" : "#ff9aa6"} stroke={flight.correct ? "#8b5b1e" : "#a71e42"} strokeWidth="4">{!reducedMotion ? <animateMotion dur=".5s" path={`M${flight.start.x} ${flight.start.y} L${flight.end.x} ${flight.end.y}`} fill="freeze" /> : null}</circle> : null}</svg><div className="relative z-10 grid content-start gap-3"><h3 className="text-sm font-black uppercase tracking-wider text-cyan-200">{props.leftHeading ?? "Words"}</h3>{words.map((target) => <button key={target.id} ref={(node) => { wordButtons.current[target.id] = node; }} type="button" disabled={connected.includes(target.id)} aria-pressed={selected === target.id} onClick={() => { setAnswerResult(null); setSelected(target.id); setWrongTarget(null); setFlight(null); setFeedback(discus ? "Throw the discus to its meaning." : "Now choose its meaning."); }} className={`meaning-word-option min-h-14 rounded-2xl border px-4 text-left text-lg font-black focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/70 ${selected === target.id ? "border-amber-300 bg-amber-100 text-slate-950" : "border-cyan-200/45 bg-white/10 text-white"}`}><span>{props.appearance === "discus" ? <span className="greek-discus" aria-hidden="true">◉</span> : null}{target.leftText}{connected.includes(target.id) ? " ✓" : ""}</span>{target.componentMeanings?.length ? <span className="mt-1 block text-xs font-semibold opacity-80">Parts: {target.componentMeanings.join(" + ")}</span> : null}</button>)}</div><div className="relative z-10 grid content-start gap-3"><h3 className="text-sm font-black uppercase tracking-wider text-cyan-200">{props.rightHeading ?? "Meanings"}</h3>{definitions.map((target) => <button key={target.id} ref={(node) => { definitionButtons.current[target.id] = node; }} type="button" disabled={!selected || complete || connected.includes(target.id)} aria-invalid={wrongTarget === target.id || undefined} onClick={() => chooseDefinition(target)} className="meaning-definition-option min-h-14 rounded-2xl border border-cyan-200/45 bg-white/10 px-4 text-left text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/70 disabled:opacity-70">{target.rightText}{connected.includes(target.id) ? " ✓" : ""}</button>)}</div></div>{complete ? <LessonFooterAction><button type="button" onClick={() => props.onComplete({ connected, misses })} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-200/70">{props.continueLabel ?? "Remember the words"}</button></LessonFooterAction> : null}<p aria-live="polite" data-adie-inline={discus ? "off" : undefined} data-meaning-error={wrongTarget ? "true" : undefined} className="meaning-feedback min-h-6 text-center text-sm font-semibold text-cyan-100">{feedback}</p></section>;
}
