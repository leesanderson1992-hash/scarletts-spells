"use client";
import dynamic from "next/dynamic";
import { unstable_rethrow } from "next/navigation";
import activityLayout from "./morphology-activity-layout.module.css";
import type { GreekForgeProgress } from "@/lib/adle/morphology/greek-activity-progress";
import { AnswerFeedback } from "@/components/adle/activities/shared/answer-feedback";
import { LessonFooterAction } from "@/components/adle/first-impression/lesson-footer";

import { MeaningConnectionActivity } from "./meaning-connection-activity";
import { nextDiscoveryIndex, discoveryMeaningMatchTargets } from "@/lib/adle/morphology/discovery-meaning-match";
import { suffixTargetParts } from "@/lib/adle/morphology/suffix-target";

import { LessonGuideFeedback } from "./lesson-guide-feedback";
import { cianBuildTransformation, cianSpellingEnding } from "@/lib/adle/morphology/cian-activity-presentation";
import { ionBuildTransformation, ionSpellingEnding } from "@/lib/adle/morphology/ion-activity-presentation";
import { agentBuildTransformation } from "@/lib/adle/morphology/agent-activity-presentation";
import { antEntBuildTransformation } from "@/lib/adle/morphology/ant-ent-activity-presentation";
import { ationBuildTransformation, canonicalAtionActivityMeaning } from "@/lib/adle/morphology/ation-activity-presentation";

import { ablyBuildTransformation, ablySpellingEnding } from "@/lib/adle/morphology/ably-activity-presentation";

import { ableIbleBuildTransformation, ableIbleSpellingRule } from "@/lib/adle/morphology/able-ible-activity-presentation";
import { ousBuildTransformation, ousSpellingRule, ousSpellingEnding, ousBuildEnding, morphologyActivitySplitPoints } from "@/lib/adle/morphology/ous-activity-presentation";
import { lyBuildTransformation, lySpellingRule } from "@/lib/adle/morphology/ly-activity-presentation";

import { ityBuildTransformation } from "@/lib/adle/morphology/ity-activity-presentation";

import { LESSON_ACTIVITY_COPY } from "@/lib/adle/lesson-activity-copy";
import { nessBuildTransformation } from "@/lib/adle/morphology/ness-activity-presentation";

import { cloneElement, useEffect, useMemo, useState, type ReactElement } from "react";
import { completeAdleLessonPartAction } from "@/app/learn/week/adle/actions";
import type { LessonReflectionProps, LessonReflectionSpecialistRecap } from "@/components/adle/activities/lesson-reflection";
import { createCanonicalActivityBinding, type CanonicalActivityBinding } from "@/components/adle/activities/canonical-renderer-registry";
import {
  FirstImpressionLesson,
  type FirstImpressionActivityNavigation,
  type FirstImpressionConfiguredActivity,
  type FirstImpressionStageId,
} from "@/components/adle/first-impression/first-impression-lesson";
import { SplitHandle } from "@/components/adle/activities/shared/split-handle";
import type { SplitHandleProps } from "@/components/adle/activities/shared/split-handle";
import type { RailTile } from "@/components/adle/activities/shared/snap-rail";
import { deterministicOrderedBuildOrder } from "@/components/adle/activities/shared/ordered-build-engine";
import { playInteractionSound } from "@/components/adle/activities/shared/sound";
import type { AdleSessionItem } from "@/lib/adle/loaders/daily-plan-surface";
import {
  morphologyResumeKey,
  normaliseMorphologyLessonResume,
  readMorphologyResume,
  writeMorphologyResume,
  type MorphologyLessonResumeState,
  type MorphologyLessonStage,
} from "@/lib/adle/morphology/resume";
import {
  extractAuthoredTargetToken,
  type MorphologyLessonPayloadV1,
  type MorphologyWordSnapshot,
  type MorphologyPartsMeaning,
  type PrefixCleaverFeedbackPolicyV1,
} from "@/lib/adle/morphology/payload";
import { resolveMorphologyTeachingPages } from "@/lib/adle/morphology/morphology-teaching-pages";
import { suffixTeachingPresentation } from "@/lib/adle/morphology/suffix-teaching-presentation";
import { nessActivityMeaning } from "@/lib/adle/morphology/ness-activity-presentation";
import { mentActivityMeaning, mentBuildTransformation } from "@/lib/adle/morphology/ment-activity-presentation";
import { alBuildTransformation } from "@/lib/adle/morphology/al-activity-presentation";
import { yBuildTransformation } from "@/lib/adle/morphology/y-activity-presentation";
import { fulLessBuildTransformation } from "@/lib/adle/morphology/ful-less-activity-presentation";
import { morphologyMeaningSortItems } from "@/lib/adle/morphology/meaning-sort-items";
import {
  analyseDictationSentence,
  type DictationContextSlip,
} from "@/lib/adle/morphology/dictation-context";
import { normaliseSessionWord } from "@/lib/adle/session-correctness";
import {
  governedAffixForms,
  lessonReflectionSentenceComparison,
  lessonReflectionPrompt,
  type LessonReflectionContextRecap,
  type NormalizedLessonReflectionMistake,
  type NormalizedLessonReflectionSentenceComparison,
} from "@/lib/adle/lesson-reflection";
import { PrefixTeachingCards, SelectedPrefixFeedback } from "./prefix-teaching-cards";

const MeaningForgeDiscovery = dynamic(() => import("./meaning-forge-discovery").then(module => module.MeaningForgeDiscovery), { loading: () => <p>Preparing the Forge…</p> });

type Stage = MorphologyLessonStage;
type LessonState = MorphologyLessonResumeState;
const INITIAL: LessonState = {
  stage: "learn",
  introIndex: 0,
  discoverIndex: 0,
  discoverAddedPrefix: false,
  splitMisses: 0,
  splitCorrect: false,
  splitIndex: 0,
  matchComplete: false,
  buildIndex: 0,
  controlledIndex: 0,
  dictationIndex: 0,
  controlledAttempts: {},
  controlledChecked: {},
  sentenceAttempts: {},
  checkedSentence: false,
  guidedBindings: [],
  muted: false,
  helpLevel: 0,
  reflectionText: "",
};

function attemptsJson(entries: Record<string, string>): string {
  return JSON.stringify(
    Object.entries(entries).map(([key, attemptText]) => ({ key, attemptText })),
  );
}
function bindingItem(
  items: readonly AdleSessionItem[],
  binding: string,
): AdleSessionItem | undefined {
  return items.find(
    (item) =>
      item.promptData.pilotActivityId === binding ||
      item.promptData.dynamicPrefixActivityId === binding ||
      item.promptData.dynamicAffixActivityId === binding,
  );
}

export function MorphologyGuidedLesson(props: {
  childId: string;
  assignmentId: string;
  items: AdleSessionItem[];
  payload: MorphologyLessonPayloadV1;
  durableResumeState?: unknown;
  onDurableResumeStateChange?: (state: unknown) => void;
  onPreviewComplete?: (reflectionText: string) => void;
  onBeforeFinish?: () => Promise<void>;
  onFinishFailed?: () => void;
}) {
  const onDurableResumeStateChange = props.onDurableResumeStateChange;
  const [state, setState] = useState<LessonState>(INITIAL);
  const [hydrated, setHydrated] = useState(false);
  const key = morphologyResumeKey(
    props.assignmentId,
    props.payload.contentVersion,
  );
  const guidedBindings = useMemo(
    () =>
      props.payload.activities.flatMap((activity) =>
        activity.evidenceMode === "guided_completion"
          ? activity.assignmentBindings
          : [],
      ),
    [props.payload.activities],
  );
  useEffect(() => {
    // Resume restoration must also run when a lesson reloads in a background
    // tab; requestAnimationFrame may be throttled indefinitely there.
    const timer = window.setTimeout(() => {
      const restored = props.durableResumeState ?? readMorphologyResume<unknown>(
        key, props.payload.contentVersion,
      );
      const normalised = normaliseMorphologyLessonResume(
        restored,
        props.payload.words.lesson.map((word) => word.canonicalWordId),
        guidedBindings,
        {
          ...(props.payload.activities.some(activity => activity.discoveryPresentation === "forge_v1") ? { forgeWords: props.payload.words.lesson } : {}),
          introScreenCount: props.payload.activities.find((activity) => activity.type === "introduction")?.introScreens?.length,
          splitCount: props.payload.activities.find((activity) => activity.type === "strip_build")?.assignmentBindings.length,
          buildCount: props.payload.activities.find((activity) => activity.type === "prefix_choice")?.assignmentBindings.length,
        },
      );
      if (normalised) setState(normalised);
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    guidedBindings,
    key,
    props.payload.activities,
    props.payload.contentVersion,
    props.payload.words.lesson,
    props.durableResumeState,
  ]);
  useEffect(() => {
    if (hydrated) {
      writeMorphologyResume(key, props.payload.contentVersion, state);
      onDurableResumeStateChange?.(state);
    }
  }, [hydrated, key, onDurableResumeStateChange, props.payload.contentVersion, state]);
  const beat = useMemo(() => {
    if (state.stage === "learn")
      return (
        props.payload.guide.beats.filter(
          (candidate) => candidate.activityId === "introduction",
        )[state.introIndex] ?? props.payload.guide.beats[0]
      );
    if (state.stage === "discover")
      return (
        props.payload.guide.beats.filter(
          (candidate) => candidate.activityId === "discover",
        )[state.discoverIndex] ?? (props.payload.activities.some(activity => activity.discoveryPresentation === "forge_v1") ? props.payload.guide.beats.find(candidate => candidate.activityId === "discover") : undefined) ?? props.payload.guide.beats[0]
      );
    return (
      props.payload.guide.beats.find(
        (candidate) => candidate.activityId === activityId(state.stage),
      ) ?? props.payload.guide.beats[0]
    );
  }, [
    props.payload.guide.beats,
    props.payload.activities,
    state.discoverIndex,
    state.introIndex,
    state.stage,
  ]);
  const hasMeaningSort = props.payload.activities.some(
    (activity) => activity.type === "meaning_sort",
  );
  const meaningActivity = props.payload.activities.find((activity) => activity.type === "meaning_sort");
  const showMeaningOverview = meaningActivity?.meaningResultsPresentation !== "none";
  const buildActivity = props.payload.activities.find((activity) => activity.type === "prefix_choice")!;
  const definitionBuild = morphologyDefinitionBuild(props.payload, buildActivity, state.buildIndex);
  const dictationActivity = props.payload.activities.find(
    (activity) => activity.type === "sentence_dictation",
  )!;
  const dictationSentence = dictationActivity.sentences![state.dictationIndex];
  const update = (patch: Partial<LessonState>) =>
    setState((current) => ({ ...current, ...patch }));
  const completeBinding = (binding: string) =>
    update({
      guidedBindings: [...new Set([...state.guidedBindings, binding])],
    });
  const help =
    state.stage === "split" && state.splitMisses >= 2
      ? beat.onRepeatedMisconception
      : state.helpLevel === 0
        ? undefined
        : state.helpLevel === 1
          ? (beat.onHelpRequest ?? beat.onMisconception ?? beat.onSlip)
          : (beat.onRepeatedMisconception ??
            beat.onMisconception ??
            beat.onHelpRequest);
  if (!hydrated)
    return (
      <div className="brand-card rounded-3xl p-8 text-center text-sm text-[color:var(--mid)]">
        Preparing the Word Lab…
      </div>
    );
  const reflectionActivity = props.payload.activities.find((activity) => activity.type === "reflection")!;
  const prefixCards = reflectionActivity.teachingCards;
  const reflectionModel = morphologyLessonReflectionModel(props.payload, state);
  const specialistRecaps: LessonReflectionSpecialistRecap[] = [
    ...(prefixCards?.length ? [{
      id: "governed-prefix-teaching",
      heading: "Today we studied:",
      content: <PrefixTeachingCards cards={prefixCards} compact />,
      position: "before_mistakes" as const,
    }] : []),
  ];
  const forgeDiscovery = props.payload.activities.some(activity => activity.discoveryPresentation === "forge_v1");
  const isDia = props.payload.microSkillId === "D4_MOR_PREFIXES_DIA";
  const withActivityIntroduction = (binding: CanonicalActivityBinding, title: string, introduction: string): CanonicalActivityBinding => isDia ? {
    ...binding,
    wrap: (activity) => <section className={activityLayout.activity}>
      <header className={activityLayout.introduction}><h2>{title}</h2><p>{introduction}</p></header>
      {binding.wrap ? binding.wrap(activity) : activity}
    </section>,
  } : binding;
  const activities: FirstImpressionConfiguredActivity[] = [
    {
      id: "discover", type: "DISCOVER", label: forgeDiscovery ? "Forge" : "Discover",
      binding: createCanonicalActivityBinding({
        id: "discover", label: forgeDiscovery ? "Forge" : "Discover", concept: "MEANING_DISCOVERY",
        mode: props.payload.words.anchor.affixPosition === "after" ? "suffix" : "prefix", contractVersion: 1,
        renderKey: String(state.discoverIndex),
        createProps: ({ complete }) => ({
          payload: props.payload,
          index: state.discoverIndex,
          muted: state.muted,
          addedPrefix: state.discoverAddedPrefix,
          forgeProgress: state.discoveryForgeProgress,
          onForgeProgress: (wordId: string, progress: GreekForgeProgress) => update({ discoveryForgeProgress: { ...state.discoveryForgeProgress, [wordId]: progress }, ...(progress.retryPending ? { helpLevel: 0 } : {}) }),
          meaningConnected: state.discoveryMeaningConnected,
          meaningMisses: state.discoveryMeaningMisses,
          onMeaningProgress: (progress: { connected: string[]; misses: Record<string, number> }) => update({ discoveryMeaningConnected: progress.connected, discoveryMeaningMisses: progress.misses }),
          onAddPrefix: () => update({ discoverAddedPrefix: true }),
          onNext: () => {
            const next = forgeDiscovery ? (state.discoverIndex + 1 < props.payload.words.lesson.length ? state.discoverIndex + 1 : null)
              : nextDiscoveryIndex(props.payload.activities.find(candidate => candidate.type === "discovery")?.discoveryCards ?? [], state.discoverIndex);
            if (next !== null) update({ discoverIndex: next, discoverAddedPrefix: false, helpLevel: 0 });
            else { update({ discoverAddedPrefix: false, helpLevel: 0 }); complete(); }
          },
        }),
      }),
    },
    {
      id: "split", type: "SPLIT", label: "Split",
      binding: createCanonicalActivityBinding({
        id: "split", label: "Split", concept: "CLEAVER", mode: "find_boundaries", contractVersion: 1,
        renderKey: String(state.splitIndex),
        createProps: ({ complete }) => morphologySplitHandleProps({
          microSkillId: props.payload.microSkillId,
          word: props.payload.words.lesson.find((word) => word.canonicalWordId === (props.payload.activities.find((activity) => activity.type === "strip_build")?.wordIds?.[state.splitIndex] ?? props.payload.words.anchor.canonicalWordId)) ?? props.payload.words.anchor,
          misses: state.splitMisses,
          correct: state.splitCorrect,
          muted: state.muted,
          missMessage: beat.onSlip,
          repeatedMissMessage: beat.onRepeatedMisconception,
          feedbackPolicy: props.payload.activities.find((activity) => activity.type === "strip_build")?.cleaverFeedbackPolicy,
          continueLabel: state.splitIndex + 1 < (props.payload.activities.find((activity) => activity.type === "strip_build")?.assignmentBindings.length ?? 1) ? "Try another split" : hasMeaningSort ? "Continue to meanings" : "Build a word",
          onMiss: (splitMisses) => update({ splitMisses }),
          onCorrect: () => update({ splitCorrect: true }),
          onComplete: () => {
            completeBinding(props.payload.activities.find((activity) => activity.type === "strip_build")?.assignmentBindings[state.splitIndex] ?? "");
            const splitCount = props.payload.activities.find((activity) => activity.type === "strip_build")?.assignmentBindings.length ?? 1;
            if (state.splitIndex + 1 < splitCount) update({ splitIndex: state.splitIndex + 1, splitMisses: 0, splitCorrect: false, helpLevel: 0 });
            else complete();
          },
        }),
      }),
    },
    ...(hasMeaningSort ? [{
      id: "meaning", type: "MEANING_SORT", label: "Meaning",
      binding: createCanonicalActivityBinding({
        id: "meaning", label: "Meaning", concept: "MEANING_SORT",
        mode: meaningActivity?.meaningCheckKind === "prefix_form" ? "prefix_form" : "meaning", contractVersion: 1,
        createProps: ({ complete }: FirstImpressionActivityNavigation) => ({
          items: morphologyMeaningSortItems(props.payload, meaningActivity?.meaningCheckKind ?? "meaning"),
          bins: meaningBins(props.payload),
          title: isDia ? "Meaning Sort" : props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE" ? "What does -wise mean?" : undefined,
          showChoiceFeedback: props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE",
          successSound: props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE" ? "sparkle" : undefined,
          showBinDescriptions: props.payload.words.anchor.affixPosition !== "after",
          instruction: isDia ? "Read each word and think about its meaning. Choose the dia- meaning that fits: through or across, apart, or between." : props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE" ? "Read the word and choose what -wise means: a way or direction, or when thinking about something." : props.payload.words.anchor.affixPosition === "after" ? LESSON_ACTIVITY_COPY.suffixMeaning : meaningActivity?.meaningCheckKind === "prefix_form" ? LESSON_ACTIVITY_COPY.prefixForm : LESSON_ACTIVITY_COPY.prefixMeaning,
          muted: state.muted,
          initialComplete: state.matchComplete,
          showOverview: showMeaningOverview,
          completionCopy: meaningOverviewCopy(props.payload),
          incorrectMessage: beat.onMisconception,
          repeatedIncorrectMessage: beat.onRepeatedMisconception,
          renderIncorrectFeedback: meaningActivity?.teachingCards ? (selectedBin: { prefixText?: string }) => { const card = meaningActivity.teachingCards?.find((candidate) => candidate.text === selectedBin.prefixText); return card ? <SelectedPrefixFeedback card={card} /> : null; } : undefined,
          onComplete: () => { update({ guidedBindings: [...new Set([...state.guidedBindings, ...props.payload.words.lesson.map((word) => `guided-meaning-${word.canonicalWordId}`)])], matchComplete: true, helpLevel: 0 }); if (!showMeaningOverview) complete(); },
          onContinue: complete,
        }),
      }),
    }] : []),
    {
      id: "build", type: "BUILD", label: "Build",
      binding: createCanonicalActivityBinding({
        id: "build", label: "Build", concept: "WORD_ASSEMBLY", mode: "definition_word_builder", contractVersion: 1,
        renderKey: definitionBuild.targetId,
        createProps: ({ complete }) => ({
          ...definitionBuild,
          feedbackIcons: props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE",
          muted: state.muted,
          renderIncorrectFeedback: (ids: string[], misses: number) => definitionBuild.endingChoice
            ? misses >= 2 ? `The finished word ends in -${definitionBuild.endingChoice.ending}. Choose that spelling ending.` : "Check the ending spelling. Use the base word and the lesson’s spelling rules to help you."
            : morphologyDefinitionIncorrectFeedback(buildActivity, beat, definitionBuild.choiceById.get(ids[0]), definitionBuild.targetChoice, definitionBuild.baseWord, misses),
          onBuilt: () => completeBinding(buildActivity.assignmentBindings[state.buildIndex] ?? ""),
          onContinue: () => { const buildCount = buildActivity.assignmentBindings.length || 1; if (state.buildIndex + 1 < buildCount) update({ buildIndex: state.buildIndex + 1, helpLevel: 0 }); else complete(); },
        }),
      }),
    },
  ];
  const coverActivity = createCanonicalActivityBinding({
    id: "cover", label: "Cover", concept: "COVER_CHECK",
    mode: props.payload.activities.find((activity) => activity.type === "look_cover_write_check")?.coverClosePolicy ? "ratio_close_policy" : "component_marked",
    contractVersion: 1,
    renderKey: props.payload.words.lesson[state.controlledIndex].canonicalWordId,
    createProps: ({ complete }) => ({
      stepLabel: `Word to remember ${state.controlledIndex + 1} of ${props.payload.words.lesson.length}`,
      feedbackIcons: props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE",
      word: props.payload.words.lesson[state.controlledIndex].displayWord,
      splitPoints: morphologyActivitySplitPoints(props.payload.microSkillId, props.payload.words.lesson[state.controlledIndex]),
      initialAttempt: state.controlledAttempts[props.payload.words.lesson[state.controlledIndex].canonicalWordId] ?? "",
      initialState: state.controlledChecked[props.payload.words.lesson[state.controlledIndex].canonicalWordId] === true ? "check" : state.controlledAttempts[props.payload.words.lesson[state.controlledIndex].canonicalWordId] ? "write" : "look",
      muted: state.muted,
      closePolicy: props.payload.activities.find((activity) => activity.type === "look_cover_write_check")?.coverClosePolicy,
      onStateChange: (_: unknown, attempt: string) => { if (attempt) update({ controlledAttempts: { ...state.controlledAttempts, [props.payload.words.lesson[state.controlledIndex].canonicalWordId]: attempt } }); },
      onComplete: (attempt: string) => update({ controlledAttempts: { ...state.controlledAttempts, [props.payload.words.lesson[state.controlledIndex].canonicalWordId]: attempt }, controlledChecked: { ...state.controlledChecked, [props.payload.words.lesson[state.controlledIndex].canonicalWordId]: true } }),
      onContinue: () => state.controlledIndex < props.payload.words.lesson.length - 1 ? update({ controlledIndex: state.controlledIndex + 1, helpLevel: 0 }) : complete(),
    }),
  });
  const dictationBinding = createCanonicalActivityBinding({
    id: "dictation", label: "Dictate", concept: "DICTATION", mode: "target_token", contractVersion: 1,
    renderKey: dictationSentence.canonicalWordId,
    createProps: ({ complete }) => ({
      stepLabel: `Sentence ${state.dictationIndex + 1} of ${dictationActivity.sentences?.length ?? 0}`,
      audioText: dictationSentence.sentence,
      correctSentence: dictationSentence.sentence,
      feedbackIcons: props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE",
      feedbackTargetTokenIndex: dictationSentence.targetTokenIndex,
      value: state.sentenceAttempts[props.payload.words.lesson[state.dictationIndex].canonicalWordId] ?? "",
      checked: state.checkedSentence,
      muted: state.muted,
      onValueChange: (value: string) => { if (!state.checkedSentence) update({ sentenceAttempts: { ...state.sentenceAttempts, [props.payload.words.lesson[state.dictationIndex].canonicalWordId]: value } }); },
      onCheck: () => update({ checkedSentence: true }),
      continueLabel: state.dictationIndex < 3 ? "Next sentence" : "See what you discovered",
      onContinue: () => state.dictationIndex < (dictationActivity.sentences?.length ?? 1) - 1 ? update({ dictationIndex: state.dictationIndex + 1, checkedSentence: false }) : complete(),
    }),
  });
  const reflectionBinding = createCanonicalActivityBinding({
    id: "reflection", label: "Reflect", concept: "LESSON_REFLECTION", mode: "standard_lesson_reflection", contractVersion: 1,
    createProps: () => ({
      mistakes: reflectionModel.mistakes,
      sentenceComparisons: reflectionModel.sentenceComparisons,
      prompt: reflectionModel.prompt,
      response: state.reflectionText,
      onResponseChange: (reflectionText: string) => update({ reflectionText }),
      completionType: "submit",
      completionForm: "morphology-reflection-" + props.assignmentId,
      completionLabel: "Finish the Word Lab",
      contextRecap: reflectionModel.contextRecap,
      specialistRecaps,
    } satisfies LessonReflectionProps),
    wrap: (activity) => <MorphologyReflectionAdapter state={state} childId={props.childId} assignmentId={props.assignmentId} items={props.items} onPreviewComplete={props.onPreviewComplete} onBeforeFinish={props.onBeforeFinish} onFinishFailed={props.onFinishFailed}>{activity as ReactElement<Record<string, unknown>>}</MorphologyReflectionAdapter>,
  });
  return (
    <div className="contents">
      <FirstImpressionLesson
        sceneClassName={props.payload.microSkillId === "D4_MOR_PREFIXES_DIA" ? activityLayout.centred : undefined}
        persistentNavigation={props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE"}
        teaching={suffixTeachingPresentation(props.payload.microSkillId, resolveMorphologyTeachingPages(props.payload), props.payload.words.lesson)}
        activities={(isDia ? [...activities.filter(activity => activity.id === "build"), ...activities.filter(activity => activity.id !== "build")] : activities).map(activity => activity.id === "split" ? { ...activity, binding: withActivityIntroduction(activity.binding!, "Split the Word", "Look closely at the word. Find the boundaries between its meaningful parts, then split it into those parts.") }
          : activity.id === "build" ? { ...activity, binding: withActivityIntroduction(activity.binding!, "Build the Word", "Read the definition, then choose and arrange the word parts to build the word that matches.") } : activity)}
        initialStageId={morphologyShellStage(state.stage)}
        initialTeachingPageIndex={state.introIndex}
        onTeachingPageChange={(introIndex) => update({ introIndex })}
        onStageChange={(stageId) => update({ stage: morphologyResumeStage(stageId), ...(stageId === "cover" ? { controlledIndex: 0 } : {}), ...(stageId === "dictation" ? { dictationIndex: 0, checkedSentence: false } : {}), helpLevel: 0 })}
        scene={{ beat, muted: state.muted, onMutedChange: (muted) => update({ muted }), silent: state.stage === "dictation" || state.stage === "controlled", help, onHelp: () => update({ helpLevel: Math.min(2, state.helpLevel + 1) }), guideName: props.payload.guide.displayName }}
        coverActivity={withActivityIntroduction(coverActivity, "Look, Cover, Write, Check", "Look at the word and notice its parts. Cover it, write it from memory, then check your spelling.")}
        dictationActivity={withActivityIntroduction(dictationBinding, "Sentence Dictation", "Listen to the sentence, then write it. Use the word parts and spelling clues to help you check your work.")}
        reflectionActivity={withActivityIntroduction(reflectionBinding, "Reflect on Your Learning", "Think back over today’s words. Review your spelling and tell ADIE what helped you remember the parts and their meanings.")}
      />
    </div>
  );
}

function morphologyShellStage(stage: MorphologyLessonStage): FirstImpressionStageId {
  return stage === "learn" ? "teaching" : stage === "discover" ? "activity:discover" : stage === "split" ? "activity:split" : stage === "match" ? "activity:meaning" : stage === "build" ? "activity:build" : stage === "controlled" ? "cover" : stage === "dictation" ? "dictation" : "reflection";
}

function morphologyResumeStage(stageId: FirstImpressionStageId): MorphologyLessonStage {
  return stageId === "teaching" ? "learn" : stageId === "activity:discover" ? "discover" : stageId === "activity:split" ? "split" : stageId === "activity:meaning" ? "match" : stageId === "activity:build" ? "build" : stageId === "cover" ? "controlled" : stageId === "dictation" ? "dictation" : "reflect";
}

function activityId(stage: Stage): string {
  return stage === "learn"
    ? "introduction"
    : stage === "split"
      ? "strip-build"
      : stage === "match"
        ? "meaning-match"
        : stage === "build"
          ? "build-word"
          : stage === "controlled"
            ? "controlled-spelling"
            : stage === "reflect"
              ? "reflection"
              : stage;
}
/** Later suffixes can change the whole word's grammatical role. */
export function interiorSuffixMeaningFeedback(word: MorphologyWordSnapshot | undefined, selected: string | null, correct: boolean) {
  if (!word || !suffixTargetParts(word)) return null;
  return selected === null ? "Choose the meaning of the whole word."
    : correct ? "Yes — " + word.displayWord + " means " + word.derivedMeaning + "."
      : "Try again. Think about all the word parts, including the later suffixes.";
}

type DiscoveryProps = Parameters<typeof StandardDiscovery>[0] & {
  forgeProgress?: Record<string, GreekForgeProgress>;
  onForgeProgress?: (wordId: string, progress: GreekForgeProgress) => void;
};
export function Discovery(props: DiscoveryProps) {
  if (props.payload.activities.some(activity => activity.discoveryPresentation === "forge_v1")) {
    if (!props.onForgeProgress) return <p role="alert">The Forge progress handler is unavailable.</p>;
    return <MeaningForgeDiscovery payload={props.payload} index={props.index} muted={props.muted}
      progress={props.forgeProgress} onProgress={props.onForgeProgress} onNext={props.onNext} />;
  }
  return <StandardDiscovery {...props} />;
}

function StandardDiscovery(props: {
  payload: MorphologyLessonPayloadV1;
  index: number;
  muted: boolean;
  addedPrefix: boolean;
  onAddPrefix: () => void;
  meaningConnected?: readonly string[];
  meaningMisses?: Readonly<Record<string, number>>;
  onMeaningProgress?: (progress: { connected: string[]; misses: Record<string, number> }) => void;
  onNext: () => void;
}) {
  const activity = props.payload.activities.find(
    (candidate) => candidate.type === "discovery",
  )!;
  const cards = activity.discoveryCards!;
  const card = cards[props.index];
  const interior = props.payload.words.lesson.find(w=>w.displayWord===card.word);
  const target = interior ? suffixTargetParts(interior) : null;
  const mentParts = (target || ["D4_MOR_SUFFIXES_MENT", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_OUS_IOUS_EOUS"].includes(props.payload.microSkillId)) && card.partsMeaning?.version === "dictionary_parts_v1" ? card.partsMeaning : undefined;
  const mentBase = mentParts?.base;
  const mentStem = mentParts?.components.slice(0, -1).map(part => part.text).join("");
  const ous = props.payload.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && Boolean(card.meaningActivity);
  const ness = props.payload.microSkillId === "D4_MOR_SUFFIXES_NESS" && Boolean(card.teachingMeaning);
  const ment = props.payload.microSkillId === "D4_MOR_SUFFIXES_MENT" && Boolean(card.teachingMeaning);
  const ably = props.payload.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY";
  const framed = Boolean(mentParts) || ably || ness || ment || props.payload.microSkillId === "D4_MOR_SUFFIXES_ABLE_IBLE" || card.meaningSource === "canonical_suffix";
  const prefix = ably ? "-ly" : card.prefixLabel ?? activity.prefixLabel ?? "un-";
  const legacy = !activity.prefixLabel && !card.prefixLabel;
  const affixTerm = activity.affixTerm ?? "prefix";
  const [selected, setSelected] = useState<string | null>(null);
  const [answerAttempt,setAnswerAttempt]=useState(0);
  const feedbackIcons=props.payload.microSkillId === "D4_MOR_SUFFIXES_WISE";
  const expectedMeaning = framed ? `${card.word}:derived` : card.derivedMeaning;
  const correct = selected === expectedMeaning;
  const separator = card.baseMeaning.indexOf(":");
  const glossLabel = card.baseMeaning.slice(0, separator).trim().toLowerCase().replace(/-$/u, "");
  const gloss = separator >= 0 && glossLabel === card.baseWord.trim().toLowerCase().replace(/-$/u, "")
    ? card.baseMeaning.slice(separator + 1).trim() || card.baseMeaning
    : card.baseMeaning;
  const changedMeaning = mentParts ? card.derivedMeaning : card.meaningSource === "canonical_suffix" ? card.teachingMeaning!
    : ness ? nessActivityMeaning(gloss) : ment ? mentActivityMeaning(gloss) : card.derivedMeaning;
  const meaningChoices = [
    { key: expectedMeaning, text: changedMeaning, derived: true },
    { key: framed ? `${card.word}:base` : card.distractorMeaning, text: framed ? gloss : card.distractorMeaning, derived: false },
  ];
  if (card.meaningActivity === "meaning_match") return <MeaningConnectionActivity
    title="Match each word to its meaning" targets={discoveryMeaningMatchTargets(props.payload)} muted={props.muted}
    initialConnected={props.meaningConnected} initialMisses={props.meaningMisses} onProgress={props.onMeaningProgress}
    onComplete={progress => { props.onMeaningProgress?.(progress); props.onNext(); }} />;
  if (props.index % 2 !== 0) meaningChoices.reverse();
  return (
    <div className="grid gap-5 text-center">
      <p className="text-sm font-bold uppercase tracking-[.2em] text-cyan-200">
        Watch the meaning change
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-3xl border border-amber-200/40 bg-amber-50 p-5 text-amber-950">
          <p className="text-xs font-black uppercase tracking-[.18em]">
            {ous && mentParts ? "Parts before the suffix" : target ? "Base or root" : ous ? interior?.semanticBaseKind === "base" ? "Base word" : "Root inside the word" : mentBase ? mentBase.kind === "root" ? "Root inside the word" : mentBase.text === mentStem ? `Base word (before ${card.prefixLabel ?? activity.prefixLabel})` : "Base inside the word" : mentParts ? "Parts before the suffix" : ably ? "Adjective" : legacy ? "Before un-" : "Base or root"}
          </p>
          {ous && mentParts ? <>
            <MeaningPartTiles components={mentParts.components.slice(0, -1)} />
            {mentBase?.kind === "base" && mentParts.components.length > 2 && mentBase.text === mentStem
              ? <p className="mt-3 text-lg"><strong>Base word {mentBase.text}</strong>: {mentBase.meaning}</p> : null}
          </> : <>
          <p className="mt-3 text-3xl font-black">{mentBase?.text ?? (mentParts ? mentParts.components.slice(0, -1).map(part => part.text).join(" + ") : card.baseWord)}</p>
          {mentParts || !(framed && props.addedPrefix) ? <p className="mt-2 text-lg font-bold">{mentBase?.meaning ?? gloss}</p> : null}
          </>}
          {mentBase?.kind === "root" || ous && interior?.semanticBaseKind === "root" ? <p className="mt-2 text-sm">A root is a meaningful part inside a word.</p> : null}
          {!target && mentBase && mentBase.text !== mentStem ? <p className="mt-2 text-sm">The letters before {prefix} are <strong>{mentStem}</strong>.</p> : null}
        </section>
        <section className="rounded-3xl border border-cyan-200/40 bg-cyan-50 p-5 text-cyan-950">
          <p className="text-xs font-black uppercase tracking-[.18em]">
            {target ? "New word" : mentParts ? props.payload.microSkillId === "D4_MOR_SUFFIXES_MENT" ? "New noun (naming word)" : "New adjective (describing word)" : ably ? "Adverb" : legacy ? "After un-" : "New word"}
          </p>
          <p className="mt-3 text-3xl font-black">
            {props.addedPrefix ? card.word : "?"}
          </p>
          <p className="mt-2 text-lg font-bold">
            {props.addedPrefix
              ? "Choose the new-word meaning below."
              : `Add the ${affixTerm} to find out`}
          </p>
        </section>
      </div>
      {!props.addedPrefix ? (
        <button
          type="button"
          onClick={() => {
            playInteractionSound("select", props.muted);
            props.onAddPrefix();
          }}
          className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950"
        >
          {target ? `Find ${prefix}; keep ${target.after}` : legacy ? "Add un-" : `Add ${prefix}`}
        </button>
      ) : (
        <div className="grid gap-3">
          <p className="font-black text-white">What does {card.word} mean?</p>
          <div
            role="group"
            aria-label={`Choose the meaning of ${card.word}`}
            className="grid gap-3 sm:grid-cols-2"
          >
            {meaningChoices.map((choice) => (
              <button
                type="button"
                key={choice.key}
                aria-pressed={selected === choice.key}
                onClick={() => {
                  playInteractionSound(
                    choice.key === expectedMeaning ? "snap" : "resist",
                    props.muted || feedbackIcons,
                  );
                  setAnswerAttempt(value=>value+1);
                  setSelected(choice.key);
                }}
                className={`min-h-20 rounded-2xl border p-4 text-lg font-black focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/40 ${selected === choice.key ? (choice.key === expectedMeaning ? "border-emerald-300 bg-emerald-100 text-emerald-950" : "border-red-300 bg-red-100 text-red-950") : "border-cyan-300/40 bg-white/10 text-white"}`}
              >
                {choice.text}
              </button>
            ))}
          </div>
          {mentParts && ["D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_OUS_IOUS_EOUS"].includes(props.payload.microSkillId) ? <MeaningChangePartsReveal parts={mentParts} word={card.word} meaning={card.derivedMeaning} selected={props.addedPrefix && selected !== null} correct={correct} compareMeanings={props.payload.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS"} /> : null}
          <AnswerFeedback enabled={feedbackIcons} correct={selected===null?null:correct} attemptKey={answerAttempt} muted={props.muted} />
          <LessonGuideFeedback className="min-h-6 font-semibold text-cyan-50">
            {interiorSuffixMeaningFeedback(interior, selected, correct) ?? (selected === null
              ? `Choose the meaning that ${prefix} makes.`
              : correct
                ? framed ? `Yes — ${prefix} makes ${["D4_MOR_SUFFIXES_LY_ALLY", "D4_MOR_SUFFIXES_ABLY_IBLY"].includes(props.payload.microSkillId) ? "an adverb" : ["D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_FUL_LESS", "D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_ADJECTIVE_Y", "D4_MOR_SUFFIXES_OUS_IOUS_EOUS"].includes(props.payload.microSkillId) ? "a describing word" : "a naming word"}: ${changedMeaning}` : `Yes — ${card.word} means ${card.derivedMeaning}.`
                : `Try again. Think about what ${prefix} changes.`)}
          </LessonGuideFeedback>
          {correct ? (
            <LessonFooterAction><button
              type="button"
              onClick={() => {
                playInteractionSound("select", props.muted);
                props.onNext();
              }}
              className="mx-auto min-h-12 rounded-full bg-cyan-300 px-7 font-black text-slate-950"
            >
              {props.index < cards.length - 1
                ? "Try another word"
                : "Find the word parts"}
            </button></LessonFooterAction>
          ) : null}
        </div>
      )}
    </div>
  );
}
/** Reveal captured component facts only after the child chooses an answer. */
export function MeaningChangePartsReveal({ parts, word, meaning, selected, correct, compareMeanings = false }: {
  parts: MorphologyPartsMeaning; word: string; meaning: string; selected: boolean; correct: boolean; compareMeanings?: boolean;
}) {
  if (!selected) return null;
  return <section className="grid gap-4 rounded-3xl bg-white/10 p-4 text-center" aria-label="Each part has a meaning">
    <h2 className="font-bold">Each part has a meaning</h2>
    <MeaningPartTiles components={parts.components} />
    {correct && compareMeanings && parts.base ? <section className="grid gap-2 rounded-2xl bg-white/10 p-4" aria-label="Connect the meanings">
      <h3 className="font-bold">Connect the meanings</h3>
      <p><strong>{parts.base.kind === "root" ? "Root" : "Base word"} {parts.base.text}</strong>: {parts.base.meaning}</p>
      <p><strong>{word}</strong>: {meaning}</p>
      <p>The parts are clues to the word family. The whole-word meaning tells us how we use the word today.</p>
    </section> : correct ? <p>Together, these parts make <strong>{word}</strong>: {meaning}</p> : null}
    {correct && word.toLowerCase() === "sensible" ? <p role="note" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">The suffix -ible often means “able to”, but some whole-word meanings are less literal. Here, sensible describes good judgement or something practical and suitable. It does not mean “able to be sensed”.</p> : null}
  </section>;
}

function MeaningPartTiles({ components }: { components: MorphologyPartsMeaning["components"] }) {
  const colours = {
    prefix: "border-rose-300 bg-rose-100 text-rose-950",
    root: "border-amber-300 bg-amber-100 text-amber-950",
    base: "border-amber-300 bg-amber-100 text-amber-950",
    suffix: "border-cyan-300 bg-cyan-100 text-cyan-950",
    connector: "border-violet-300 bg-violet-100 text-violet-950",
  };
  return (
    <ul className="flex flex-wrap justify-center gap-3">
      {components.map((part, index) => <li key={index} data-word-part-role={part.role}
        className={"grid min-w-32 flex-1 basis-36 content-start gap-2 rounded-2xl border p-4 " + colours[part.role]}>
        <span className="text-xs font-bold uppercase tracking-wide">{part.role}</span>
        <strong className="text-3xl font-black">{part.text}</strong>
        <span className="text-lg font-semibold">{part.meaning}</span>
      </li>)}
    </ul>
  );
}

export interface MorphologySplitAdapterProps {
  microSkillId?: string;
  word: MorphologyWordSnapshot;
  misses: number;
  correct: boolean;
  muted: boolean;
  missMessage?: string;
  repeatedMissMessage?: string;
  feedbackPolicy?: PrefixCleaverFeedbackPolicyV1;
  continueLabel: string;
  onMiss: (misses: number) => void;
  onCorrect: () => void;
  onComplete: () => void;
}

export function morphologySplitHandleProps(props: MorphologySplitAdapterProps): SplitHandleProps {
  const target = suffixTargetParts(props.word);
  if (target) return { word:props.word.displayWord, components:[target.before,target.target.text,target.after],
    componentMeanings:[props.word.baseMeaning,target.target.gloss??"",target.later.map(p=>p.gloss).filter(Boolean).join("; ")],
    isolatedComponentIndex:1,splitPoints:target.cuts,misses:props.misses,correct:props.correct,muted:props.muted,
    prompt: `Find and cut out the target suffix -${props.word.affixText}. Keep the later suffixes separate.`,
    correctHeading:`Yes — you isolated -${props.word.affixText}.`,
    correctExplanation:`${target.before} | ${target.target.text} | ${target.after}. The later suffixes stay in the word.`,
    missMessage:props.missMessage,repeatedMissMessage:props.repeatedMissMessage,
    missPrompt:"Look for both edges of the target suffix.",repeatedMissPrompt:`Cut before and after ${target.target.text}.`,
    continueLabel:props.continueLabel,onMiss:props.onMiss,onCorrect:props.onCorrect,onContinue:props.onComplete };
  const ending = props.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? ousSpellingEnding(props.word)
    : props.microSkillId === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? cianSpellingEnding(props.word)
    : props.microSkillId === "D4_MOR_SUFFIXES_ION_NOUNS" ? ionSpellingEnding(props.word)
    : props.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? ablySpellingEnding(props.word) : null;
  const isDia = props.microSkillId === "D4_MOR_PREFIXES_DIA";
  const suffix = !isDia && (props.word.affixPosition === "after" || props.word.parts.some((part) => part.role === "suffix"));
  const affix = props.word.affixText ?? props.word.parts.find((part) => part.role === (suffix ? "suffix" : "prefix"))?.text;
  const baseOrRoot = props.word.parts.filter((part) => part.role !== (suffix ? "suffix" : "prefix")).map((part) => part.text).join("");
  const semanticBaseOrRoot = props.word.semanticBaseText;
  const visibleSplitDiffersFromSemanticBase = Boolean(
    suffix && semanticBaseOrRoot && baseOrRoot && semanticBaseOrRoot !== baseOrRoot,
  );
  const correctExplanation = affix && baseOrRoot
    ? visibleSplitDiffersFromSemanticBase
      ? `The visible ending -${affix} begins after ${baseOrRoot}. The ${props.word.semanticBaseKind === "root" ? "root" : "base word"} is ${semanticBaseOrRoot}, so this split finds the ending in the finished word; it is not a letter-for-letter building rule.`
      : suffix
        ? `${baseOrRoot} + ${affix} makes ${props.word.displayWord}.`
        : `${affix} + ${baseOrRoot} makes ${props.word.displayWord}.`
    : undefined;
  const prefixFeedback = !suffix ? props.feedbackPolicy : undefined;
  const policyText = (lines: readonly string[]) => lines.join("\n\n");
  return {
    feedbackIcons: props.microSkillId === "D4_MOR_SUFFIXES_WISE",
    word: props.word.displayWord,
    splitPoints: morphologyActivitySplitPoints(props.microSkillId, props.word),
    misses: props.misses,
    correct: props.correct,
    muted: props.muted,
    missMessage: prefixFeedback ? policyText(prefixFeedback.firstMiss) : props.missMessage,
    repeatedMissMessage: prefixFeedback ? policyText(prefixFeedback.repeatedMiss) : props.repeatedMissMessage,
    correctHeading: ending ? `Yes — -${ending.ending} is the spelling ending.` : affix ? `Yes — ${suffix ? `-${affix} is at the end` : `${affix}- is at the front`} of the word.` : undefined,
    correctExplanation: ending ? props.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? ending.explanation : `${ending.explanation} The base word is ${ending.base}.` : correctExplanation,
    prompt: isDia ? "Find where the prefix dia- ends and the rest of the word begins." : ending ? props.microSkillId === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? "Find the -cian spelling ending that names a person."
      : props.microSkillId === "D4_MOR_SUFFIXES_ION_NOUNS" ? "Find the -tion, -sion or -ssion spelling ending in the finished word."
      : props.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? "Find the -ably or -ibly spelling ending in the finished word." : "Find the -ous, -ious or -eous ending in the finished word." : props.word.teachingPattern ? "Find the ending spelling in the finished word." : suffix ? LESSON_ACTIVITY_COPY.suffixCleaver : undefined,
    missPrompt: suffix ? `Not there yet. Look for the ${props.word.teachingPattern ? "ending spelling" : "suffix"} at the end of the word.` : undefined,
    repeatedMissPrompt: ending ? `The spelling ending is -${ending.ending}. Chop just before it.` : suffix && affix ? `The ${props.word.teachingPattern ? "ending spelling" : "suffix"} -${affix} is at the end. Chop just before it.` : undefined,
    revealCorrectBoundaryAfterMisses: prefixFeedback?.revealCorrectBoundaryAfterMisses,
    continueLabel: props.continueLabel,
    onMiss: props.onMiss,
    onCorrect: props.onCorrect,
    onContinue: props.onComplete,
  };
}

export function SplitBuild(props: MorphologySplitAdapterProps) {
  return <SplitHandle {...morphologySplitHandleProps(props)} />;
}
function meaningBins(payload: MorphologyLessonPayloadV1) {
  return (
    payload.activities.find((activity) => activity.type === "meaning_sort")
      ?.meaningBins ?? [
      {
        id: "not",
        label: "NOT",
        description: "un- changes the meaning to not",
      },
      {
        id: "reverse",
        label: "REVERSE",
        description: "un- reverses an action",
      },
    ]
  );
}
function meaningOverviewCopy(payload: MorphologyLessonPayloadV1) {
  const activity = payload.activities.find(
    (candidate) => candidate.type === "meaning_sort",
  );
  const suffixProfile = payload.words.anchor.affixPosition === "after";
  const affixLabel = suffixProfile
    ? activity?.prefixLabel ?? payload.words.anchor.affixLabel ?? "the suffix"
    : activity?.prefixLabel ?? "un-";
  return {
    eyebrow: `What ${affixLabel} can do`,
    title: suffixProfile
      ? "Suffix meanings, four words"
      : activity?.prefixLabel
        ? "Meaning patterns, all sorted"
        : "Two jobs, all sorted",
    summary: "Every word is grouped under the meaning you found.",
    continueLabel: payload.microSkillId === "D4_MOR_PREFIXES_DIA" ? "Remember the lesson words" : "Build a word",
  };
}
type PrefixChoice = NonNullable<MorphologyLessonPayloadV1["activities"][number]["prefixChoices"]>[number];

export function morphologyDefinitionBuild(
  payload: MorphologyLessonPayloadV1,
  activity: MorphologyLessonPayloadV1["activities"][number],
  buildIndex: number,
) {
  const build = activity.builds?.[buildIndex];
  const choices = build?.prefixChoices ?? activity.prefixChoices ?? [];
  const targetChoiceIndex = choices.findIndex((choice) => choice.status === "target");
  const target = choices[targetChoiceIndex];
  const teachingBase = build?.baseWord ?? activity.baseWord ?? "base word";
  const targetWord = payload.words.lesson.find((word) =>
    word.canonicalWordId === build?.canonicalWordId
    || word.displayWord === target?.outcome)
    ?? payload.words.lesson[buildIndex]
    ?? payload.words.anchor;
  const interior = suffixTargetParts(targetWord);
  const baseTransformation = interior ? null : payload.microSkillId === "D4_MOR_SUFFIXES_NESS" ? nessBuildTransformation(targetWord)
    : payload.microSkillId === "D4_MOR_SUFFIXES_MENT" && payload.activities.some(activity => activity.discoveryCards?.some(card => card.teachingMeaning))
      ? mentBuildTransformation(targetWord)
      : payload.microSkillId === "D4_MOR_SUFFIXES_FUL_LESS" && payload.activities.some(activity => activity.discoveryCards?.some(card => card.meaningSource === "canonical_suffix"))
        ? fulLessBuildTransformation(targetWord)
        : payload.microSkillId === "D4_MOR_SUFFIXES_ADJECTIVE_Y" ? yBuildTransformation(targetWord)
          : payload.microSkillId === "D4_MOR_SUFFIXES_AL" ? alBuildTransformation(targetWord)
            : payload.microSkillId === "D4_MOR_SUFFIXES_ITY" ? ityBuildTransformation(targetWord)
              : payload.microSkillId === "D4_MOR_SUFFIXES_LY_ALLY" ? lyBuildTransformation(targetWord)
                : payload.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? ousBuildTransformation(targetWord)
                  : payload.microSkillId === "D4_MOR_SUFFIXES_ABLE_IBLE" ? ableIbleBuildTransformation(targetWord)
                    : payload.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? ablyBuildTransformation(targetWord)
                      : payload.microSkillId === "D4_MOR_SUFFIXES_ATION" ? ationBuildTransformation(targetWord)
                        : payload.microSkillId === "D4_MOR_SUFFIXES_ANT_ENT" ? antEntBuildTransformation(targetWord)
                          : payload.microSkillId === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? cianBuildTransformation(targetWord)
                          : payload.microSkillId === "D4_MOR_SUFFIXES_ION_NOUNS" ? ionBuildTransformation(targetWord)
                          : payload.microSkillId === "D4_MOR_SUFFIXES_AGENT_ER_OR_AR" ? agentBuildTransformation(targetWord) : null;
  const endingChoice = interior ? null : payload.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? ousBuildEnding(targetWord)
    : payload.microSkillId === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? cianSpellingEnding(targetWord)
    : payload.microSkillId === "D4_MOR_SUFFIXES_ION_NOUNS" ? ionSpellingEnding(targetWord)
    : payload.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? ablySpellingEnding(targetWord) : null;
  const baseWord = interior?.before ?? endingChoice?.base ?? baseTransformation?.base ?? teachingBase;
  const targetMeaning = (payload.microSkillId === "D4_MOR_SUFFIXES_ATION" ? canonicalAtionActivityMeaning(targetWord) : null) ?? build?.targetMeaning
    ?? activity.targetMeaning
    ?? target?.meaning
    ?? targetWord.derivedMeaning;
  const suffix = activity.affixPosition === "after";
  const targetId = build?.canonicalWordId ?? targetWord.canonicalWordId;
  const sourceTiles: RailTile[] = endingChoice ? (payload.microSkillId === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? ["cian", "tion", "sion", "ssion"] : payload.microSkillId === "D4_MOR_SUFFIXES_ION_NOUNS" ? ["tion", "sion", "ssion"] : payload.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? ["ably", "ibly"] : ["ous", "ious", "eous"]).map(ending => ({
    id: `${targetId}:ending:${ending}`, text: `-${ending}`, role: "suffix" as const,
  })) : choices.map((choice, index) => ({
    id: `${targetId}:choice:${index}`,
    text: interior && choice.status === "target" ? interior.target.text : choice.label,
    role: suffix ? "suffix" as const : "prefix" as const,
    gloss: choice.meaning ?? undefined,
  }));
  const tiles = deterministicOrderedBuildOrder(sourceTiles, `${targetId}:definition-word-builder`);
  const expectedId = endingChoice ? sourceTiles.find(tile => tile.text === `-${endingChoice.ending}`)?.id : sourceTiles[targetChoiceIndex]?.id;
  const wordSumParts = suffix ? [baseWord, target?.text] : [target?.text, baseWord];
  const wordSum = ["D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_ABLY_IBLY"].includes(payload.microSkillId) ? `${baseWord} + ${payload.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? "ly" : target?.text ?? targetWord.affixText} → ${targetWord.displayWord}` : targetWord.canonicalWordSum ?? (targetWord.teachingPattern
    ? targetWord.displayWord
    : `${wordSumParts.filter(Boolean).join(" + ")} → ${targetWord.displayWord}`);
  return {
    targetId,
    stepLabel: activity.assignmentBindings.length > 1
      ? `Build a word ${buildIndex + 1} of ${activity.assignmentBindings.length}`
      : undefined,
    definition: targetMeaning,
    ...(endingChoice ? { endingChoice } : {}),
    tiles,
    expectedIds: expectedId ? [expectedId] : [],
    ...(targetWord.partsMeaning ? { fixedTilesLabel: targetWord.partsMeaning.base?.kind === "base" && targetWord.semanticBaseText === targetWord.partsMeaning.components.slice(0, -1).map(part => part.text).join("") ? "Base word" : "Word stem", partsMeaning: targetWord.partsMeaning } : {}),
    ...(payload.microSkillId === "D4_MOR_SUFFIXES_ANT_ENT" ? { fixedTilesLabel: targetWord.semanticBaseKind === "base" && baseWord === targetWord.semanticBaseText ? "Base word" : "Word stem" } : {}),
    ...(targetWord.endingOnly ? { fixedTilesLabel: "Letters before the ending" } : {}),
    fixedTiles: payload.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && !interior && !targetWord.endingOnly && targetWord.partsMeaning?.components.length
      ? targetWord.partsMeaning.components.slice(0, -1).map((part, index) => ({ id: `${targetId}:fixed:${index}`, text: part.text, role: part.role, gloss: part.meaning }))
      : [{ id: `${targetId}:fixed-base`, text: baseWord, role: "base" as const }],
    ...(interior ? { followingTiles:interior.later.map(p=>({id:targetId+":fixed:"+p.id,text:p.text,role:p.role,gloss:p.gloss})) } : {}),
    fixedTilesPosition: suffix ? "before" as const : "after" as const,
    ...(interior ? { spellingRule: interior.target.text !== targetWord.affixText
      ? `The suffix -${targetWord.affixText} is written ${interior.target.text} before ${interior.after} in this word.`
      : `Find -${targetWord.affixText} inside the word. Keep ${interior.after} after it.` } : baseTransformation ? { baseTransformation, spellingRule: baseTransformation.explanation }
      : payload.microSkillId === "D4_MOR_SUFFIXES_ABLE_IBLE" ? { spellingRule: ableIbleSpellingRule(targetWord) }
      : payload.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? { spellingRule: ousSpellingRule(targetWord) }
      : payload.microSkillId === "D4_MOR_SUFFIXES_LY_ALLY" ? { spellingRule: lySpellingRule(targetWord) }
      : ["D4_MOR_SUFFIXES_ANT_ENT", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(payload.microSkillId) ? { spellingRule: `Just add -${target?.text ?? targetWord.affixText} without changing ${baseWord}.` }
      : ["D4_MOR_SUFFIXES_ADJECTIVE_Y", "D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_ATION"].includes(payload.microSkillId) ? { spellingRule: `Just add -${payload.microSkillId === "D4_MOR_SUFFIXES_AL" ? "al" : payload.microSkillId === "D4_MOR_SUFFIXES_ITY" ? "ity" : payload.microSkillId === "D4_MOR_SUFFIXES_ATION" ? "ation" : "y"} without changing ${baseWord}.` } : {}),
    label: `Build the word that means ${targetMeaning}`,
    wordSum,
    resultingMeaning: targetMeaning,
    ...(payload.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && ousSpellingRule(targetWord)?.includes("soft g")
      ? { spellingRuleSound: "soft_g" as const } : {}),
    continueLabel: buildIndex + 1 < activity.assignmentBindings.length ? "Build the next word" : payload.microSkillId === "D4_MOR_PREFIXES_DIA" ? "Continue to The Forge" : "Remember the lesson words",
    choiceById: new Map(sourceTiles.map((tile, index) => [tile.id, choices[index]])),
    targetChoice: target,
    baseWord,
  };
}

function morphologyDefinitionIncorrectFeedback(
  activity: MorphologyLessonPayloadV1["activities"][number],
  beat: MorphologyLessonPayloadV1["guide"]["beats"][number],
  choice: PrefixChoice | undefined,
  target: PrefixChoice | undefined,
  baseWord: string,
  misses: number,
) {
  const term = activity.affixTerm ?? "prefix";
  if (choice?.meaning && choice.rules?.length && activity.teachingCards) {
    return <SelectedPrefixFeedback card={{ text: choice.text, label: choice.label, meaning: choice.meaning, rules: [...choice.rules] as [string, ...string[]], ...(choice.example ? { example: choice.example } : {}) }} />;
  }
  if (choice?.status === "valid_alternative") {
    return `${choice.outcome ?? choice.label} means ${choice.meaning}. ${beat.onPartial ?? `Choose the ${term} that makes this word.`}`;
  }
  return misses > 1
    ? (beat.onRepeatedMisconception ?? `Choose ${target?.label ?? `the right ${term}`} to make the word.`)
    : (beat.onMisconception ?? `That ${term} does not make the word we need with ${baseWord}.`);
}
export function morphologyLessonReflectionModel(
  payload: MorphologyLessonPayloadV1,
  state: LessonState,
): {
  mistakes: NormalizedLessonReflectionMistake[];
  sentenceComparisons: NormalizedLessonReflectionSentenceComparison[];
  prompt: string;
  contextRecap?: LessonReflectionContextRecap;
} {
  const dictation = payload.activities.find((activity) => activity.type === "sentence_dictation")!;
  const mistakes = new Map<string, NormalizedLessonReflectionMistake>();
  const sentenceComparisons: NormalizedLessonReflectionSentenceComparison[] = [];
  for (const word of payload.words.lesson) {
    const attempt = state.controlledAttempts[word.canonicalWordId] ?? "";
    if (normaliseSessionWord(attempt) !== normaliseSessionWord(word.displayWord)) {
      mistakes.set(word.canonicalWordId, {
        id: word.canonicalWordId,
        attempt,
        correctSpelling: word.displayWord,
      });
    }
  }

  const contextItems: Array<{ id: string; text: string }> = [];
  for (const sentence of dictation.sentences ?? []) {
    const sentenceAttempt = state.sentenceAttempts[sentence.canonicalWordId] ?? "";
    const comparison = lessonReflectionSentenceComparison({
      id: sentence.canonicalWordId,
      attempt: sentenceAttempt,
      correct: sentence.sentence,
    });
    if (comparison) sentenceComparisons.push(comparison);
    const analysis = dictation.dictationContextPolicyVersion === "dictation_target_context_v1" || payload.microSkillId.startsWith("D4_MOR_SUFFIXES_")
      ? analyseDictationSentence(sentence.sentence, sentenceAttempt, sentence.targetTokenIndex)
      : null;
    const targetAttempt = analysis ? analysis.targetAttemptedToken ?? ""
      : extractAuthoredTargetToken(sentenceAttempt, sentence.targetTokenIndex);
    const targetCorrect = analysis?.targetCorrect
      ?? normaliseSessionWord(targetAttempt) === normaliseSessionWord(sentence.targetWord);
    if (!targetCorrect) {
      mistakes.set(sentence.canonicalWordId, {
        id: sentence.canonicalWordId,
        attempt: targetAttempt,
        correctSpelling: sentence.targetWord,
        ...(analysis?.targetEdit?.kind === "omission" ? { kind: "omission" as const } : {}),
      });
    }
    for (const [index, slip] of (analysis?.contextSlips ?? []).entries()) {
      contextItems.push({
        id: `${sentence.canonicalWordId}-${slip.edit.kind}-${index}`,
        text: dictationContextSlipText(slip),
      });
    }
  }

  const affixPosition = payload.words.lesson.some((word) => word.affixPosition === "after")
    || payload.activities.some((activity) => activity.affixTerm === "suffix")
    ? "after"
    : "before";
  const affixValues = payload.words.lesson.flatMap((word) => {
    const explicit = word.affixText ?? word.prefixText;
    if (explicit) return [explicit];
    return word.parts
      .filter((part) => part.role === (affixPosition === "after" ? "suffix" : "prefix"))
      .map((part) => part.sourceText);
  });
  const prompt = lessonReflectionPrompt({
    kind: affixPosition === "after" ? "suffix" : "prefix",
    values: governedAffixForms(affixValues, affixPosition),
  });
  return {
    mistakes: [...mistakes.values()],
    sentenceComparisons,
    prompt,
    ...(contextItems.length ? {
      contextRecap: {
        heading: contextItems.length === 1 ? "One other sentence word changed" : "Some other sentence words changed",
        introduction: "These are useful sentence checks. They do not add target-word mistakes to your spelling recap.",
        items: contextItems.slice(0, 3),
        ...(contextItems.length > 3 ? {
          overflowText: `There ${contextItems.length - 3 === 1 ? "is" : "are"} ${contextItems.length - 3} more sentence ${contextItems.length - 3 === 1 ? "change" : "changes"} to check.`,
        } : {}),
      },
    } : {}),
  };
}

export function MorphologyReflectionAdapter(props: {
  state: LessonState;
  childId: string;
  assignmentId: string;
  items: AdleSessionItem[];
  onPreviewComplete?: (reflectionText: string) => void;
  onBeforeFinish?: () => Promise<void>;
  onFinishFailed?: () => void;
  children: ReactElement<Record<string, unknown>>;
}) {
  const [finishing, setFinishing] = useState(false);
  const [completionTraceId] = useState(() => props.onPreviewComplete ? "visual-convergence-preview" : crypto.randomUUID());
  return (
    <form
      id={"morphology-reflection-" + props.assignmentId}
      action={
        props.onPreviewComplete ? undefined : async (formData: FormData) => {
          await props.onBeforeFinish?.();
          try {
            await completeAdleLessonPartAction(formData);
          } catch (error) {
            // Successful Next redirects must leave the writer stopped.
            unstable_rethrow(error);
            props.onFinishFailed?.();
            setFinishing(false);
            throw error;
          }
        }
      }
      onSubmit={(event) => {
        if (props.onPreviewComplete) {
          event.preventDefault();
          props.onPreviewComplete?.(props.state.reflectionText);
        } else {
          const startedAt = performance.now();
          try {
            sessionStorage.setItem(
              `adle:word-lab:completion:${completionTraceId}`,
              String(Date.now()),
            );
          } catch {
            /* Timing storage must never block completion. */
          }
          setFinishing(true);
          requestAnimationFrame(() =>
            console.info(
              JSON.stringify({
                event: "adle_word_lab_browser_timing",
                traceId: completionTraceId,
                stage: "immediate_feedback",
                durationMs:
                  Math.round((performance.now() - startedAt) * 10) / 10,
              }),
            ),
          );
        }
      }}
      className="relative grid w-full gap-5"
    >
      {finishing && !props.onPreviewComplete ? (
        <section
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-10 grid content-center gap-4 rounded-3xl bg-slate-950 p-8 text-center"
        >
          <p className="text-4xl" aria-hidden="true">
            🎉
          </p>
          <h2 className="text-2xl font-black text-white">
            Your Word Lab is complete!
          </h2>
          <p className="text-cyan-50">Saving your work now…</p>
        </section>
      ) : null}
      <input type="hidden" name="mode" value="child" />
      <input type="hidden" name="childId" value={props.childId} />
      <input type="hidden" name="assignmentId" value={props.assignmentId} />
      <input type="hidden" name="completionTraceId" value={completionTraceId} />
      <input
        type="hidden"
        name="attempts"
        value={attemptsJson(props.state.controlledAttempts)}
      />
      <input
        type="hidden"
        name="dictationSentenceAttempts"
        value={attemptsJson(props.state.sentenceAttempts)}
      />
      <input type="hidden" name="dictationAttempts" value="[]" />
      <input type="hidden" name="probeAttempts" value="[]" />
      <input
        type="hidden"
        name="guidedAttempts"
        value={attemptsJson(
          Object.fromEntries(
            props.state.guidedBindings.map((binding) => [
              bindingItem(props.items, binding)?.id ?? binding,
              "",
            ]),
          ),
        )}
      />
      <input type="hidden" name="learningReflection" value={props.state.reflectionText} />
      {cloneElement(props.children, {
        pending: finishing && !props.onPreviewComplete,
        pendingLabel: "Finishing your Word Lab…",
      })}
    </form>
  );
}

function dictationContextSlipText(slip: DictationContextSlip): string {
  if (slip.edit.kind === "substitution") {
    return `You wrote “${slip.edit.attemptedToken}”. The sentence word was “${slip.edit.expectedToken}”.`;
  }
  if (slip.edit.kind === "omission") {
    return `You left out “${slip.edit.expectedToken}”.`;
  }
  return `You added “${slip.edit.attemptedToken}”.`;
}
