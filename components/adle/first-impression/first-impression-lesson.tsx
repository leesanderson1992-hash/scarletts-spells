"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  CanonicalActivityBlockedState,
  CanonicalActivityRenderer,
  createCanonicalActivityBinding,
  type CanonicalActivityBinding,
  type CanonicalActivityNavigation,
  validateCanonicalActivitySequence,
} from "@/components/adle/activities/canonical-renderer-registry";
import type { GuideBeatV1 } from "@/lib/adle/morphology/payload";
import { LessonFooterContext } from "./lesson-footer";
import { WordLabScene } from "@/components/adle/morphology/word-lab-scene";
import type { TeachingPagesConfig } from "./teaching-pages";

export type FirstImpressionFixedStage = "teaching" | "cover" | "dictation" | "reflection";
export type FirstImpressionStageId = FirstImpressionFixedStage | `activity:${string}`;

export type FirstImpressionActivityNavigation = CanonicalActivityNavigation;

export interface FirstImpressionConfiguredActivity {
  guide?: {cue:string;say:string;narration:string};
  id: string;
  type: string;
  label: string;
  layout?: "standard" | "immersive";
  sceneClassName?: string;
  binding?: CanonicalActivityBinding;
  render?: (navigation: FirstImpressionActivityNavigation) => ReactNode;
}

export interface FirstImpressionSceneConfig {
  beat: GuideBeatV1;
  muted: boolean;
  onMutedChange: (muted: boolean) => void;
  silent?: boolean;
  help?: string;
  onHelp?: () => void;
  guideName?: string;
}

export function FirstImpressionLesson(props: {
  teaching: TeachingPagesConfig;
  activities: readonly FirstImpressionConfiguredActivity[];
  initialStageId: FirstImpressionStageId;
  initialTeachingPageIndex?: number;
  onStageChange: (stageId: FirstImpressionStageId) => void;
  onTeachingPageChange?: (pageIndex: number) => void;
  coverActivity?: CanonicalActivityBinding;
  dictationActivity?: CanonicalActivityBinding;
  reflectionActivity?: CanonicalActivityBinding;
  renderCover?: (navigation: FirstImpressionActivityNavigation) => ReactNode;
  renderDictation?: (navigation: FirstImpressionActivityNavigation) => ReactNode;
  renderReflection?: (navigation: FirstImpressionActivityNavigation) => ReactNode;
  includeReflection?: boolean;
  onComplete?: () => void;
  scene: FirstImpressionSceneConfig;
  sceneClassName?: string;
  persistentNavigation?: boolean;
}) {
  const [footerTarget,setFooterTarget]=useState<HTMLDivElement|null>(null);
  const sceneRef=useRef<HTMLDivElement>(null);
  const onStageChange = props.onStageChange;
  const onComplete = props.onComplete;
  const [stageId, setStageId] = useState<FirstImpressionStageId>(props.initialStageId);
  const [returnStageId, setReturnStageId] = useState<FirstImpressionStageId | null>(null);
  const sequence = useMemo<FirstImpressionStageId[]>(() => [
    "teaching",
    ...props.activities.map((activity) => `activity:${activity.id}` as const),
    "cover",
    "dictation",
    ...(props.includeReflection === false ? [] : ["reflection" as const]),
  ], [props.activities, props.includeReflection]);
  const stageIndex = Math.max(0, sequence.indexOf(stageId));
  const phases = useMemo(() => ["Learn", ...props.activities.map((activity) => activity.label), "Cover", "Dictate", ...(props.includeReflection === false ? [] : ["Reflect"])], [props.activities, props.includeReflection]);
  const phaseCues = useMemo(() => ["Read the teaching pages", ...props.activities.map((activity) => activity.label), "Study, cover, spell, compare", "Write what you hear", ...(props.includeReflection === false ? [] : ["Think about today’s learning"])], [props.activities, props.includeReflection]);

  const go = useCallback((nextStageId: FirstImpressionStageId) => {
    setStageId(nextStageId);
    onStageChange(nextStageId);
  }, [onStageChange]);

  const completeStage = useCallback(() => {
    const currentIndex = sequence.indexOf(stageId);
    const next = sequence[Math.min(currentIndex + 1, sequence.length - 1)] ?? stageId;
    if (next !== stageId) go(next);
    else onComplete?.();
  }, [go, sequence, stageId, onComplete]);

  const rereadTeaching = useCallback(() => {
    if (stageId === "teaching") return;
    setReturnStageId(stageId);
    setStageId("teaching");
  }, [stageId]);

  const navigation = useMemo<FirstImpressionActivityNavigation>(() => ({ complete: completeStage, rereadTeaching }), [completeStage, rereadTeaching]);
  const teachingActivity = createCanonicalActivityBinding({
    id: "teaching",
    concept: "INTRODUCTION",
    mode: "teaching_page",
    contractVersion: 1,
    label: "Teaching",
    createProps: () => ({
      config: props.teaching,
      muted: props.scene.muted,
      initialPageIndex: props.initialTeachingPageIndex,
      onPageChange: props.onTeachingPageChange,
      completionLabel: returnStageId ? "Return to the activity" : undefined,
      onComplete: () => {
        if (returnStageId) {
          const destination = returnStageId;
          setReturnStageId(null);
          setStageId(destination);
          return;
        }
        completeStage();
      },
    }),
  });
  const validationFailures = validateCanonicalActivitySequence([
    teachingActivity,
    ...props.activities.flatMap((candidate) => candidate.binding ? [candidate.binding] : []),
    ...(props.coverActivity ? [props.coverActivity] : []),
    ...(props.dictationActivity ? [props.dictationActivity] : []),
    ...(props.reflectionActivity ? [props.reflectionActivity] : []),
  ]);

  const activity = stageId.startsWith("activity:")
    ? props.activities.find((candidate) => `activity:${candidate.id}` === stageId)
    : undefined;
  const content = stageId === "teaching" ? <CanonicalActivityRenderer binding={teachingActivity} navigation={navigation} />
    : activity?.binding ? <CanonicalActivityRenderer binding={activity.binding} navigation={navigation} />
    : activity?.render ? activity.render(navigation)
      : stageId === "cover" && props.coverActivity ? <CanonicalActivityRenderer binding={props.coverActivity} navigation={navigation} />
        : stageId === "cover" && props.renderCover ? props.renderCover(navigation)
          : stageId === "dictation" && props.dictationActivity ? <CanonicalActivityRenderer binding={props.dictationActivity} navigation={navigation} />
            : stageId === "dictation" && props.renderDictation ? props.renderDictation(navigation)
              : props.reflectionActivity ? <CanonicalActivityRenderer binding={props.reflectionActivity} navigation={navigation} />
                : props.renderReflection?.(navigation);

  const resetKey = stageId + ":" + (activity?.binding?.renderKey ?? (stageId === "cover" ? props.coverActivity?.renderKey : stageId === "dictation" ? props.dictationActivity?.renderKey : ""));
  useEffect(() => {
    if (!props.persistentNavigation) return;
    sceneRef.current?.querySelectorAll<HTMLElement>(".word-lab-task, .word-lab-workspace").forEach(element => element.scrollTo({top:0,left:0}));
  }, [resetKey, props.persistentNavigation]);
  if (validationFailures.length > 0) return <CanonicalActivityBlockedState failure={validationFailures[0]} />;
  if (activity?.layout === "immersive") return <main className="adle-presentation homophone-immersive-stage" data-lesson-layout="immersive">{content}</main>;

  return (
    <LessonFooterContext.Provider value={props.persistentNavigation && stageId === "teaching" ? footerTarget : null}><div ref={sceneRef} className={props.persistentNavigation ? "lesson-with-footer" : "contents"}><WordLabScene
      footer={props.persistentNavigation && stageId === "teaching" ? <nav className="lesson-navigation-bar" aria-label="Lesson navigation">
        {stageId !== "teaching" ? <button type="button" className="brand-secondary-btn" onClick={rereadTeaching}>Teaching pages</button> : null}
        <div ref={setFooterTarget} className="lesson-navigation-slot" data-lesson-footer-slot />
      </nav> : undefined}
      className={[props.sceneClassName, activity?.sceneClassName].filter(Boolean).join(" ")}
      beat={activity?.guide ? {...props.scene.beat,say:activity.guide.say,narration:activity.guide.narration} : props.scene.beat}
      phase={stageIndex}
      muted={props.scene.muted}
      onMutedChange={props.scene.onMutedChange}
      silent={props.scene.silent}
      help={props.scene.help}
      onHelp={props.scene.onHelp}
      guideName={props.scene.guideName}
      phases={phases}
      phaseCues={activity?.guide ? phaseCues.map((cue,index)=>index===stageIndex?activity.guide!.cue:cue) : phaseCues}
      toolbar={stageId === "teaching" ? null : (
        <button type="button" onClick={rereadTeaching} className="min-h-11 rounded-full border border-cyan-100/30 bg-slate-950/60 px-4 text-sm font-bold text-cyan-50">
          Reread lesson pages
        </button>
      )}
    >
      {content}
    </WordLabScene></div></LessonFooterContext.Provider>
  );
}
