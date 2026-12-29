"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BalloonPopProps } from "./balloon-pop";
import { ArcheryArena } from "./shared/archery-arena";
import { ActivityResultPopup } from "./shared/activity-result-popup";
import { playInteractionSound } from "./shared/sound";
import { shuffledIndices } from "@/lib/adle/homophone/random-order";
import { createActivityCheckpointGate, emptyUntimedProgress, recordUntimedChoice, scheduleActivityAdvance, startUntimedRounds, untimedProgressValid, type UntimedRoundProgress, type UntimedRoundPrompt } from "@/lib/adle/morphology/greek-activity-progress";

type Props = BalloonPopProps & { roundProgress: NonNullable<BalloonPopProps["roundProgress"]> };
type Feedback = { promptId: string; selectedChoiceId: string; correct: boolean; saved: boolean };

/** Optional untimed Archery consumer. Default timed BalloonPop is a separate,
 * unchanged component branch. Identity changes remount this consumer. */
export function RestorableUntimedArchery(props: Props) {
  const [prompts] = useState<UntimedRoundPrompt[]>(() => props.prompts.map(p => ({ id: p.id ?? "", answer: p.answer, choices: (p.choices ?? []).map((text, i) => ({ id: p.choiceIds?.[i] ?? "", text })) })));
  const [progress, setProgress] = useState<UntimedRoundProgress>(() => {
    const initial = props.roundProgress.initialProgress ?? emptyUntimedProgress();
    if (!untimedProgressValid(initial, prompts)) throw new Error("untimed_archery_restore_invalid");
    return initial;
  });
  const current = useRef(progress);
  const [restoredComplete] = useState(() => progress.phase === "complete");
  const busy = useRef(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pending, setPending] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const retry = useRef<(() => void) | null>(null);
  const gate = useRef<ReturnType<typeof createActivityCheckpointGate> | null>(null);
  const [savedBest, setSavedBest] = useState(props.initialBest);
  const [savingScore, setSavingScore] = useState(false);
  const [scoreError, setScoreError] = useState(false);
  const submitted = useRef(restoredComplete);
  const score = Object.values(progress.answers).filter(a => a.correct).length;
  const best = Math.max(savedBest, props.initialBest);
  useEffect(() => { const mounted = createActivityCheckpointGate(); gate.current = mounted; return () => { mounted.dispose(); gate.current = null; }; }, []);

  function commit(next: UntimedRoundProgress, after: () => void) {
    current.current = next; setProgress(next); props.roundProgress.onProgress?.(next);
    function save() {
      setPending(Boolean(props.roundProgress.onCheckpoint)); setSaveError(false);
      gate.current?.run(next, props.roundProgress.onCheckpoint, () => { setPending(false); retry.current = null; after(); }, () => { setPending(false); setSaveError(true); });
    }
    retry.current = save; save();
  }
  useEffect(() => {
    if (!feedback?.saved) return;
    return scheduleActivityAdvance({ restored: false, completed: true, delayMs: feedback.correct ? (props.correctFeedbackMs ?? 1800) : (props.incorrectFeedbackMs ?? 3500),
      advance: () => { setFeedback(null); busy.current = false; }, schedule: (fn, ms) => window.setTimeout(fn, ms), clear: id => window.clearTimeout(id as number) });
  }, [feedback, props.correctFeedbackMs, props.incorrectFeedbackMs]);

  const done = progress.phase === "complete" && !feedback && !pending && !saveError;
  const onFinish = props.onFinish;
  const saveScore = useCallback(() => {
    setSavingScore(true); setScoreError(false);
    let recordedBest = score;
    gate.current?.run(score, async value => { recordedBest = await onFinish(value); }, () => { setSavedBest(value => Math.max(value, recordedBest)); setSavingScore(false); }, () => { setSavingScore(false); setScoreError(true); });
  }, [onFinish, score]);
  useEffect(() => { if (done && !submitted.current) { submitted.current = true; saveScore(); } }, [done, saveScore]);

  const promptId = feedback?.promptId ?? progress.roundOrder[progress.roundIndex];
  const prompt = prompts.find(p => p.id === promptId);
  const source = props.prompts.find(p => p.id === promptId);
  const activeWords = (prompt?.choices ?? []).map(c => ({ word: c.text }));
  const reason = props.words.find(w => w.word === prompt?.answer)?.feedbackReason;
  const renderWords = progress.phase !== "ready" && !done;
  function choose(text: string) {
    if (busy.current || current.current.phase !== "active" || !prompt) return;
    const choice = prompt.choices.find(c => c.text === text);
    if (!choice) return;
    const next = recordUntimedChoice(current.current, prompts, prompt.id, choice.id);
    if (next === current.current) return;
    busy.current = true;
    const correct = next.answers[prompt.id].correct;
    playInteractionSound(correct ? "snap" : "resist", props.muted);
    if (!correct) props.onMistake?.({ answer: prompt.answer, selected: text, sentence: source?.sentence ?? "" });
    setFeedback({ promptId: prompt.id, selectedChoiceId: choice.id, correct, saved: false });
    commit(next, () => setFeedback({ promptId: prompt.id, selectedChoiceId: choice.id, correct, saved: true }));
  }
  return <section className="balloon-pop-game grid gap-4 text-cyan-50 greek-archery-game" data-balloon-phase={done ? "done" : feedback ? "feedback" : progress.phase} aria-label="Apollo’s Archery" aria-busy={pending}>
    <header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-black">Apollo’s Archery</h2><div className="flex gap-3 text-sm font-bold"><span>Take your time</span><span>Score: {score}</span><span>Best: {best}</span></div></header>
    {progress.phase === "ready" ? <div className="balloon-pop-starter grid gap-5 rounded-3xl p-6 text-center sm:p-10"><Image src="/adie/adie-head.png" width={92} height={92} alt="Adie" className="mx-auto h-20 w-20 object-contain" /><p>Aim your bow and shoot the correctly spelt word. Take your time with each target.</p><button type="button" disabled={pending || saveError} className="balloon-pop-start-button mx-auto min-h-12 rounded-full px-8 font-black" onClick={() => {
      if (busy.current) return; busy.current = true;
      commit(startUntimedRounds(prompts, shuffledIndices(prompts.length).map(i => prompts[i].id)), () => { busy.current = false; });
    }}>Start archery</button></div> : null}
    {renderWords ? <><p className="min-h-16 rounded-2xl bg-white px-5 py-4 text-center text-2xl font-black text-slate-950" aria-live="polite" data-adie-inline="off">{source?.sentence}</p>
      <ArcheryArena key={promptId} choices={activeWords} round={Math.max(0, progress.roundIndex - (feedback ? 1 : 0))} active={!feedback && !pending && !saveError} answer={prompt?.answer ?? ""} onChoose={choose} />
      {feedback ? <ActivityResultPopup correct={feedback.correct} message={feedback.correct ? `${prompt?.answer} is correctly spelt.` : (source?.choiceFeedback?.[prompt?.choices.find(c=>c.id===feedback.selectedChoiceId)?.text??'']??`Use ${prompt?.answer}. ${reason ?? "Look carefully at every part."}`)} /> : null}</> : null}
    {pending ? <p role="status">Saving your choice…</p> : null}
    {saveError ? <p role="alert">Your choice could not be saved. <button type="button" onClick={() => retry.current?.()}>Try saving again</button>.</p> : null}
    {done ? <div className="grid gap-4 rounded-3xl bg-white/10 p-6 text-center"><p className="text-2xl font-black">You hit {score} correct targets!</p>{props.completionSummary ?? <p>Personal best for these words: {best}</p>}{savingScore ? <p role="status">Saving your best score…</p> : null}{scoreError ? <p role="alert">Your best score could not be saved. <button type="button" className="underline" onClick={saveScore}>Try saving again</button>.</p> : null}<div className="flex justify-center gap-3"><button type="button" disabled={savingScore} className="min-h-12 rounded-full bg-cyan-300 px-6 font-black text-slate-950 disabled:opacity-40" onClick={props.onContinue}>Continue lesson</button></div></div> : null}
  </section>;
}
