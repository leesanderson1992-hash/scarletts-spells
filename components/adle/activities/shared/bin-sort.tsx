"use client";
import { LessonFooterAction } from "@/components/adle/first-impression/lesson-footer";

import { LessonGuideFeedback } from "../../morphology/lesson-guide-feedback";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DraggableTile } from "./draggable-tile";
import { useReducedMotion } from "./motion";
import { playInteractionSound, type InteractionSound } from "./sound";

export interface SortItem { id: string; text: string; destination: string; choiceIds?: readonly string[] }
export interface SortBin { id: string; label: string; description?: string; prefixText?: string }
export interface BinSortProgress { placements: Record<string,string>; firstChoices:Record<string,string>; misses:Record<string,number> }
type CompletionCopy = { eyebrow?: string; title?: string; summary?: string; continueLabel?: string };
const SUCCESS_SPARKLES = [
  { glyph: "✦", left: "12%", top: "22%", delay: "0ms" },
  { glyph: "✧", left: "27%", top: "64%", delay: "70ms" },
  { glyph: "✦", left: "72%", top: "18%", delay: "110ms" },
  { glyph: "✧", left: "84%", top: "62%", delay: "40ms" },
  { glyph: "✦", left: "50%", top: "8%", delay: "150ms" },
] as const;

function canonicalPlacements(items: readonly SortItem[]): Record<string, string> {
  return Object.fromEntries(items.map((item) => [item.id, item.destination]));
}

export function BinSortOverview(props: { items: readonly SortItem[]; bins: readonly SortBin[]; placements?: Readonly<Record<string, string>>; copy?: CompletionCopy; showBinDescriptions?: boolean; descriptionLayout?: "below" | "inline"; onContinue?: () => void }) {
  const placements = props.placements ?? canonicalPlacements(props.items);
  const headingId = useId();
  return <section className="grid gap-5 text-center" aria-labelledby={headingId} data-testid="bin-sort-overview">
    <div><p className="text-xs font-black uppercase tracking-[.18em] text-cyan-200">{props.copy?.eyebrow ?? "Overview"}</p><h2 id={headingId} className="mt-1 text-3xl font-black text-white">{props.copy?.title ?? "You sorted every word"}</h2><p className="mt-2 font-semibold text-cyan-100">{props.copy?.summary ?? "Here is where each word belongs."}</p></div>
    <div className="grid gap-3 sm:grid-cols-2" role="list" aria-label="Completed word groups">
      {props.bins.map((bin, index) => { const words = props.items.filter((item) => placements[item.id] === bin.id); const description = props.showBinDescriptions !== false ? bin.description : undefined; return <section key={bin.id} role="listitem" aria-labelledby={`bin-sort-overview-${bin.id}`} className={`rounded-2xl p-4 text-left ${index % 2 ? "bg-amber-100 text-amber-950" : "bg-cyan-100 text-cyan-950"}`}><h3 id={`bin-sort-overview-${bin.id}`} className="text-lg font-black">{bin.label}{description && props.descriptionLayout === "inline" ? <span className="ml-2 text-sm font-semibold opacity-80">— {description}</span> : null}</h3>{description && props.descriptionLayout !== "inline" ? <p className="mt-1 text-sm font-semibold opacity-80">{description}</p> : null}<ul className="mt-3 flex flex-wrap gap-2" aria-label={`Words in ${bin.label}`}>{words.map((item) => <li key={item.id} className="rounded-full bg-white/70 px-3 py-1 font-black">{item.text}</li>)}</ul></section>; })}
    </div>
    {props.onContinue ? <LessonFooterAction><button type="button" autoFocus onClick={props.onContinue} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-200/70">{props.copy?.continueLabel ?? "Continue"}</button></LessonFooterAction> : null}
  </section>;
}

export function BinSort(props: { items: SortItem[]; bins: SortBin[]; title?: string; instruction?: string; showChoiceFeedback?: boolean; successSound?: InteractionSound; feedbackPolicy?: "immediate" | "end_of_round"; muted?: boolean; incorrectMessage?: string; repeatedIncorrectMessage?: string; renderIncorrectFeedback?: (selected: SortBin) => ReactNode; onIncorrect?: (attempt: { item: SortItem; selectedBinId: string }) => void; initialProgress?:BinSortProgress; onProgress?:(state:BinSortProgress)=>void; initialComplete?: boolean; showOverview?: boolean; showBinDescriptions?: boolean; overviewDescriptionLayout?: "below" | "inline"; completionCopy?: CompletionCopy; onComplete?: (placements: Record<string, string>) => void; onContinue?: (placements: Record<string, string>) => void }) {
  const initiallyComplete = props.initialComplete === true || Boolean(props.initialProgress && props.items.every(i=>props.initialProgress?.placements[i.id]===i.destination));
  const [index, setIndex] = useState(()=>initiallyComplete ? props.items.length : Math.max(0,props.items.findIndex(i=>!props.initialProgress?.placements[i.id])));
  const [placements, setPlacements] = useState<Record<string, string>>(()=>initiallyComplete ? canonicalPlacements(props.items) : {...props.initialProgress?.placements});
  const [firstChoices,setFirstChoices]=useState<Record<string,string>>(()=>({...props.initialProgress?.firstChoices}));
  const [itemMisses,setItemMisses]=useState<Record<string,number>>(()=>({...props.initialProgress?.misses}));
  const progressCallback=useRef(props.onProgress);
  useEffect(()=>{progressCallback.current=props.onProgress;},[props.onProgress]);
  useEffect(()=>{progressCallback.current?.({placements,firstChoices,misses:itemMisses});},[placements,firstChoices,itemMisses]);
  const [message, setMessage] = useState<ReactNode>("");
  const [misses, setMisses] = useState(0);
  const [wrongBinId, setWrongBinId] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [complete, setComplete] = useState(initiallyComplete);
  const reducedMotion = useReducedMotion();
  const item = props.items[index];
  const visibleBins = item?.choiceIds ? props.bins.filter(bin => item.choiceIds?.includes(bin.id)) : props.bins;
  const binElements = useRef<Record<string, HTMLButtonElement | null>>({});
  const celebration = useRef<{ itemId: string; final: boolean; placements: Record<string, string> } | null>(null);
  const onComplete = useRef(props.onComplete);
  useEffect(() => { onComplete.current = props.onComplete; }, [props.onComplete]);
  useEffect(() => {
    if (!celebrating || !celebration.current) return;
    const result = celebration.current;
    const timer = window.setTimeout(() => {
      if (celebration.current?.itemId !== result.itemId) return;
      celebration.current = null;
      setCelebrating(false);
      if (result.final) { setComplete(true); onComplete.current?.(result.placements); }
      else { const nextIndex = props.items.findIndex(item => item.id === result.itemId) + 1; setIndex(nextIndex); setMessage(""); window.requestAnimationFrame(() => { const nextItem = props.items[nextIndex]; const firstBin = props.bins.find(bin => !nextItem?.choiceIds || nextItem.choiceIds.includes(bin.id)); if (firstBin) binElements.current[firstBin.id]?.focus(); }); }
    }, reducedMotion ? 220 : 520);
    return () => window.clearTimeout(timer);
  }, [celebrating, props.bins, props.items, reducedMotion]);

  function place(binId: string) {
    if (!item || celebrating || complete) return;
    setFirstChoices(values=>Object.hasOwn(values,item.id)?values:{...values,[item.id]:binId});
    playInteractionSound("select", props.muted);
    if (binId !== item.destination) {
      setItemMisses(values=>({...values,[item.id]:(values[item.id]??0)+1}));
      setWrongBinId(binId);
      props.onIncorrect?.({ item, selectedBinId: binId });
      const nextMisses = misses + 1; setMisses(nextMisses); playInteractionSound("resist", props.muted);
      const selected = props.bins.find((candidate) => candidate.id === binId);
      setMessage(selected && props.renderIncorrectFeedback ? props.renderIncorrectFeedback(selected) : nextMisses > 1 ? props.repeatedIncorrectMessage ?? props.incorrectMessage ?? "That choice shows a different job. Try again." : props.incorrectMessage ?? "That choice shows a different job. Look at the word's meaning and try again.");
      return;
    }
    const next = { ...placements, [item.id]: binId }; const final = index + 1 === props.items.length;
    setWrongBinId(null);
    setPlacements(next); setMisses(0); setMessage(props.feedbackPolicy === "end_of_round" ? "Correct" : `${item.text} belongs with ${props.bins.find((candidate) => candidate.id === binId)?.label}.`); playInteractionSound(props.successSound ?? (final ? "complete" : "snap"), props.muted);
    celebration.current = { itemId: item.id, final, placements: next }; setCelebrating(true);
  }

  if (complete && props.showOverview !== false) return <BinSortOverview items={props.items} bins={props.bins} placements={placements} copy={props.completionCopy} showBinDescriptions={props.overviewDescriptionLayout ? true : props.showBinDescriptions} descriptionLayout={props.overviewDescriptionLayout} onContinue={props.onContinue ? () => props.onContinue?.(placements) : undefined} />;
  if (!item) return <p className="text-center font-semibold text-cyan-50">All words placed.</p>;
  return <div className="grid gap-5" aria-busy={celebrating} data-testid="bin-sort-active">
    {props.title ? <header className="meaning-sort-introduction"><h2>{props.title}</h2><p>{props.instruction}</p></header> : <p className="mx-auto max-w-xl text-center text-base font-semibold text-cyan-50">{props.instruction ?? "Read the word. Think about what the prefix means. Then choose the meaning label that fits."}</p>}
    <p className="text-center text-xs font-black uppercase tracking-[.18em] text-cyan-200">Word {index + 1} of {props.items.length}</p>
    <div className="relative z-10 flex min-h-24 items-center justify-center overflow-visible rounded-3xl"><DraggableTile id={item.id} text={item.text} role="base" onDrop={(_, point) => { const destination = visibleBins.find((bin) => { const rect = binElements.current[bin.id]?.getBoundingClientRect(); return rect && point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom; }); if (destination) place(destination.id); }} />{celebrating ? <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" aria-live="polite" data-testid="bin-sort-success" data-reduced-motion={reducedMotion ? "true" : "false"}><span className="sr-only">Correct</span>{!reducedMotion ? <span aria-hidden="true" className="absolute inset-0">{SUCCESS_SPARKLES.map((sparkle, sparkleIndex) => <span key={sparkleIndex} className="absolute text-3xl text-amber-200 motion-safe:animate-[binSortSparkle_520ms_ease-out_both]" style={{ left: sparkle.left, top: sparkle.top, animationDelay: sparkle.delay }}>{sparkle.glyph}</span>)}</span> : null}<span aria-hidden="true" className={`relative text-7xl font-black leading-none text-emerald-300 drop-shadow-[0_0_14px_rgba(110,231,183,.85)] ${reducedMotion ? "" : "motion-safe:animate-[binSortTickZoom_420ms_cubic-bezier(.2,.9,.25,1.25)_both]"}`}>✓</span></div> : null}</div>
    <div role="group" aria-label={`Choose the meaning pattern for ${item.text}`} className={`grid ${visibleBins.length===3?"grid-cols-3":"grid-cols-2"} gap-2 sm:gap-3`}>{visibleBins.map((bin) => <button ref={(element) => { binElements.current[bin.id] = element; }} type="button" key={bin.id} disabled={celebrating} aria-invalid={props.showChoiceFeedback && wrongBinId === bin.id || undefined} data-meaning-choice-feedback={props.showChoiceFeedback && wrongBinId === bin.id ? "incorrect" : undefined} onClick={() => place(bin.id)} className="min-h-20 rounded-3xl border border-cyan-300/40 bg-cyan-300/10 p-3 text-left text-white hover:bg-cyan-300/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/40 disabled:cursor-default disabled:opacity-70 sm:min-h-24 sm:p-4"><span className="block text-base font-black sm:text-lg">{props.showChoiceFeedback && wrongBinId === bin.id ? <span className="meaning-choice-cross"><span aria-hidden="true">✕</span><span className="sr-only">Incorrect choice. </span></span> : null}{bin.label}</span>{props.showBinDescriptions !== false && bin.description ? <span className="mt-1 block text-xs font-semibold text-cyan-100 sm:text-sm">{bin.description}</span> : null}</button>)}</div>
    <LessonGuideFeedback className="min-h-6 text-center text-sm font-semibold text-cyan-100">{message}</LessonGuideFeedback>
  </div>;
}
