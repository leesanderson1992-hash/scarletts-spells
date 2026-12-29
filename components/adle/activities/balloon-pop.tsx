"use client";

import Image from "next/image";
import { ED_ROUND_SOUNDS, soundBalloonScore, soundBalloonWave, createSoundRoundExpiryLatch } from "@/lib/adle/ed-sounds/balloons";
import { RestorableUntimedArchery } from "./restorable-untimed-archery";
import type { UntimedRoundProgress } from "@/lib/adle/morphology/greek-activity-progress";
import { ArcheryArena } from "./shared/archery-arena";
import { ActivityResultPopup } from "./shared/activity-result-popup";
import { playInteractionSound } from "./shared/sound";
import { useCallback, useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { useReducedMotion } from "@/components/adle/activities/shared/motion";
import { shuffledIndices } from "@/lib/adle/homophone/random-order";

export interface BalloonWord {
  word: string;
  feedbackReason: string;
}

export interface BalloonPrompt {
  choiceFeedback?:Readonly<Record<string,string>>;
  /** Required only when opting into snapshot-bound untimed progress. */
  id?: string;
  choiceIds?: readonly string[];
  sentence: string;
  answer: string;
  choices?: readonly string[];
}

export interface BalloonPopProps {
  /** Successful-answer pause for resumable untimed Archery; default 1800ms. */
  correctFeedbackMs?: number;
  /** Incorrect-answer pause for resumable untimed Archery; default 3500ms. */
  incorrectFeedbackMs?: number;
  /** Optional results content for the completed resumable untimed round. */
  completionSummary?: ReactNode;
  appearance?: "balloons" | "archery";
  /** Optional guided round; default timed Balloon Pop remains unchanged. */
  untimed?: boolean;
  muted?: boolean;
  words: readonly BalloonWord[];
  prompts: readonly BalloonPrompt[];
  initialBest: number;
  /** Optional only for untimed Archery; legacy/timed calls retain their defaults.
   * initialProgress is read on mount; change contentId to start a different run. */
  roundProgress?: {
    contentId: string;
    initialProgress?: UntimedRoundProgress;
    onProgress?: (progress: UntimedRoundProgress) => void;
    onCheckpoint?: (progress: UntimedRoundProgress) => void | Promise<void>;
  };
  onMistake?: (mistake: { answer: string; selected: string | null; sentence: string }) => void;
  onFinish: (score: number) => number | Promise<number>;
  onContinue: () => void;
}

type Feedback = { answer: string; selected: string | null; until: number; correct?: boolean };
type State = {
  phase: "ready" | "active" | "feedback" | "done";
  roundEnd: number;
  promptStart: number;
  promptNumber: number;
  promptOrder: number[];
  score: number;
  feedback: Feedback | null;
};

const ROUND_MS = 45_000;
const FLIGHT_MS = 10_000;
const FEEDBACK_MS = 5_000;
const START: State = { phase: "ready", roundEnd: 0, promptStart: 0, promptNumber: 0, promptOrder: [], score: 0, feedback: null };

export function BalloonPop(props: BalloonPopProps | SoundSortBalloonProps) {
  if ("soundRounds" in props) return <SoundSortBalloonPop {...props}/>;
  if (props.roundProgress) {
    if (!props.roundProgress.contentId || !props.untimed || props.appearance !== "archery") throw new Error("round_progress_requires_untimed_archery");
    return <RestorableUntimedArchery key={props.roundProgress.contentId} {...props} roundProgress={props.roundProgress} />;
  }
  return <LegacyBalloonPop {...props} />;
}

function LegacyBalloonPop(props: BalloonPopProps) {
  const [state, setState] = useState<State>(START);
  const [now, setNow] = useState(0);
  const [savedBest, setSavedBest] = useState(props.initialBest);
  const best = Math.max(savedBest, props.initialBest);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitted = useRef(false);
  const reportedFeedback = useRef(-1);
  const reducedMotion = useReducedMotion();
  const prompt = props.prompts[state.promptOrder[state.promptNumber % state.promptOrder.length] ?? (state.promptNumber % props.prompts.length)];
  const activeWords = prompt?.choices ? props.words.filter(entry => prompt.choices?.includes(entry.word)) : props.words;

  useEffect(() => {
    if (state.phase !== "feedback" || !state.feedback || state.feedback.correct || reportedFeedback.current === state.promptNumber) return;
    reportedFeedback.current = state.promptNumber;
    const missed = props.prompts[state.promptOrder[state.promptNumber % state.promptOrder.length] ?? (state.promptNumber % props.prompts.length)];
    props.onMistake?.({ answer: state.feedback.answer, selected: state.feedback.selected, sentence: missed.sentence });
  }, [state.phase, state.feedback, state.promptNumber, state.promptOrder, props]);

  useEffect(() => {
    if (state.phase !== "active" && state.phase !== "feedback") return;
    if (props.untimed && state.phase === "active") return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      setState(previous => {
        if (previous.phase === "active") {
          if (!props.untimed && current >= previous.roundEnd) return { ...previous, phase: "done" };
          if (!props.untimed && current - previous.promptStart >= FLIGHT_MS) {
            const missed = props.prompts[previous.promptOrder[previous.promptNumber % previous.promptOrder.length] ?? (previous.promptNumber % props.prompts.length)];
            return { ...previous, phase: "feedback", feedback: { answer: missed.answer, selected: null, until: current + FEEDBACK_MS } };
          }
        }
        if (previous.phase === "feedback" && previous.feedback && current >= previous.feedback.until) {
          return (!props.untimed && current >= previous.roundEnd) || (props.untimed && previous.promptNumber + 1 >= props.prompts.length)
            ? { ...previous, phase: "done", feedback: null }
            : { ...previous, phase: "active", promptStart: current, promptNumber: previous.promptNumber + 1, feedback: null };
        }
        return previous;
      });
    };
    const interval = window.setInterval(tick, 50);
    return () => window.clearInterval(interval);
  }, [state.phase, props.prompts, props.untimed]);

  const saveScore = useCallback(() => {
    setSaving(true);
    setSaveError(false);
    Promise.resolve(props.onFinish(state.score))
      .then(saved => setSavedBest(current => Math.max(current, saved)))
      .catch(() => setSaveError(true))
      .finally(() => setSaving(false));
  }, [props, state.score]);

  useEffect(() => {
    if (state.phase !== "done" || submitted.current) return;
    submitted.current = true;
    saveScore();
  }, [state.phase, saveScore]);

  const choose = useCallback((selected: string) => {
    const current = Date.now();
    if (state.phase === "active" && props.appearance === "archery") playInteractionSound(selected === prompt?.answer ? "snap" : "resist", props.muted);
    setNow(current);
    setState(previous => {
      if (previous.phase !== "active") return previous;
      if (!props.untimed && current >= previous.roundEnd) return { ...previous, phase: "done" };
      const activePrompt = props.prompts[previous.promptOrder[previous.promptNumber % previous.promptOrder.length] ?? (previous.promptNumber % props.prompts.length)];
      if (!props.untimed && current - previous.promptStart >= FLIGHT_MS) {
        return { ...previous, phase: "feedback", feedback: { answer: activePrompt.answer, selected: null, until: current + FEEDBACK_MS } };
      }
      if (props.appearance === "archery") {
        const correct = selected === activePrompt.answer;
        return { ...previous, phase: "feedback", score: previous.score + (correct ? 1 : 0), feedback: { answer: activePrompt.answer, selected, correct, until: current + (correct ? 1800 : 3500) } };
      }
      if (selected === activePrompt.answer) {
        return { ...previous, phase: props.untimed && previous.promptNumber + 1 >= props.prompts.length ? "done" : "active", score: previous.score + 1, promptNumber: previous.promptNumber + 1, promptStart: current };
      }
      return { ...previous, phase: "feedback", feedback: { answer: activePrompt.answer, selected, until: current + FEEDBACK_MS } };
    });
  }, [props.prompts, props.untimed, props.appearance, props.muted, state.phase, prompt?.answer]);

  const archery = props.appearance === "archery";
  const seconds = state.phase === "ready" ? 45 : Math.max(0, Math.ceil((state.roundEnd - now) / 1000));
  const feedback = state.feedback;
  const correct = props.words.find(item => item.word === feedback?.answer);
  const renderWords = state.phase === "active" || state.phase === "feedback";

  return <section className={`balloon-pop-game grid gap-4 text-cyan-50 ${archery ? "greek-archery-game" : ""}`} data-balloon-phase={state.phase} aria-label={archery ? "Apollo’s Archery" : "Balloon Pop"}>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-black">{archery ? "Apollo’s Archery" : "Balloon Pop"}</h2>
      <div className="flex gap-3 text-sm font-bold">{!props.untimed ? <span role="timer">Time: {seconds}s</span> : <span>Take your time</span>}<span>Score: {state.score}</span><span>Best: {best}</span></div>
    </header>
    {state.phase === "ready" ? <div className="balloon-pop-starter grid gap-5 rounded-3xl p-6 text-center sm:p-10"><Image src="/adie/adie-head.png" width={92} height={92} alt="Adie" className="mx-auto h-20 w-20 object-contain" /><p>{archery ? "Aim your bow and shoot the correctly spelt word. Take your time with each target." : "Pop the word that completes each sentence. Each set of balloons takes ten seconds to float away."}</p><button type="button" className="balloon-pop-start-button mx-auto min-h-12 rounded-full px-8 font-black" onClick={() => { const current = Date.now(); submitted.current = false; setSaveError(false); setNow(current); setState({ ...START, phase: "active", roundEnd: current + ROUND_MS, promptStart: current, promptOrder: shuffledIndices(props.prompts.length) }); }}>{props.untimed ? "Start archery" : "Start 45-second round"}</button></div> : null}
    {renderWords ? <>
      <p className="min-h-16 rounded-2xl bg-white px-5 py-4 text-center text-2xl font-black text-slate-950" aria-live="polite" data-adie-inline={archery ? "off" : undefined}>{prompt?.sentence}</p>
      {archery ? <ArcheryArena key={state.promptNumber} choices={activeWords} round={state.promptNumber} active={state.phase === "active"} answer={prompt?.answer ?? ""} onChoose={choose} /> : <>
      <div className="balloon-pop-sky relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-b from-sky-200 via-cyan-100 to-emerald-100" aria-label="Choose a balloon" style={{ "--balloon-count": activeWords.length } as CSSProperties}>
        {activeWords.map((entry, index) => {
          const status = feedback?.answer === entry.word ? "correct" : feedback?.selected === entry.word ? "incorrect" : "neutral";
          return <button key={`${state.promptNumber}-${entry.word}`} type="button" disabled={state.phase !== "active"} onClick={() => choose(entry.word)} aria-label={`Pop ${entry.word}`} data-balloon-status={status} className={`balloon-pop-choice absolute bottom-0 grid place-items-center rounded-full border-4 px-2 text-lg font-black shadow-lg focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-slate-900 ${status === "correct" ? "border-green-900 bg-green-400 text-green-950" : status === "incorrect" ? "border-red-900 bg-red-400 text-red-950" : "border-white bg-pink-400 text-slate-950"} ${reducedMotion ? "" : "balloon-pop-rise"}`}
            style={{ left: `${((index + 0.5) / activeWords.length) * 100}%`, transform: "translateX(-50%)", animationPlayState: state.phase === "feedback" ? "paused" : "running" }}>
            <span>{entry.word}</span><span aria-hidden="true" className="absolute -bottom-8 h-8 w-px bg-slate-700" />
          </button>;
        })}
      </div>
      </>}
      {feedback && archery ? <ActivityResultPopup correct={Boolean(feedback.correct)} message={feedback.correct ? `${feedback.answer} is correctly spelt.` : `Use ${feedback.answer}. ${correct?.feedbackReason ?? "Look carefully at every part."}`} /> : feedback ? <div role="status" aria-live="assertive" className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-amber-950"><Image src="/adie/adie-head.png" width={64} height={64} alt="Adie" className="h-16 w-16 shrink-0 object-contain" /><div className="relative rounded-2xl bg-white p-3 text-sm font-semibold shadow-sm"><span aria-hidden="true" className="absolute left-[-5px] top-6 h-3 w-3 rotate-45 bg-white" />{feedback.selected ? archery ? `${feedback.selected} is not the correct spelling. ` : `${feedback.selected} is not the word for this sentence. ` : (archery ? "The target round ended. " : "That balloon floated away. ")}Remember, we use <strong>{feedback.answer}</strong> {archery ? " — " : "because "}{correct?.feedbackReason}.</div></div> : null}
    </> : null}
    {state.phase === "done" ? <div className="grid gap-4 rounded-3xl bg-white/10 p-6 text-center"><p className="text-2xl font-black">{archery ? `You hit ${state.score} correct targets!` : <>You popped {state.score} correct {state.score === 1 ? "balloon" : "balloons"}!</>}</p><p>Personal best for these words: {best}</p>{saving ? <p role="status">Saving your best score…</p> : null}{saveError ? <p role="alert">Your best score could not be saved. <button type="button" className="underline" onClick={saveScore}>Try saving again</button>.</p> : null}<div className="flex justify-center gap-3"><button type="button" disabled={saving} className="min-h-12 rounded-full bg-cyan-300 px-6 font-black text-slate-950 disabled:opacity-40" onClick={props.onContinue}>Continue lesson</button></div></div> : null}
  </section>;
}

export interface SoundSortBalloonProps {
  soundRounds: true;
  pool: readonly import('@/lib/adle/ed-sounds/balloons').SoundBalloonWord[];
  targetIds: readonly string[];
  initialRounds: readonly import('@/lib/adle/ed-sounds/balloons').SoundBalloonRound[];
  initialBest: number;
  muted?: boolean;
  onRound: (rounds:readonly import('@/lib/adle/ed-sounds/balloons').SoundBalloonRound[])=>Promise<void>;
  onContinue:()=>void;
}
function SoundSortBalloonPop(props:SoundSortBalloonProps){
  const [rounds,setRounds]=useState([...props.initialRounds]);
  const [active,setActive]=useState(false),[remaining,setRemaining]=useState(10_000),[selected,setSelected]=useState<string[]>([]);
  const [message,setMessage]=useState(''),[saving,setSaving]=useState(false),[saveError,setSaveError]=useState(false);
  const expiryLatch=useRef(createSoundRoundExpiryLatch());
  const deadline=useRef(0),started=useRef(0),selections=useRef<string[]>([]),pendingRound=useRef<import('@/lib/adle/ed-sounds/balloons').SoundBalloonRound|null>(null);
  const reducedMotion=useReducedMotion();
  const sound=ED_ROUND_SOUNDS[rounds.length];
  const wave=soundBalloonWave(props.pool,props.targetIds,rounds.length);
  const score=rounds.reduce((total,r)=>total+soundBalloonScore(r,props.pool),0)+selected.filter(id=>props.pool.find(w=>w.id===id)?.sound===sound).length*10;
  async function saveRound(round:import('@/lib/adle/ed-sounds/balloons').SoundBalloonRound){
    setSaving(true);setSaveError(false);pendingRound.current=round;
    try{await props.onRound([...rounds,round]);setRounds(previous=>[...previous,round]);pendingRound.current=null;setSelected([]);selections.current=[];}
    catch{setSaveError(true);}finally{setSaving(false);}
  }
  useEffect(()=>{if(!active)return;const timer=setInterval(()=>{const left=Math.max(0,deadline.current-Date.now());setRemaining(left);if(expiryLatch.current.claim(Date.now(),deadline.current)){setActive(false);void saveRound({sound,selections:[...selections.current],elapsedMs:Math.min(10_000,Date.now()-started.current)});}},40);return()=>clearInterval(timer);
    // A round freezes its pool/sound; callbacks are called only once at expiry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[active]);
  return <section className="ed-balloon-task grid gap-3 text-slate-950" data-balloon-sound-phase={active?'active':rounds.length===3?'complete':'ready'}>
    <header className="ed-balloon-topbar flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-black">{rounds.length===3?'Balloon Burst complete':'Balloon Burst'}</h2>
      <p className="font-bold" aria-live="off">Time: {Math.ceil(remaining/1000)}s · Score: {score} · Best: {Math.max(props.initialBest,score)}</p></header>
    {active?<div className="ed-balloon-sky relative overflow-hidden rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-100 via-cyan-50 to-pink-50" aria-label="Rising word balloons">
      <div className="ed-balloon-target">Pop the balloons that make the final sound <strong>/{sound==='id'?'ɪd':sound}/</strong></div>
      {wave.map((w,i)=>{const popped=selected.includes(w.id);return <button type="button" key={w.id} disabled={popped} aria-label={`Pop ${w.word}`} onClick={()=>{
        if(selections.current.includes(w.id)||Date.now()>=deadline.current)return;
        selections.current=[...selections.current,w.id];setSelected([...selections.current]);
        const correct=w.sound===sound;playInteractionSound(correct?'snap':'resist',props.muted);
        if(!correct)deadline.current=Math.max(Date.now(),deadline.current-2000);
        setMessage(correct?`✓ ★ ${w.word} ends in /${sound==='id'?'ɪd':sound}/.`:`✕ ${w.word} ends in /${w.sound==='id'?'ɪd':w.sound}/. Two-second penalty.`);
      }} className={`absolute grid ed-sound-balloon h-24 w-[23%] max-w-28 place-items-center rounded-full border-4 px-1 text-sm font-black text-slate-950 shadow-lg focus-visible:outline-4 focus-visible:outline-slate-900 ${popped?(w.sound===sound?'border-green-900 bg-green-200':'border-red-900 bg-red-200'):['border-white bg-pink-200','border-white bg-violet-200','border-white bg-amber-100'][i%3]}`}
        style={{left:`${[13,43,77,27,59,88][i%6]}%`,bottom:`${[4,19,7,46,39,51][i%6]}%`,transform:'translateX(-50%)',...(reducedMotion?{}:{animation:'ed-balloon-rise 10s linear forwards'})}}><span>{w.word}{popped?<span className="block text-xl">{w.sound===sound?'✓ ★':'✕'}</span>:null}</span><span aria-hidden="true" className="absolute -bottom-7 h-7 w-px bg-slate-700"/></button>;})}
      <style>{'@keyframes ed-balloon-rise{from{translate:0 0}to{translate:0 -90px}}'}</style>
    </div>:<div className="balloon-pop-starter grid gap-4 rounded-3xl p-6 text-center"><h2 className="text-2xl font-black">Balloon Burst</h2><p>{rounds.length===3?'You practised all three ending sounds.':'All balloons rise together. Pop the words with the target sound. Each round lasts 10 seconds. A wrong pop removes 2 seconds.'}</p>
      {saving?<p role="status">Saving your round…</p>:saveError?<><p role="alert">Your round is kept. Retry saving it.</p><button type="button" onClick={()=>pendingRound.current&&void saveRound(pendingRound.current)} className="balloon-pop-start-button min-h-12 rounded-full px-7 font-black">Retry save</button></>:rounds.length===3?<button type="button" onClick={props.onContinue} className="balloon-pop-start-button min-h-12 rounded-full px-7 font-black">Continue</button>:<button type="button" onClick={()=>{expiryLatch.current.reset();started.current=Date.now();deadline.current=started.current+10_000;setRemaining(10_000);setMessage('');setSelected([]);selections.current=[];setActive(true);}} className="balloon-pop-start-button min-h-12 rounded-full px-7 font-black">Start round {rounds.length+1} of 3</button>}
    </div>}
    <p role="status" className="min-h-6 rounded-2xl bg-white/90 px-3 py-2 text-sm font-bold">{message}</p>
  </section>;
}
