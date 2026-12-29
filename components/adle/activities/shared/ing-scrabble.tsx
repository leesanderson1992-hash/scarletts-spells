"use client";
import {wordEnding} from "@/lib/adle/ing/contracts";

import { useRef, useState, type PointerEvent } from "react";
import { speakAuthoredNarration } from "./narration";
import { AnswerFeedback } from "./answer-feedback";
import { playInteractionSound } from "./sound";
import { useReducedMotion } from "./motion";
import { CanonicalWordFacts } from "./canonical-word-facts";
import { ingScrabbleReadyToCheck, ingScrabbleSpelling, modelIngScrabbleBoard, initialIngScrabbleBoard, moveIngTile, validIngScrabbleBoard, type IngScrabbleBoard } from "@/lib/adle/ing/scrabble";

export interface IngScrabbleProps {
  wordKind?: "irregular_past"|"plural_ies"|"plural_ves"|"irregular_plural";wholeFormAssembly?:boolean;
  word: { acceptedSpellings?:readonly string[];canonicalWordId: string; base: string; word: string; microSkillKey?: string; baseFacts?: import("@/lib/adle/inflection/contracts").DegreeWord["facts"] };
  stepLabel: string;
  muted?: boolean;
  feedbackIcons?: boolean;
  initialBoard?: IngScrabbleBoard;
  initialComplete?: boolean;
  initialMistakes?: readonly string[];
  onIncorrect?: (attempt:string,model?:IngScrabbleBoard)=>void;
  continueDisabled?: boolean;
  onProgress?: (board: IngScrabbleBoard) => void;
  onComplete: (board: IngScrabbleBoard) => void;
  onContinue: () => void;
}

/** WORD_ASSEMBLY.ing_scrabble@1: one movable tile set for the base and target. */
export function IngScrabble(props: IngScrabbleProps) {
  const irregularPlural=props.wordKind==="irregular_plural";
  const ves=props.wordKind==="plural_ves";
  const plural=props.wordKind==="plural_ies"||ves||irregularPlural;
  const past=props.wordKind==="irregular_past";
  const boardWord=past&&props.wholeFormAssembly?{...props.word,base:""}:props.word;
  const ending = irregularPlural?"":ves?"ves":plural?"ies":past?"":wordEnding(props.word.microSkillKey??"");
  const [board, setBoard] = useState(() => props.initialBoard && validIngScrabbleBoard(props.initialBoard, boardWord,past) ? props.initialBoard : initialIngScrabbleBoard(boardWord,past));
  const [selected, setSelected] = useState<string | null>(null);
  const [complete, setComplete] = useState(props.initialComplete === true);
  const [mistakes,setMistakes]=useState<string[]>([...(props.initialMistakes??[])]);
  const modelled=plural&&mistakes.length>=2;
  const [feedback, setFeedback] = useState("");
  const [answerResult, setAnswerResult] = useState<boolean | null>(props.initialComplete && !(plural&&(props.initialMistakes?.length??0)>=2) ? true : null);
  const [answerAttempt, setAnswerAttempt] = useState(0);
  const gesture = useRef<{ tileId: string; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const reducedMotion = useReducedMotion();
  const tiles = new Map(board.tiles.map(tile => [tile.id, tile]));

  function move(tileId: string, destination: { kind: "slot"; index: number } | { kind: "bank" }) {
    if (complete) return;
    const next = moveIngTile(board, tileId, destination);
    if (next === board) return;
    setBoard(next); props.onProgress?.(next); setSelected(null); setFeedback(""); setAnswerResult(null);
    playInteractionSound("snap", props.muted);
  }
  function start(event: PointerEvent<HTMLButtonElement>, tileId: string) {
    if (complete) return;
    gesture.current = { tileId, x: event.clientX, y: event.clientY };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Some synthetic pointer events have no active capture. */ }
    playInteractionSound("lift", props.muted);
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current;
    gesture.current = null;
    if (!active || Math.hypot(event.clientX - active.x, event.clientY - active.y) < 8) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-ing-slot], [data-ing-bank]");
    if (!target) return;
    suppressClick.current = true;
    if (target.dataset.ingSlot !== undefined) move(active.tileId, { kind: "slot", index: Number(target.dataset.ingSlot) });
    else move(active.tileId, { kind: "bank" });
    window.setTimeout(() => { suppressClick.current = false; }, 0);
  }
  function choose(tileId: string) {
    if (suppressClick.current || complete) return;
    setSelected(current => current === tileId ? null : tileId);
    playInteractionSound("select", props.muted);
  }
  function slotClick(index: number) {
    if (suppressClick.current || complete) return;
    if (selected) move(selected, { kind: "slot", index });
    else if (board.slots[index]) choose(board.slots[index]);
  }
  function check() {
    if(complete)return;
    if(ves&&props.word.acceptedSpellings?.includes(ingScrabbleSpelling(board))){setAnswerResult(null);setFeedback(`That is also a correct plural. For this round, practise the -ves form: ${props.word.word}.`);return;}
    if(!ingScrabbleReadyToCheck(board,irregularPlural))return;
    setAnswerAttempt(value => value + 1);
    setAnswerResult(ingScrabbleSpelling(board) === props.word.word);
    if (ingScrabbleSpelling(board) === props.word.word) {
      setComplete(true); setFeedback(`Yes — ${props.word.base} becomes ${props.word.word}.`); props.onComplete(board); playInteractionSound("complete", props.muted);
    } else if(plural){
      const next=[...mistakes,ingScrabbleSpelling(board)].slice(0,2);setMistakes(next);
      const model=next.length===2?modelIngScrabbleBoard(boardWord):undefined;
      if(model){setBoard(model);setComplete(true);setSelected(null);}
      props.onIncorrect?.(ingScrabbleSpelling(board),model);
      setFeedback("Remember the rule we are learning.");playInteractionSound("resist",props.muted);
      if(!props.muted)speakAuthoredNarration(irregularPlural?"Some plurals change; some stay the same. Say the singular, then spell its plural.":ves?(next.length===1?"Remember the rule we are learning. If F turns to V, it is what you need? If F stays the same, just add S to the game!":"Remember. If F turns to V, it is V E S you need! If F stays the same, just add S to the game! Say this rule out loud, then continue."):next.length===1?"Remember the rule we are learning. Vowel nearby? Protect the Y! Consonant instead? It’s what ahead?":"Remember. Vowel nearby? Protect the Y! Consonant instead? It’s I E S ahead! Say this rule out loud, then move on.","guide");
    } else { setFeedback(past?"That is not the past partner yet. Move the tiles and try again.":`That is not the -${ending} spelling yet. Move the tiles and try again.`); playInteractionSound("resist", props.muted); }
  }
  const tileClass = `scrabble-tile relative inline-grid min-h-14 min-w-12 place-items-center rounded-lg border-2 border-amber-900/50 bg-gradient-to-br from-amber-100 via-amber-200 to-amber-400 px-2 text-2xl font-black text-amber-950 shadow-[0_7px_0_#92400e,0_11px_12px_rgba(0,0,0,.3)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${reducedMotion ? "" : "transition-transform hover:-translate-y-1"}`;
  return <section className="grid gap-5 text-center" data-ing-scrabble-state={complete ? "complete" : "building"}>
    <AnswerFeedback enabled={props.feedbackIcons} correct={answerResult} attemptKey={answerAttempt} sound={false} />
    <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-2xl font-black text-white">{plural?"Build the plural":past?"Build the complete past partner":props.word.baseFacts?`Build the -${ending} word`:"Build the action happening now"}</h2>
    {modelled?<section className="plural-build-remember" aria-label="Remember the plural rule"><h3>Remember</h3><p>{irregularPlural?<>Some plurals change; some stay the same.<br/>Say the singular, then spell its plural.</>:ves?<>If F turns to V, it’s <strong>VES</strong> you need!<br/>If F stays the same, just add S to the game!</>:<>Vowel nearby? Protect the Y!<br/>Consonant instead? It’s <strong>IES</strong> ahead!</>}</p><strong className="plural-build-model">{props.word.base} → {props.word.word}</strong><p>Say this rule out loud, then move on.</p></section>:null}
    {props.word.baseFacts?<CanonicalWordFacts word={props.word.base} facts={props.word.baseFacts}/>:null}
    {!modelled?<><p className="text-cyan-100">{irregularPlural?"Keep the singular in view. Move, remove or replace letters to form its plural. Some words stay unchanged.":ves?"Keep the complete singular in view. Replace its final F or FE with V, E and S.":plural?"Keep the complete singular in view. Remove Y and add I, E and S to build the plural.":past?"Move, remove and replace the tiles to build the complete past form. Some past forms keep exactly the same spelling.":`Move, remove, and replace the base-word tiles. Add letters from the box to make the -${ending} word.`}</p>
    <div className="scrabble-slots flex flex-wrap justify-center gap-2 rounded-3xl border border-cyan-300/30 bg-slate-950/40 p-5" aria-label="Word building slots">
      {board.slots.map((id, index) => <button key={index} type="button" data-ing-slot={index} data-ing-tile-id={id ?? undefined} disabled={complete} aria-label={`Slot ${index + 1}${id ? `: ${tiles.get(id)?.letter}` : ": empty"}`} aria-pressed={!!id && selected === id}
        onPointerDown={event => { if (id) start(event, id); }} onPointerUp={release} onClick={() => slotClick(index)}
        className={`${tileClass} ${id ? "" : "scrabble-empty-slot border-dashed border-cyan-300 bg-none bg-slate-800 text-cyan-100 shadow-none"} ${id && selected === id ? "ring-4 ring-cyan-300" : ""}`}>{id ? tiles.get(id)?.letter : "·"}</button>)}
    </div>
    <div data-ing-bank="true" className="scrabble-bank grid gap-3 rounded-3xl border border-amber-300/40 bg-slate-950/45 p-5">
      <div className="flex flex-wrap items-center justify-center gap-3"><h3 className="font-black text-amber-100">Letter box</h3><button type="button" disabled={!selected || complete} onClick={() => selected && move(selected, { kind: "bank" })} className="rounded-full border border-cyan-200 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Move selected tile here</button></div>
      <div className="flex min-h-20 flex-wrap justify-center gap-3" aria-label="Available letters">{board.bank.map(id => <button key={id} type="button" data-ing-bank="true" data-ing-tile-id={id} aria-label={`Letter ${tiles.get(id)?.letter}`} aria-pressed={selected === id} disabled={complete} onPointerDown={event => start(event, id)} onPointerUp={release} onClick={() => choose(id)} className={`${tileClass} ${selected === id ? "ring-4 ring-cyan-300" : ""}`}>{tiles.get(id)?.letter}</button>)}</div>
    </div>
    </>:null}
    <p role="status" aria-live="polite" className="min-h-6 font-semibold text-cyan-100">{(modelled?"Say the rule out loud, then continue.":feedback) || (selected ? `Letter ${tiles.get(selected)?.letter} selected. Choose a slot or return it to the box.` : "Select a tile, then choose where it goes. You can also drag it.")}</p>
    {complete ? <button type="button" autoFocus disabled={props.continueDisabled} onClick={props.onContinue} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950 disabled:opacity-40">{modelled?"I’ve said the rule — Continue":"Continue"}</button> : <button type="button" disabled={!ingScrabbleReadyToCheck(board,irregularPlural)&&!(ves&&props.word.acceptedSpellings?.includes(ingScrabbleSpelling(board)))} onClick={check} className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950 disabled:opacity-40">Check word</button>}
  </section>;
}
