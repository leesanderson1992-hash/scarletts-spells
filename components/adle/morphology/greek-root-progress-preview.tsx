"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { GreekRootReviewContent } from "./greek-root-review-content";
import { reviewPresentation, PHASES, TITLES, CUES } from "./greek-root-review-presentation";
import { syntheticGreekProgressContext } from "./greek-root-synthetic-context";
import { createGreekProgressSession } from "@/lib/adle/morphology/greek-root-progress-session";
import { GREEK_ROOT_STAGES, greekRootReadyToFinish, type GreekRootProgressV1, type GreekRootStage } from "@/lib/adle/morphology/greek-root-progress";
import type { GuideBeatV1 } from "@/lib/adle/morphology/payload";
import { WordLabScene } from "./word-lab-scene";
import { TeachingPages } from "@/components/adle/first-impression/teaching-pages";
import { LatinRootFamilyTree } from "./latin-root-family-tree";
import { SplitHandle } from "@/components/adle/activities/shared/split-handle";
import { MeaningConnectionActivity } from "./meaning-connection-activity";
import { GreekRootForge } from "./greek-root-forge";
import { BalloonPop } from "@/components/adle/activities/balloon-pop";
import { CoverShutter } from "@/components/adle/activities/shared/cover-shutter";
import { SentenceDictation } from "@/components/adle/activities/shared/sentence-dictation";
import { LessonReflection } from "@/components/adle/activities/lesson-reflection";
import { latinRootReflectionModel } from "@/lib/adle/morphology/latin-root-reflection";
import lessonStyles from "./latin-root-lesson.module.css";
import "./greek-root-preview.css";

export interface GreekRootProgressPreviewProps {
  content: GreekRootReviewContent;
  initialProgress?: unknown;
  pendingProgress?: readonly unknown[];
  onIntent?: (progress: GreekRootProgressV1) => void;
  onCheckpoint: (progress: GreekRootProgressV1) => void | Promise<void>;
  /** Local preview flag only; never writes progress.trial.finished. */
  initialLocalComplete?: boolean;
  onLocalComplete?: (progress: GreekRootProgressV1) => void | Promise<void>;
  reviewTools?: ReactNode;
}
export function GreekRootProgressPreview(props: GreekRootProgressPreviewProps) {
  return <GreekRootProgressRun key={props.content.id} {...props} />;
}
function GreekRootProgressRun(props: GreekRootProgressPreviewProps) {
  const { content } = props;
  const presentation = useMemo(() => reviewPresentation(content), [content]);
  const context = useMemo(() => syntheticGreekProgressContext(content), [content]);
  const { FAMILIES, TEACHING } = presentation;
  const WORDS = useMemo(() => context.words.map(w => content.words.find(source => source.id === w.id)!), [content, context]);
  const [session] = useState(() => createGreekProgressSession({ context, initialProgress: props.initialProgress, pendingProgress: props.pendingProgress, onIntent: props.onIntent, checkpoint: props.onCheckpoint }));
  const view = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const p = view.progress;
  const mounted = useRef(false);
  const [muted, setMuted] = useState(false);
  const [boundaryBusy, setBoundaryBusy] = useState(false);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [localComplete, setLocalComplete] = useState(() => { if (props.initialLocalComplete && !greekRootReadyToFinish(p, context)) throw new Error("synthetic_local_completion_invalid"); return Boolean(props.initialLocalComplete); });
  const finishing = useRef(false);
  useEffect(() => {
    mounted.current = true; session.start();
    return () => { mounted.current = false; queueMicrotask(() => { if (!mounted.current) session.dispose(); }); };
  }, [session]);
  const stage = GREEK_ROOT_STAGES.indexOf(p.stage);
  const familyIndex = FAMILIES.findIndex(f => f.id === p.tree.familyId);
  const wordId = p.stage === "javelin" ? p.javelin.activeWordId : p.stage === "forge" ? p.forge.activeWordId : p.trial.activeWordId;
  const word = WORDS.find(w => w.id === wordId)!;
  const rootRange = word.targetFamilyComponent.displayRange;
  const requiredCuts = [rootRange.start, rootRange.end].filter(n => n > 0 && n < word.word.length);
  const selectedCuts = p.javelin.cutsByWord[word.id] ?? [];
  const isolated = requiredCuts.every(n => selectedCuts.includes(n));
  const reflectionModel = latinRootReflectionModel(FAMILIES.flatMap(f => f.words), p.trial.coverAttempts, p.trial.sentenceAttempts);
  const beat: GuideBeatV1 = { id: `greek-${stage}`, activityId: `greek-${stage}`, state: p.stage === "trial" ? p.trial.phase === "reflect" ? "reflect" : "guideSilent" : "focus",
    say: p.stage === "trial" && p.trial.phase === "reflect" ? "Think about how the roots helped you understand and spell your words." : CUES[stage], goal: CUES[stage], waitFor: "the activity to finish", onComplete: "Continue your Greek word journey." };

  function update(owner: GreekRootStage, edit: (next: GreekRootProgressV1) => void) {
    if (session.current().stage !== owner) return Promise.resolve(); // Departed component callback.
    return session.update(edit);
  }
  function background(owner: GreekRootStage, edit: (next: GreekRootProgressV1) => void) {
    void update(owner, edit).catch(() => { if (mounted.current) setCommandError("That change was rejected by the local progress contract."); });
  }
  async function boundary(action: () => Promise<void>) {
    setBoundaryBusy(true); setCommandError(null);
    try { await session.flush(); await action(); }
    catch { if (mounted.current) setCommandError("The local progress change could not be completed. Check the saved state or retry."); }
    finally { if (mounted.current) setBoundaryBusy(false); }
  }
  function navigate(nextStage: GreekRootStage) {
    return boundary(async () => { await session.update(n => { n.stage = nextStage; if (GREEK_ROOT_STAGES.indexOf(nextStage) > GREEK_ROOT_STAGES.indexOf(n.frontier)) n.frontier = nextStage; }); });
  }
  function nextWord(owner: "javelin" | "forge") {
    return boundary(async () => {
      const saved = session.current(), currentId = saved[owner].activeWordId, index = WORDS.findIndex(w => w.id === currentId);
      if (owner === "javelin") {
        const current = WORDS[index], range = current.targetFamilyComponent.displayRange;
        if (![range.start, range.end].filter(n => n > 0 && n < current.word.length).every(n => saved.javelin.cutsByWord[currentId]?.includes(n))) throw new Error("root_incomplete");
      } else if (!saved.forge.progressByWord[currentId]?.completed) throw new Error("forge_incomplete");
      if (index + 1 < WORDS.length) await session.update(n => { n[owner].activeWordId = WORDS[index + 1].id; });
      else await session.update(n => { n.stage = owner === "javelin" ? "discus" : "archery"; n.frontier = n.stage; });
    });
  }
  function nextTrialWord() {
    return boundary(async () => {
      const saved = session.current(), phase = saved.trial.phase, id = saved.trial.activeWordId, index = WORDS.findIndex(w => w.id === id);
      const attempts = phase === "cover" ? saved.trial.coverAttempts : saved.trial.sentenceAttempts;
      if (!Object.hasOwn(attempts, id)) throw new Error("trial_attempt_missing");
      await session.update(n => {
        if (index + 1 < WORDS.length) n.trial.activeWordId = WORDS[index + 1].id;
        else if (phase === "cover") { n.trial.phase = "dictate"; n.trial.activeWordId = WORDS[0].id; }
        else n.trial.phase = "reflect";
      });
    });
  }
  async function finishLocalPreview() {
    if (finishing.current) return;
    finishing.current = true; setBoundaryBusy(true); setCommandError(null);
    try { await session.flush(); const saved = session.current(); if (!greekRootReadyToFinish(saved, context)) throw new Error("local_preview_incomplete"); await props.onLocalComplete?.(saved); if (mounted.current) setLocalComplete(true); }
    catch { if (mounted.current) setCommandError("The local preview could not finish. Retry after saving your reflection."); }
    finally { finishing.current = false; if (mounted.current) setBoundaryBusy(false); }
  }
  return <main className="greek-preview brand-shell"><div className="greek-preview-layout">
    <details className="greek-preview-settings brand-card px-3 py-2" open={view.error ? true : undefined}>
      <summary className="font-bold">Greek Roots · local saved-progress exercise{view.pending ? " · Saving locally" : ""}</summary>
      <div className="grid gap-3 py-3"><p>Local synthetic checkpoints only. No learner evidence, server persistence, rewards or production Finish.</p>{props.reviewTools}
        <p role="status">{view.error ? "Local save failed; the original change is waiting for retry." : view.pending ? "Saving queued changes in order…" : "Local checkpoint acknowledged."}</p>
        {view.error ? <button type="button" className="brand-primary-btn" onClick={() => { setCommandError(null); session.retry(); }}>Retry local save</button> : null}
        {commandError ? <p role="alert">{commandError}</p> : null}
      </div>
    </details>
    <WordLabScene beat={beat} phase={stage} phases={PHASES} phaseCues={CUES} muted={muted} onMutedChange={setMuted} silent={p.stage === "trial" && p.trial.phase !== "reflect"} guidePortrait={{ src: "/adle/greek-roots/adie-gold-laurel.svg", alt: "ADIE wearing a gold laurel wreath" }} className={`greek-root-scene greek-stage-${stage}`}>
      {!localComplete ? <fieldset disabled={Boolean(view.error) || boundaryBusy || localComplete} className="contents" aria-busy={view.pending > 0}>
      {stage !== 0 && stage !== 3 && stage !== 5 ? <h1 className="greek-stage-title">{TITLES[stage]}</h1> : null}
      {p.stage === "oracle" ? <TeachingPages config={TEACHING} includeMeetWords initialPageIndex={p.oracle.pageIndex} onPageChange={index => background("oracle", n => { n.oracle.pageIndex = index; })} onComplete={() => void boundary(async () => { await session.update(n => { n.oracle.complete = true; n.oracle.pageIndex = context.oraclePageCount - 1; }); await session.update(n => { n.stage = "tree"; n.frontier = "tree"; }); })} completionLabel="Explore Athena’s tree" /> : null}
      {p.stage === "tree" ? <LatinRootFamilyTree key={p.tree.familyId} appearance="olive" showPartMeanings family={FAMILIES[familyIndex]} familyIndex={familyIndex} familyCount={FAMILIES.length} initialSnapshot={p.tree.familyProgress[p.tree.familyId]} initialActiveWordId={p.tree.activeWordByFamily[p.tree.familyId]} onActiveWordChange={id => background("tree", n => { n.tree.activeWordByFamily[n.tree.familyId] = id; })} deviceAudioOnly muted={muted}
        onProgress={snapshot => background("tree", n => { n.tree.familyProgress[n.tree.familyId] = snapshot; })} onBack={familyIndex > 0 ? () => void boundary(async () => { await session.update(n => { n.tree.familyId = FAMILIES[familyIndex - 1].id; }); }) : undefined}
        continueLabel={familyIndex === 0 ? "Explore the GEO family" : "Continue to Javelin Throw"} onNext={() => { if (familyIndex + 1 < FAMILIES.length) void boundary(async () => { const saved = session.current(); if (saved.tree.familyProgress[saved.tree.familyId]?.completedTargetIds.length !== FAMILIES[familyIndex].words.length) throw new Error("tree_family_incomplete"); await session.update(n => { n.tree.familyId = FAMILIES[familyIndex + 1].id; }); }); else void navigate("javelin"); }} /> : null}
      {p.stage === "javelin" ? <SplitHandle key={word.id} tool="javelin" hideInlineGuide componentMeanings={word.parts.map(part => part.gloss)} word={word.word} components={word.parts.map(part => part.surfaceText)} splitPoints={requiredCuts} selectedBoundaries={selectedCuts} isolatedComponentIndex={word.parts.findIndex(part => part.id === word.targetFamilyComponent.partId)} misses={p.javelin.missesByWord[word.id] ?? 0} correct={isolated} muted={muted} prompt={`Throw the javelin to sever the root word meaning: ${word.familyId === "bio" ? "life" : "Earth"}.`} correctHeading={`You isolated ${word.familyId.toUpperCase()}!`} correctExplanation="The other parts move aside, leaving the family root." continueLabel={WORDS.at(-1)?.id === word.id ? "Continue to Discus Throw" : "Throw at the next word"} onSelectedBoundariesChange={cuts => background("javelin", n => { n.javelin.cutsByWord[word.id] = cuts; })} onMiss={count => background("javelin", n => { n.javelin.missesByWord[word.id] = count; })} onCorrect={() => undefined} onContinue={() => void nextWord("javelin")} /> : null}
      {p.stage === "discus" ? <MeaningConnectionActivity appearance="discus" title="Discus Throw" continueLabel="Continue to the Forge" targets={WORDS.map(w => ({ canonicalWordId: w.id, word: w.word, definition: w.definition }))} muted={muted} initialConnected={p.discus.connectedWordIds} initialMisses={p.discus.missesByWord} onProgress={value => background("discus", n => { n.discus.connectedWordIds = value.connected; n.discus.missesByWord = value.misses; })} onComplete={value => void boundary(async () => { await session.update(n => { n.discus.connectedWordIds = value.connected; n.discus.missesByWord = value.misses; }); await session.update(n => { n.stage = "forge"; n.frontier = "forge"; }); })} /> : null}
      {p.stage === "forge" ? <GreekRootForge key={word.id} word={word} words={WORDS} muted={muted} initialProgress={p.forge.progressByWord[word.id]} onProgress={value => background("forge", n => { n.forge.progressByWord[word.id] = value; })} onCheckpoint={value => update("forge", n => { n.forge.progressByWord[word.id] = value; })} onNext={() => void nextWord("forge")} /> : null}
      {p.stage === "archery" ? <BalloonPop appearance="archery" untimed muted={muted} words={WORDS.flatMap(w => w.apollo.options.map(o => ({ word: o.text, feedbackReason: w.definition })))} prompts={WORDS.map(w => ({ id: w.id, choiceIds: w.apollo.options.map(o => o.id!), sentence: "Choose the correctly spelt word.", answer: w.word, choices: w.apollo.options.map(o => o.text) }))} initialBest={0} roundProgress={{ contentId: content.id, initialProgress: p.archery, onProgress: value => background("archery", n => { n.archery = value; }), onCheckpoint: value => update("archery", n => { n.archery = value; }) }} onFinish={score => score} onContinue={() => void navigate("trial")} /> : null}
      {p.stage === "trial" && p.trial.phase === "cover" ? <CoverShutter key={`cover-${word.id}`} word={word.word} components={word.parts.map(part => part.surfaceText)} splitPoints={word.parts.slice(0, -1).map(part => part.displayRange.end)} muted={muted} initialState={p.trial.coverStates[word.id]?.state ?? "look"} initialAttempt={p.trial.coverAttempts[word.id] ?? p.trial.coverStates[word.id]?.attempt ?? ""} stepLabel={`Word ${WORDS.findIndex(w => w.id === word.id) + 1} of ${WORDS.length}`} onStateChange={(state, attempt) => background("trial", n => { if (n.trial.phase === "cover") n.trial.coverStates[word.id] = { state, attempt }; })} onCovered={() => session.flush()} onComplete={attempt => update("trial", n => { if (Object.hasOwn(n.trial.coverAttempts, word.id) && n.trial.coverAttempts[word.id] !== attempt) throw new Error("original_attempt_locked"); n.trial.coverAttempts[word.id] = attempt; n.trial.coverStates[word.id] = { state: "check", attempt }; })} onContinue={() => void nextTrialWord()} /> : null}
      {p.stage === "trial" && p.trial.phase === "dictate" ? <SentenceDictation key={`sentence-${word.id}`} audioText={word.sentence} correctSentence={word.sentence} deviceAudioOnly deviceSpeechRequired value={p.trial.sentenceDrafts[word.id] ?? ""} checked={Object.hasOwn(p.trial.sentenceAttempts, word.id)} stepLabel={`Sentence ${WORDS.findIndex(w => w.id === word.id) + 1} of ${WORDS.length}`} muted={muted} onValueChange={value => background("trial", n => { n.trial.sentenceDrafts[word.id] = value; })} onCheck={() => { if (muted) return Promise.reject(new Error("device_audio_muted")); return update("trial", n => { if (!Object.hasOwn(n.trial.sentenceAttempts, word.id)) n.trial.sentenceAttempts[word.id] = n.trial.sentenceDrafts[word.id] ?? ""; }); }} onContinue={() => void nextTrialWord()} /> : null}
      {p.stage === "trial" && p.trial.phase === "reflect" ? <section className={`${lessonStyles.lesson} greek-review-shell`} aria-label="Lesson reflection"><section className={`${lessonStyles.assessment} ${lessonStyles.reflectionSurface}`}><LessonReflection autoFocus={false} mistakes={reflectionModel.mistakes} sentenceComparisons={reflectionModel.sentenceComparisons} highlightDifferences prompt="What helped you spell these Greek-root words?" response={p.trial.reflection} onResponseChange={value => background("trial", n => { n.trial.reflection = value; })} completionLabel="Finish local preview" pending={boundaryBusy} onComplete={() => void finishLocalPreview()} /></section></section> : null}
      </fieldset> : null}
      {localComplete ? <section className="greek-crown-finish"><div aria-hidden="true">♔</div><h2>You completed the Trial of Olympus!</h2><p>Local saved-progress preview complete.</p><p>No server completion, evidence or rewards were written.</p></section> : null}
    </WordLabScene>
  </div></main>;
}
