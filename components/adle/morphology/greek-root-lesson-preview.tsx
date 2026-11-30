"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { GreekRootReviewContent } from "./greek-root-review-content";
import { GreekRootForge as Forge } from "./greek-root-forge";
import type { GreekForgeProgress, UntimedRoundProgress } from "@/lib/adle/morphology/greek-activity-progress";
import { WordLabScene } from "./word-lab-scene";
import { LatinRootFamilyTree } from "./latin-root-family-tree";
import type { GuideBeatV1 } from "@/lib/adle/morphology/payload";
import { TeachingPages } from "@/components/adle/first-impression/teaching-pages";
import { SplitHandle } from "@/components/adle/activities/shared/split-handle";
import { MeaningConnectionActivity } from "./meaning-connection-activity";
import { BalloonPop } from "@/components/adle/activities/balloon-pop";
import { CoverShutter } from "@/components/adle/activities/shared/cover-shutter";
import { SentenceDictation } from "@/components/adle/activities/shared/sentence-dictation";
import { LessonReflection } from "@/components/adle/activities/lesson-reflection";
import { PreviewThemeControl } from "@/app/dev/adle/preview/preview-theme-control";
import { latinRootReflectionModel } from "@/lib/adle/morphology/latin-root-reflection";
import type { OrderedBuildSnapshot } from "@/components/adle/activities/shared/ordered-build-engine";
import lessonStyles from "./latin-root-lesson.module.css";
import "./greek-root-preview.css";

import { PHASES, TITLES, CUES, reviewPresentation } from "./greek-root-review-presentation";

/** Review renderer only. This presentation boundary grants no canonical or release authority. */
export function GreekRootLessonPreview({ content, reviewTools }: { content: GreekRootReviewContent; reviewTools?: ReactNode }) {
  return <GreekRootLessonReviewRun key={content.id} content={content} reviewTools={reviewTools} />;
}

function GreekRootLessonReviewRun({ content, reviewTools }: { content: GreekRootReviewContent; reviewTools?: ReactNode }) {
  const { WORDS, FAMILIES, TEACHING } = useMemo(() => reviewPresentation(content), [content]);
  const [stage, setStage] = useState(0);
  const [index, setIndex] = useState(0);
  const [family, setFamily] = useState(0);
  const [familySnapshots, setFamilySnapshots] = useState<Record<string, OrderedBuildSnapshot>>({});
  const [forgeProgress, setForgeProgress] = useState<Record<string, GreekForgeProgress>>({});
  const [archeryProgress, setArcheryProgress] = useState<UntimedRoundProgress | undefined>();
  const [muted, setMuted] = useState(false);
  const [cuts, setCuts] = useState<Record<string, number[]>>({});
  const [misses, setMisses] = useState<Record<string, number>>({});
  const [trial, setTrial] = useState<"cover" | "dictate" | "reflect" | "done">("cover");
  const [coverAttempts, setCoverAttempts] = useState<Record<string, string>>({});
  const [sentenceValues, setSentenceValues] = useState<Record<string, string>>({});
  const [sentenceAttempts, setSentenceAttempts] = useState<Record<string, string>>({});
  const [reflection, setReflection] = useState("");
  const word = WORDS[index];
  const reflectionModel = latinRootReflectionModel(FAMILIES.flatMap(entry => entry.words), coverAttempts, sentenceAttempts);
  function navigate(next: number) { setStage(next); setIndex(0); }
  function nextWord(nextStage: number) { if (index + 1 < WORDS.length) setIndex(value => value + 1); else navigate(nextStage); }
  const rootRange = word.targetFamilyComponent.displayRange;
  const requiredCuts = [rootRange.start > 0 ? rootRange.start : null, rootRange.end < word.word.length ? rootRange.end : null].filter((point): point is number => point !== null);
  const selectedCuts = cuts[word.id] ?? [];
  const isolated = requiredCuts.every(point => selectedCuts.includes(point));
  const beat: GuideBeatV1 = { id: `greek-${stage}`, activityId: `greek-${stage}`, state: stage === 6 ? trial === "reflect" ? "reflect" : "guideSilent" : "focus", say: stage === 6 && trial === "reflect" ? "Think about how the roots helped you understand and spell your words." : CUES[stage], goal: CUES[stage], waitFor: "the activity to finish", onComplete: "Continue your Greek word journey." };
  const archeryWords = WORDS.flatMap(entry => entry.apollo.options.map(option => ({ word: option.text, feedbackReason: entry.definition })));
  return <main className="greek-preview brand-shell">
    <div className="greek-preview-layout">
      <details className="greek-preview-settings brand-card px-3 py-2"><summary className="font-bold">Greek Roots · component preview settings</summary><div className="grid gap-3 py-3"><p>Local review fixture. These activities import the existing ADLE components. No learner evidence, dictionary changes or rewards are saved. Spelling choices are samples for this preview.</p><label>Review stage <select className="brand-input" aria-label="Review stage" value={stage} onChange={event => navigate(Number(event.target.value))}>{TITLES.map((title, phase) => <option key={title} value={phase}>{phase + 1}. {title}</option>)}</select></label>{[2, 4].includes(stage) ? <label>Review word <select className="brand-input" aria-label="Review word" value={index} onChange={event => setIndex(Number(event.target.value))}>{WORDS.map((entry, at) => <option key={entry.id} value={at}>{entry.word}</option>)}</select></label> : null}<PreviewThemeControl />{reviewTools}</div></details>
      <WordLabScene beat={beat} phase={stage} phases={PHASES} phaseCues={CUES} muted={muted} onMutedChange={setMuted} silent={stage === 6 && (trial === "cover" || trial === "dictate")} guidePortrait={{ src: "/adle/greek-roots/adie-gold-laurel.svg", alt: "ADIE wearing a gold laurel wreath" }} className={`greek-root-scene greek-stage-${stage}`}>
        {stage !== 0 && stage !== 3 && stage !== 5 ? <h1 className="greek-stage-title">{TITLES[stage]}</h1> : null}
        {stage === 0 ? <TeachingPages config={TEACHING} includeMeetWords onComplete={() => navigate(1)} completionLabel="Explore Athena’s tree" /> : null}
        {stage === 1 ? <LatinRootFamilyTree appearance="olive" showPartMeanings key={family} family={FAMILIES[family]} familyIndex={family} familyCount={FAMILIES.length} initialSnapshot={familySnapshots[FAMILIES[family].id]} deviceAudioOnly muted={muted} onProgress={snapshot => setFamilySnapshots(previous => ({ ...previous, [FAMILIES[family].id]: snapshot }))} onBack={family > 0 ? () => setFamily(value => value - 1) : undefined} continueLabel={family === 0 ? "Explore the GEO family" : "Continue to Javelin Throw"} onNext={() => family + 1 < FAMILIES.length ? setFamily(value => value + 1) : navigate(2)} /> : null}
        {stage === 2 ? <SplitHandle tool="javelin" hideInlineGuide componentMeanings={word.parts.map(part => part.gloss)} key={word.id} word={word.word} components={word.parts.map(part => part.surfaceText)} splitPoints={requiredCuts} selectedBoundaries={selectedCuts} isolatedComponentIndex={word.parts.findIndex(part => part.id === word.targetFamilyComponent.partId)} misses={misses[word.id] ?? 0} correct={isolated} muted={muted} prompt={`Throw the javelin to sever the root word meaning: ${word.familyId === "bio" ? "life" : "Earth"}.`} correctHeading={`You isolated ${word.familyId.toUpperCase()}!`} correctExplanation="The other parts move aside, leaving the family root." continueLabel={index + 1 < WORDS.length ? "Throw at the next word" : "Continue to Discus Throw"} onSelectedBoundariesChange={value => setCuts(previous => ({ ...previous, [word.id]: value }))} onMiss={value => setMisses(previous => ({ ...previous, [word.id]: value }))} onCorrect={() => undefined} onContinue={() => nextWord(3)} /> : null}
        {stage === 3 ? <MeaningConnectionActivity appearance="discus" title="Discus Throw" continueLabel="Continue to the Forge" targets={WORDS.map(entry => ({ canonicalWordId: entry.id, word: entry.word, definition: entry.definition }))} muted={muted} onComplete={() => navigate(4)} /> : null}
        {stage === 4 ? <Forge key={word.id} word={word} words={WORDS} muted={muted} initialProgress={forgeProgress[word.id]} onProgress={progress => setForgeProgress(previous => ({ ...previous, [word.id]: progress }))} onNext={() => nextWord(5)} /> : null}
        {stage === 5 ? <BalloonPop appearance="archery" untimed muted={muted} words={archeryWords} prompts={WORDS.map(entry => ({ id: entry.id, choiceIds: entry.apollo.options.map(option => option.id ?? ""), sentence: "Choose the correctly spelt word.", answer: entry.word, choices: entry.apollo.options.map(option => option.text) }))} initialBest={0} roundProgress={WORDS.every(entry => entry.apollo.options.every(option => Boolean(option.id))) ? { contentId: content.id, initialProgress: archeryProgress, onProgress: setArcheryProgress } : undefined} onFinish={score => score} onContinue={() => navigate(6)} /> : null}
        {stage === 6 && trial === "cover" ? <CoverShutter key={`cover-${word.id}`} word={word.word} components={word.parts.map(part => part.surfaceText)} splitPoints={word.parts.slice(0, -1).map(part => part.displayRange.end)} muted={muted} initialAttempt={coverAttempts[word.id]} initialState={Object.hasOwn(coverAttempts, word.id) ? "check" : "look"} stepLabel={`Word ${index + 1} of ${WORDS.length}`} onComplete={attempt => setCoverAttempts(previous => Object.hasOwn(previous, word.id) ? previous : { ...previous, [word.id]: attempt })} onContinue={() => { if (index + 1 < WORDS.length) setIndex(value => value + 1); else { setIndex(0); setTrial("dictate"); } }} /> : null}
        {stage === 6 && trial === "dictate" ? <SentenceDictation key={`sentence-${word.id}`} audioText={word.sentence} correctSentence={word.sentence} deviceAudioOnly deviceSpeechRequired value={sentenceValues[word.id] ?? ""} checked={Object.hasOwn(sentenceAttempts, word.id)} stepLabel={`Sentence ${index + 1} of ${WORDS.length}`} muted={muted} onValueChange={value => setSentenceValues(previous => ({ ...previous, [word.id]: value }))} onCheck={() => setSentenceAttempts(previous => Object.hasOwn(previous, word.id) ? previous : { ...previous, [word.id]: sentenceValues[word.id] ?? "" })} onContinue={() => { if (index + 1 < WORDS.length) setIndex(value => value + 1); else setTrial("reflect"); }} /> : null}
        {stage === 6 && trial === "reflect" ? <section className={`${lessonStyles.lesson} greek-review-shell`} aria-label="Lesson reflection"><section className={`${lessonStyles.assessment} ${lessonStyles.reflectionSurface}`}><LessonReflection autoFocus={false} mistakes={reflectionModel.mistakes} highlightDifferences prompt="What helped you spell these Greek-root words?" response={reflection} onResponseChange={setReflection} completionLabel="Finish the Trial" sentenceComparisons={reflectionModel.sentenceComparisons} onComplete={() => setTrial("done")} /></section></section> : null}
        {stage === 6 && trial === "done" ? <section className="greek-crown-finish"><div aria-hidden="true">♔</div><h2>You completed the Trial of Olympus!</h2><p>You explored, built and reflected on your words.</p><p>Local preview complete.</p><button className="brand-secondary-btn" onClick={() => { setStage(0); setIndex(0); setFamily(0); setFamilySnapshots({}); setForgeProgress({}); setArcheryProgress(undefined); setCuts({}); setMisses({}); setTrial("cover"); setCoverAttempts({}); setSentenceAttempts({}); setSentenceValues({}); setReflection(""); }}>Try the preview again</button></section> : null}
      </WordLabScene>
    </div>
  </main>;
}
