"use client";
import { playInteractionSound } from "./sound";
import { AnswerFeedback } from "./answer-feedback";
import { acceptedDictationSentence,analyseDictationSentence } from "@/lib/adle/morphology/dictation-context";
import { LessonFooterAction } from "@/components/adle/first-impression/lesson-footer";

import { LESSON_ACTIVITY_COPY } from "@/lib/adle/lesson-activity-copy";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { DiffReveal } from "./diff-reveal";
import { HearWordButton } from "./authored-audio";
import { gradePairedDegreeAttempt, type PairedDegreeSentence } from "@/lib/adle/inflection/contracts";

export interface SentenceDictationProps {
  /** Optional native device policy; legacy callers retain existing audio behavior. */
  deviceSpeechGate?: { ready: boolean; playbackControl: import("react").ReactNode; status: import("react").ReactNode };
  audioText: string;
  deviceAudioOnly?: boolean;
  /** A fixed reviewed clip takes precedence over device speech synthesis. */
  recordingSrc?: string;
  /** Schwa device-voice fallback must fail closed when speech synthesis is absent. */
  deviceSpeechRequired?: boolean;
  correctSentence: string;
  feedbackIcons?: boolean;
  feedbackTargetTokenIndex?: number;
  acceptedTargetSpellings?:readonly string[];
  value: string;
  checked: boolean;
  stepLabel: string;
  writingLabel?: string;
  continueLabel?: string;
  muted?: boolean;
  onValueChange: (value: string) => void;
  onCheck: () => void | Promise<void>;
  onContinue?: () => void;
}

export interface PairedWordGapsProps {
  answerSounds?: boolean;
  mode: "paired_word_gaps";
  sentence: PairedDegreeSentence;
  audioOrder: readonly [0 | 1, 0 | 1];
  values: readonly [string, string];
  checked: boolean;
  stepLabel: string;
  muted?: boolean;
  onValuesChange: (values: [string, string]) => void;
  onCheck: () => void | Promise<void>;
  onContinue: () => void;
}
export interface SingleWordGapProps {
  fallbackPronunciation?: import("@/lib/adle/device-pronunciation").DevicePronunciation;
  answerSounds?: boolean;
  feedbackIcons?: boolean;
  targetTokenIndex?: number;
  mode: "single_word_gap";
  word: string;
  sentence: string;
  audioText: string;
  value: string;
  checked: boolean;
  stepLabel: string;
  muted?: boolean;
  onValueChange: (value: string) => void;
  onCheck: () => void | Promise<void>;
  onContinue: () => void;
}
export interface TwoWordGapsProps {
  mode: "two_word_gaps";
  segments: readonly [string, string, string];
  targets: readonly [string, string];
  values: readonly [string, string];
  checked: boolean;
  stepLabel: string;
  muted?: boolean;
  onValuesChange: (values: [string, string]) => void;
  onCheck: () => void | Promise<void>;
  onContinue: () => void;
}
export function SentenceDictation(props: SentenceDictationProps | PairedWordGapsProps | SingleWordGapProps | TwoWordGapsProps) {
  return "mode" in props ? props.mode === "single_word_gap" ? <SingleWordGap {...props} /> : props.mode === "two_word_gaps" ? <TwoWordGaps {...props} /> : <PairedWordGaps {...props} /> : <WholeSentenceDictation {...props} />;
}
function TwoWordGaps(props: TwoWordGapsProps) {
  const id = useId();
  const requested = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fullText = `${props.segments[0]}${props.targets[0]}${props.segments[1]}${props.targets[1]}${props.segments[2]}`;
  useEffect(() => { if (!props.checked) requested.current = false; }, [props.checked]);
  async function check() {
    if (props.checked || saving || requested.current || props.values.some(value => !value.trim())) return;
    requested.current = true;
    setSaving(true);
    setError(null);
    try { await props.onCheck(); }
    catch { requested.current = false; setError("We couldn't check both words yet. Please try again."); }
    finally { setSaving(false); }
  }
  return <section className="grid gap-5" data-two-word-dictation-state={props.checked ? "checked" : "writing"}>
    <p className="text-center text-xs font-black uppercase tracking-[.2em] text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-center text-2xl font-black text-white">{LESSON_ACTIVITY_COPY.passageDictation}</h2>
    <div className="flex justify-center"><HearWordButton word={fullText} label="Hear passage" kind="dictation" muted={props.muted} /></div>
    {props.muted ? <p role="status" className="text-center text-amber-100">Sound is off. You can still use the story clues to fill the gaps.</p> : null}
    <div className="rounded-3xl bg-white p-5 text-xl font-bold leading-loose text-slate-950" aria-label="Passage with two word gaps">
      {props.segments.map((segment, index) => <span key={index}>{segment}{index < 2 ? <input id={`${id}-${index}`} aria-label={`Missing word ${index + 1}`} autoFocus={index === 0} spellCheck={false} autoComplete="off" autoCapitalize="none" readOnly={props.checked || saving} value={props.values[index]} maxLength={80} onChange={event => { const next: [string, string] = [...props.values]; next[index] = event.target.value; props.onValuesChange(next); }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void check(); } }} className="mx-1 inline-block min-h-12 w-36 max-w-full rounded-xl border-2 border-cyan-600 bg-slate-50 px-2 text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300" /> : null}</span>)}
    </div>
    {!props.checked ? <button type="button" disabled={saving || props.values.some(value => !value.trim())} onClick={() => void check()} className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950 disabled:opacity-40">{saving ? "Checking both words…" : "Check both words"}</button> : <>
      <div aria-live="polite" className="grid gap-3">{props.targets.map((target, index) => <div key={index} className="rounded-2xl bg-slate-950/30 p-4 text-cyan-100"><p className="font-bold">Word {index + 1}: {props.values[index].trim().toLocaleLowerCase("en-GB") === target.toLocaleLowerCase("en-GB") ? "Correct." : "Check this spelling."}</p><DiffReveal attempt={props.values[index]} expected={target} mode="word" /></div>)}</div>
      <p className="rounded-2xl bg-emerald-100 p-4 font-semibold text-emerald-950">{fullText}</p>
      <LessonFooterAction><button type="button" autoFocus onClick={props.onContinue} className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950">Continue</button></LessonFooterAction>
    </>}
    {error ? <p role="alert" className="text-rose-200">{error}</p> : null}
  </section>;
}
function WholeSentenceDictation(props: SentenceDictationProps) {
  const answerCorrect=props.checked && props.feedbackIcons
    ? Number.isInteger(props.feedbackTargetTokenIndex) ? analyseDictationSentence(props.correctSentence,props.value,props.feedbackTargetTokenIndex!,props.acceptedTargetSpellings).targetCorrect
      : props.value.trim()===props.correctSentence.trim() : null;
  const inputId = useId();
  const comparisonId = useId();
  const checkRequested = useRef(false);
  const [checkpointError, setCheckpointError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [heardRecording, setHeardRecording] = useState(false);
  const audioAvailable = useSyncExternalStore(subscribeAudioCapability, browserAudioAvailable, serverAudioAvailable);
  const recording = useRef<HTMLAudioElement | null>(null);

  async function playRecording() {
    if (props.muted || !recording.current) return;
    setAudioError(false);
    try {
      recording.current.currentTime = 0;
      await recording.current.play();
      setHeardRecording(true);
    } catch { setAudioError(true); }
  }

  useEffect(() => {
    if (!props.checked) checkRequested.current = false;
  }, [props.checked]);

  async function checkSentence() {
    if (props.checked || !props.value.trim() || checkRequested.current ||
      (props.deviceSpeechGate && (!props.deviceSpeechGate.ready || props.muted)) ||
      (props.recordingSrc && (!heardRecording || audioError)) ||
      (props.deviceSpeechRequired && !audioAvailable)) return;
    checkRequested.current = true;
    setSaving(true);
    setCheckpointError(null);
    try {
      await props.onCheck();
    } catch {
      checkRequested.current = false;
      setCheckpointError("We couldn't freeze that sentence yet. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="grid gap-4"
      data-sentence-dictation-state={props.checked ? "checked" : "writing"}
    >
      <AnswerFeedback enabled={props.feedbackIcons} correct={answerCorrect} muted={props.muted} label={answerCorrect===null?undefined:answerCorrect?"Target spelling correct!":"Check the target spelling."} />
      <p className="text-center text-sm font-black uppercase tracking-[.2em] text-cyan-200">
        {props.stepLabel}
      </p>
      <div className="flex justify-center">
        {props.deviceSpeechGate ? props.deviceSpeechGate.playbackControl : props.recordingSrc ? <>
          <audio ref={recording} src={props.recordingSrc} preload="none" onError={() => setAudioError(true)} />
          <button type="button" className="min-h-12 rounded-full bg-cyan-300 px-5 font-black text-slate-950 disabled:opacity-40" disabled={props.muted} onClick={() => void playRecording()}>▶ Play reviewed sentence</button>
        </> : <HearWordButton word={props.audioText} label="Play sentence" muted={props.muted} kind="dictation" deviceOnly={props.deviceAudioOnly} />}
      </div>
      {props.deviceSpeechGate?.status}
      {audioError ? <p role="alert" className="text-center font-bold text-rose-200">The sentence recording could not play. Try replay before checking.</p> : null}
      {props.deviceSpeechRequired && !audioAvailable ? <p role="alert" className="text-center font-bold text-rose-200">Device speech is unavailable. Dictation cannot be checked on this device.</p> : null}
      <label htmlFor={inputId} className="text-sm font-semibold text-cyan-50">
        {props.writingLabel ?? LESSON_ACTIVITY_COPY.sentenceDictation}
      </label>
      <textarea
        id={inputId}
        autoFocus
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="sentences"
        readOnly={props.checked || saving}
        aria-describedby={props.checked ? comparisonId : undefined}
        value={props.value}
        onChange={(event) => props.onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void checkSentence();
          }
        }}
        className="min-h-28 w-full rounded-2xl bg-white p-4 text-lg text-slate-950 focus:outline-none focus:ring-4 focus:ring-cyan-300/30 read-only:bg-slate-100"
      />
      {!props.checked ? (
        <LessonFooterAction><button
          type="button"
          disabled={!props.value.trim() || saving || Boolean(props.deviceSpeechGate && (!props.deviceSpeechGate.ready || props.muted)) || Boolean(props.recordingSrc && (!heardRecording || audioError)) ||
            Boolean(props.deviceSpeechRequired && !audioAvailable)}
          onClick={() => void checkSentence()}
          className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950 disabled:opacity-40"
        >
          {props.writingLabel ? "Check passage" : "Check sentence"}
        </button></LessonFooterAction>
      ) : (
        <>
          <div id={comparisonId} aria-live="polite">
            <DiffReveal
              attempt={props.value}
              expected={Number.isInteger(props.feedbackTargetTokenIndex)?acceptedDictationSentence(props.correctSentence,props.value,props.feedbackTargetTokenIndex!,props.acceptedTargetSpellings):props.correctSentence}
              mode="sentence"
            />
          </div>
          {props.onContinue ? (
            <LessonFooterAction><button
              type="button"
              onClick={props.onContinue}
              className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950"
            >
              {props.continueLabel ?? "Continue"}
            </button></LessonFooterAction>
          ) : null}
        </>
      )}
      {checkpointError ? <p role="alert" className="text-sm font-semibold text-rose-200">{checkpointError}</p> : null}
      {saving ? <p role="status" className="text-sm text-cyan-100">Freezing your sentence…</p> : null}
    </section>
  );
}

/** DICTATION.paired_word_gaps@1. Both answers freeze before any reveal. */
const subscribeAudioCapability = () => () => undefined;
const browserAudioAvailable = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
const serverAudioAvailable = () => false;
function SingleWordGap(props: SingleWordGapProps) {
  const audioAvailable = useSyncExternalStore(subscribeAudioCapability, browserAudioAvailable, serverAudioAvailable);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requested = useRef(false);
  const target = props.word.toLocaleLowerCase("en-GB");
  const tokens = [...props.sentence.toLocaleLowerCase("en-GB").matchAll(/[a-z]+(?:'[a-z]+)*/g)];
  const token = props.targetTokenIndex === undefined ? tokens.find(match => match[0] === target) : tokens[props.targetTokenIndex]?.[0]===target ? tokens[props.targetTokenIndex] : undefined;
  const index = token?.index ?? -1;
  if (index < 0) return <p role="alert">This dictation sentence needs review.</p>;
  const before = props.sentence.slice(0, index);
  const after = props.sentence.slice(index + props.word.length);
  async function check() {
    if (props.checked || requested.current || saving || !props.value.trim() || !audioAvailable || props.muted) return;
    requested.current = true; setSaving(true); setError(null);
    try { await props.onCheck(); if(props.answerSounds)playInteractionSound(props.value.trim().toLocaleLowerCase("en-GB")===target?"snap":"resist",props.muted); }
    catch { requested.current = false; setError("We couldn't save this word yet. Please try again."); }
    finally { setSaving(false); }
  }
  return <section className="grid gap-5" data-single-word-dictation-state={props.checked ? "checked" : "writing"}>
    <AnswerFeedback enabled={props.feedbackIcons} correct={props.checked ? props.value.trim().toLocaleLowerCase("en-GB") === target : null} sound={false} />
    <p className="text-center text-xs font-black uppercase tracking-[.2em] text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-center text-2xl font-black text-white">{LESSON_ACTIVITY_COPY.actionDictation}</h2>
    <div className="flex justify-center"><HearWordButton word={props.audioText} label="Hear sentence" kind="dictation" muted={props.muted} fallbackPronunciation={props.fallbackPronunciation} /></div>
    {props.muted ? <p role="status" className="text-center text-amber-100">Turn on sound to hear the sentence.</p> : null}
    {!audioAvailable ? <p role="alert" className="text-center text-amber-100">Audio is unavailable in this browser. Dictation cannot be checked without audio.</p> : null}
    <div className="rounded-3xl bg-white p-5 text-center text-lg font-bold leading-loose text-slate-950">{before}<input autoFocus aria-label="Missing action word" spellCheck={false} autoComplete="off" autoCapitalize="none" readOnly={props.checked || saving} value={props.value} maxLength={80} onChange={event => props.onValueChange(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void check(); } }} className="mx-2 min-h-12 w-40 rounded-xl border-2 border-cyan-600 bg-slate-50 px-2 text-slate-950 focus-visible:ring-4 focus-visible:ring-cyan-300" />{after}</div>
    {!props.checked ? <button type="button" disabled={saving || props.muted || !audioAvailable || !props.value.trim()} onClick={() => void check()} className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950 disabled:opacity-40">Check word</button> : <><DiffReveal attempt={props.value} expected={props.word} mode="word" /><LessonFooterAction><button type="button" autoFocus onClick={props.onContinue} className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950">Continue</button></LessonFooterAction></>}
    {error ? <p role="alert" className="text-rose-100">{error}</p> : null}
  </section>;
}
function PairedWordGaps(props: PairedWordGapsProps) {
  const audioAvailable = useSyncExternalStore(subscribeAudioCapability, browserAudioAvailable, serverAudioAvailable);
  const id = useId();
  const requested = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (!props.checked) requested.current = false; }, [props.checked]);
  async function check() {
    if (props.checked || saving || requested.current || props.muted || !audioAvailable || props.values.some(v => !v.trim())) return;
    requested.current = true; setSaving(true); setError(null);
    try { await props.onCheck(); if(props.answerSounds)playInteractionSound(gradePairedDegreeAttempt(props.sentence,props.values).every(o=>o.spellingCorrect&&o.placementCorrect)?"snap":"resist",props.muted); }
    catch { requested.current = false; setError("We couldn't freeze both answers. Please try again."); }
    finally { setSaving(false); }
  }
  const outcomes = props.checked ? gradePairedDegreeAttempt(props.sentence, props.values) : [];
  const bothCorrect = outcomes.length === 2 && outcomes.every(outcome => outcome.spellingCorrect && outcome.placementCorrect);
  return <section className="grid gap-5" data-paired-dictation-state={props.checked ? "checked" : "writing"}>
    <p className="text-center text-xs font-black uppercase tracking-[.2em] text-cyan-200">{props.stepLabel}</p>
    <h2 className="text-center text-2xl font-black text-white">{LESSON_ACTIVITY_COPY.pairedDictation}</h2>
    <div className="flex flex-wrap justify-center gap-3 text-slate-950">{props.audioOrder.map((target, index) => <HearWordButton key={target} word={props.sentence.targets[target].audioText} selection={props.sentence.targets[target].facts ? { senseId: props.sentence.targets[target].facts!.senseId, ipa: props.sentence.targets[target].facts!.pronunciation.ipa } : undefined} label={`Hear word ${index + 1}`} kind="dictation" recordingKind="word" muted={props.muted} />)}</div>
    {props.muted ? <p role="status" className="text-center text-amber-100">Sound is off. Turn on sound to hear the words.</p> : null}
    {!audioAvailable ? <p role="alert" className="text-center text-amber-100">Word audio is unavailable in this browser. Dictation cannot be checked without audio.</p> : null}
    <div className="rounded-3xl bg-white p-5 text-xl font-bold leading-loose text-slate-950" aria-label="Sentence with two word gaps">
      {props.sentence.segments.map((segment, index) => <span key={index}>{segment}{index < 2 ? <>
        <label className="sr-only" htmlFor={`${id}-${index}`}>Gap {index + 1}</label>
        <input id={`${id}-${index}`} aria-label={`Gap ${index + 1}`} autoFocus={index === 0} spellCheck={false} autoComplete="off" autoCapitalize="none"
          readOnly={props.checked || saving} value={props.values[index]} maxLength={80}
          onChange={event => { const next: [string, string] = [...props.values]; next[index] = event.target.value; props.onValuesChange(next); }}
          onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void check(); } }}
          className="mx-1 inline-block min-h-12 w-36 max-w-full rounded-xl border-2 border-cyan-600 bg-slate-50 px-2 text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300" />
      </> : null}</span>)}
    </div>
    {!props.checked ? <button type="button" disabled={saving || props.muted || !audioAvailable || props.values.some(v => !v.trim())} onClick={() => void check()} className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950 disabled:opacity-40">{saving ? "Freezing both answers…" : "Check both words"}</button> : <>
      <p role="status" className={`rounded-2xl p-4 font-bold ${bothCorrect ? "bg-emerald-100 text-emerald-950" : "bg-amber-100 text-amber-950"}`}>
        {bothCorrect ? "Both words are correct and in the right gaps." : outcomes.every(outcome => outcome.spellingCorrect)
          ? "Not correct: the words are in the wrong gaps." : "Not correct: check your spelling and gap choices."}
      </p>
      <div aria-live="polite" className="grid gap-3">{[...outcomes].sort((a, b) => a.attemptedSlot - b.attemptedSlot).map(outcome => {
        const target = props.sentence.targets[outcome.expectedSlot];
        const gapTarget = props.sentence.targets[outcome.attemptedSlot];
        const correct = outcome.spellingCorrect && outcome.placementCorrect;
        return <div key={outcome.expectedSlot} data-gap-result={correct ? "correct" : outcome.spellingCorrect ? "wrong_gap" : "check_spelling"}
          className={`rounded-2xl p-4 ${correct ? "bg-emerald-100 text-emerald-950" : "bg-amber-100 text-amber-950"}`}>
          <p className="font-bold">Gap {outcome.attemptedSlot + 1}: {correct ? "Correct" : outcome.spellingCorrect ? "Wrong gap" : "Check this answer"}</p>
          {outcome.spellingCorrect && !outcome.placementCorrect ? <>
            <p>You wrote <strong>{outcome.attemptText}</strong>. This gap needs <strong>{gapTarget.word}</strong>.</p>
            <p>Spelling correct. <strong>{target.word}</strong> belongs in gap {outcome.expectedSlot + 1}.</p>
          </> : <DiffReveal attempt={outcome.attemptText} expected={gapTarget.word} mode="word" />}
        </div>;
      })}</div>
      <p className="rounded-2xl bg-white p-4 font-semibold text-slate-950"><span className="mb-1 block text-sm font-bold">Correct sentence</span>{props.sentence.segments[0]}{props.sentence.targets[0].word}{props.sentence.segments[1]}{props.sentence.targets[1].word}{props.sentence.segments[2]}</p>
      <LessonFooterAction><button type="button" autoFocus onClick={props.onContinue} className="min-h-12 rounded-full bg-cyan-300 font-black text-slate-950">Continue</button></LessonFooterAction>
    </>}
    {error ? <p role="alert" className="text-rose-200">{error}</p> : null}
  </section>;
}
