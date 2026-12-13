"use client";
import { LessonFooterAction } from "@/components/adle/first-impression/lesson-footer";

import { LessonGuideFeedback } from "../../morphology/lesson-guide-feedback";

import { ApprovedPartsMeaning } from "../../morphology/approved-parts-meaning";
import type { MorphologyPartsMeaning } from "@/lib/adle/morphology/payload";
import { TeachingSoundButton } from "./teaching-sound-button";
import type { TeachingSoundKey } from "@/lib/adle/teaching-sounds";
import { definitionBuildQuestion } from "@/lib/adle/lesson-activity-copy";

import { useState, type ReactNode } from "react";
import { AnimatedSpellingChange } from "./spelling-transformation-reveal";

import {
  SnapRail,
  type RailTile,
  type SnapRailJoinKind,
  type SnapRailProgress,
} from "./snap-rail";

export interface DefinitionWordBuilderProps {
  targetId: string;
  stepLabel?: string;
  definition: string;
  tiles: RailTile[];
  expectedIds: string[];
  joins?: readonly SnapRailJoinKind[];
  fixedTiles?: RailTile[];
  followingTiles?: RailTile[];
  fixedTilesLabel?: string;
  partsMeaning?: MorphologyPartsMeaning;
  fixedTilesPosition?: "before" | "after";
  endingChoice?: { baseLabel?: string; base: string; ending: string; result: string; splitPoint: number; explanation: string };
  baseTransformation?: { base: string; stem: string; ending: string; result: string; explanation: string };
  label: string;
  wordSum: string;
  resultingMeaning: string;
  spellingRule?: string;
  spellingRuleSound?: TeachingSoundKey;
  continueLabel: string;
  muted?: boolean;
  feedbackIcons?: boolean;
  initialProgress?: SnapRailProgress;
  renderIncorrectFeedback?: (ids: string[], missCount: number) => ReactNode;
  onProgress?: (progress: SnapRailProgress) => void;
  onBuilt?: (word: string) => void;
  onContinue: () => void;
}

export function DefinitionWordBuilder(props: DefinitionWordBuilderProps) {
  const [completedWord, setCompletedWord] = useState<string | null>(() => props.initialProgress?.completed ? "restored" : null);
  const [missCount, setMissCount] = useState(0);
  const [feedback, setFeedback] = useState<ReactNode>(null);
  const change = props.baseTransformation;
  const fixedTiles = completedWord && change ? props.fixedTiles?.map(tile => ({ ...tile,
    text: tile.text === change.base ? change.stem : tile.text })) : props.fixedTiles;
  return <section className="grid gap-5 text-center" data-definition-word-builder={props.targetId}>
    {props.stepLabel ? <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">{props.stepLabel}</p> : null}
    <h2 className="text-3xl font-black text-white">{definitionBuildQuestion(props.definition)}</h2>
    {props.endingChoice ? <div className="grid gap-2" data-spelling-ending-choice={props.endingChoice.result}>
      <p className="text-sm font-bold text-cyan-100">{props.endingChoice.baseLabel ?? props.fixedTilesLabel ?? "Base word"}</p>
      {props.partsMeaning && props.fixedTiles?.map(tile => tile.text).join("") === props.endingChoice.base ?
        <div className="flex flex-wrap justify-center gap-3" aria-label="Parts before the suffix">{props.fixedTiles.map(tile =>
          <span key={tile.id} data-predecessor-part-role={tile.role} className={"rounded-2xl px-5 py-3 text-2xl font-black " +
            (tile.role === "prefix" ? "bg-rose-100 text-rose-950" : tile.role === "connector" ? "bg-violet-100 text-violet-950" : tile.role === "suffix" ? "bg-cyan-100 text-cyan-950" : "bg-amber-100 text-amber-950")}>{tile.text}</span>
        )}</div> : <p className="mx-auto rounded-2xl bg-amber-100 px-5 py-3 text-2xl font-black text-amber-950">{props.endingChoice.base}</p>}
      <p className="font-semibold text-cyan-100">Choose the spelling ending for the new word.</p>
    </div> : null}
    {props.fixedTilesLabel && !props.endingChoice ? <p className="text-sm font-bold text-cyan-100">{props.fixedTilesLabel}</p> : null}
    <SnapRail
      feedbackIcons={props.feedbackIcons}
      tiles={props.tiles}
      expectedIds={props.expectedIds}
      joins={props.joins}
      fixedTiles={props.endingChoice ? undefined : fixedTiles}
      fixedTilesPosition={props.fixedTilesPosition}
      followingTiles={props.followingTiles}
      checkMode="manual"
      label={props.endingChoice ? `Choose the spelling ending for the word made from ${props.endingChoice.base}` : props.label}
      successAnnouncement={props.endingChoice ? `The ending -${props.endingChoice.ending} is correct.` : undefined}
      muted={props.muted}
      initialProgress={props.initialProgress}
      onProgress={props.onProgress}
      onComplete={(word) => {
        const result = props.endingChoice?.result ?? props.baseTransformation?.result ?? word;
        setCompletedWord(result);
        setFeedback(null);
        props.onBuilt?.(result);
      }}
      onInvalid={(ids) => {
        const nextMissCount = missCount + 1;
        setMissCount(nextMissCount);
        setFeedback(props.renderIncorrectFeedback?.(ids, nextMissCount) ?? "That word is not ready yet. Move the parts and check again.");
      }}
    />
    {completedWord && props.baseTransformation ? <AnimatedSpellingChange transformation={props.baseTransformation} direction="build" transformationOnly /> : null}
    <LessonGuideFeedback className="min-h-6 text-center font-semibold text-cyan-100">{feedback}</LessonGuideFeedback>
    {completedWord ? <section className="grid gap-3 rounded-3xl border border-emerald-300/40 bg-emerald-100/10 p-5 text-left" aria-label="Completed word and meaning">
      <div>
        <p className="text-xs font-black uppercase tracking-[.16em] text-emerald-200">Completed word sum</p>
        <p className="mt-1 text-xl font-black text-white">{props.wordSum}</p>
        {props.endingChoice ? <div className="mt-2 grid gap-1" aria-label={`Spelling ending in ${props.endingChoice.result}`}>
          <p className="text-xs font-black uppercase tracking-[.16em] text-emerald-200">Spelling ending</p>
          <p className="text-xl font-black"><span>{props.endingChoice.result.slice(0, props.endingChoice.splitPoint)}</span><span className="rounded bg-cyan-100 px-1 text-cyan-950">{props.endingChoice.ending}</span></p>
          <p className="font-semibold">{props.endingChoice.explanation}</p>
        </div> : null}
      </div>
      <div>
        <p className="text-xs font-black uppercase tracking-[.16em] text-emerald-200">Meaning</p>
        <p className="mt-1 text-lg font-semibold text-emerald-50">{props.resultingMeaning}</p>
      </div>
      {props.partsMeaning ? <ApprovedPartsMeaning value={props.partsMeaning} showExplanation /> : null}
      {props.spellingRule || change ? <div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-200">Spelling rule</p>
        <p className="mt-1 text-lg font-semibold text-emerald-50">{props.spellingRule ?? change?.explanation}{props.spellingRuleSound ? <> <TeachingSoundButton sound={props.spellingRuleSound} /></> : null}</p></div> : null}
      <LessonFooterAction><button type="button" onClick={props.onContinue} className="mt-1 min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950">{props.continueLabel}</button></LessonFooterAction>
    </section> : null}
  </section>;
}
