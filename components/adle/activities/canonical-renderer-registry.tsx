"use client";

import { meaningForgeWord, meaningForgeProgressValid } from "@/lib/adle/morphology/meaning-forge";
import type { MorphologyWordSnapshot } from "@/lib/adle/morphology/payload";
import { validTeachingPageCount } from "@/lib/adle/teaching-page-policy";
import {
  createElement,
  type ComponentType,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";

import type {
  CanonicalActivityNormalizationBlocker,
  CanonicalActivitySpec,
} from "@/lib/adle/canonical-activity-spec";
import { sentenceSuffixPayloadValid, irregularSentencePayloadValid, irregularMatchPayloadValid, transformTargetPayloadValid, pairedWordGapsPayloadValid } from "@/lib/adle/inflection/activity-contracts";
import { TeachingPages } from "@/components/adle/first-impression/teaching-pages";
import { parseDinnerActivityConfig } from "@/lib/adle/word-lab/call-it-to-dinner";
import { parseDetectiveActivityConfig } from "@/lib/adle/word-lab/family-tree-detective";

export interface CanonicalActivityNavigation {
  complete: () => void;
  rereadTeaching: () => void;
}

export interface CanonicalActivityIdentity {
  concept: string;
  mode: string;
  contractVersion: 1;
}

export interface CanonicalActivityBinding extends CanonicalActivityIdentity {
  id: string;
  label: string;
  renderKey?: string;
  createProps: (navigation: CanonicalActivityNavigation) => unknown;
  wrap?: (activity: ReactNode) => ReactNode;
}

export interface CanonicalActivityValidationFailure {
  code:
    | "ADLE_ACTIVITY_UNKNOWN_CONTRACT"
    | "ADLE_ACTIVITY_INVALID_PAYLOAD"
    | "ADLE_ACTIVITY_PROPS_FACTORY_FAILED";
  activityId: string;
  contractKey: string;
  detail: string;
}

type RendererModule = { default: ComponentType<Record<string, unknown>> };
type RendererRegistration = CanonicalActivityIdentity & {
  catalogueComponent: string | null;
  runtimeAdapter?: string;
  load: () => Promise<RendererModule>;
  validate: (props: unknown) => boolean;
};

const noOpNavigation: CanonicalActivityNavigation = {
  complete: () => undefined,
  rereadTeaching: () => undefined,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function functionValue(value: unknown): value is (...args: never[]) => unknown {
  return typeof value === "function";
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(nonEmptyString);
}

function numberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((entry) => Number.isInteger(entry));
}

function validateTeachingPages(props: unknown): boolean {
  if (!isRecord(props) || !isRecord(props.config) || !Array.isArray(props.config.pages) || !isRecord(props.config.meetWords)) return false;
  const pages = props.config.pages;
  const words = props.config.meetWords.words;
  return validTeachingPageCount(pages.length, props.config.pageCountPolicy)
    && pages.every((page) => isRecord(page) && page.type === "teaching" && nonEmptyString(page.id) && nonEmptyString(page.title))
    && Array.isArray(words)
    && words.length > 0
    && words.every((word) => isRecord(word) && nonEmptyString(word.id) && nonEmptyString(word.word))
    && functionValue(props.onComplete);
}

function validateDiscovery(props: unknown): boolean {
  if (!isRecord(props) || !isRecord(props.payload) || !Array.isArray(props.payload.activities)) return false;
  const activity = props.payload.activities.find((candidate) => isRecord(candidate) && candidate.type === "discovery");
  const cards = isRecord(activity) ? activity.discoveryCards : undefined;
  if (isRecord(activity) && activity.discoveryPresentation === "forge_v1") {
    const words = isRecord(props.payload.words) ? props.payload.words.lesson : undefined;
    if (!Array.isArray(words) || !words.length || !words.every(word => isRecord(word) && Array.isArray(word.parts) && Array.isArray(word.joins) && meaningForgeWord(word as unknown as MorphologyWordSnapshot)) ||
      !functionValue(props.onForgeProgress) || (props.forgeProgress !== undefined && !meaningForgeProgressValid(props.forgeProgress, words as MorphologyWordSnapshot[]))) return false;
  }

  return Number.isInteger(props.index)
    && typeof props.muted === "boolean"
    && typeof props.addedPrefix === "boolean"
    && Array.isArray(cards)
    && isRecord(cards[props.index as number])
    && functionValue(props.onAddPrefix)
    && functionValue(props.onNext);
}

function validateFamilyReveal(props: unknown): boolean {
  return isRecord(props)
    && isRecord(props.section)
    && isRecord(props.section.baseWord)
    && nonEmptyString(props.section.baseWord.canonicalWordId)
    && Array.isArray(props.section.guidedWords)
    && props.section.guidedWords.length > 0
    && Number.isInteger(props.number)
    && Number.isInteger(props.total)
    && functionValue(props.onNext);
}

function validateSplitHandle(props: unknown): boolean {
  return isRecord(props)
    && nonEmptyString(props.word)
    && numberArray(props.splitPoints)
    && typeof props.misses === "number"
    && typeof props.correct === "boolean"
    && functionValue(props.onMiss)
    && functionValue(props.onCorrect)
    && functionValue(props.onContinue);
}

function validateBaseCleaveAdapter(props: unknown): boolean {
  return isRecord(props)
    && (props.word === undefined || isRecord(props.word))
    && isRecord(props.cuts)
    && isRecord(props.misses)
    && functionValue(props.onCutsChange)
    && functionValue(props.onMiss)
    && functionValue(props.onNext);
}

function validateDefinitionBuilder(props: unknown): boolean {
  return isRecord(props)
    && nonEmptyString(props.targetId)
    && nonEmptyString(props.definition)
    && Array.isArray(props.tiles)
    && props.tiles.length > 0
    && stringArray(props.expectedIds)
    && props.expectedIds.length > 0
    && nonEmptyString(props.label)
    && nonEmptyString(props.wordSum)
    && nonEmptyString(props.resultingMeaning)
    && nonEmptyString(props.continueLabel)
    && (props.baseTransformation === undefined || isRecord(props.baseTransformation)
      && [props.baseTransformation.base, props.baseTransformation.stem,
        props.baseTransformation.result, props.baseTransformation.explanation].every(nonEmptyString)
      // A whole-word replacement (comfortable → comfortably) has no appended
      // letters after the transformed stem. The exact result must still match.
      && typeof props.baseTransformation.ending === "string"
      && props.baseTransformation.result === `${props.baseTransformation.stem}${props.baseTransformation.ending}`)
    && functionValue(props.onContinue);
}

function validateCompoundJigsaw(props: unknown): boolean {
  return isRecord(props)
    && Array.isArray(props.targets)
    && props.targets.length > 0
    && props.targets.every((target) => isRecord(target)
      && nonEmptyString(target.canonicalWordId)
      && nonEmptyString(target.word)
      && stringArray(target.components)
      && target.components.length >= 2
      && Array.isArray(target.joins)
      && target.joins.length === target.components.length - 1)
    && functionValue(props.onComplete);
}

function validateMeaningConnection(props: unknown): boolean {
  return isRecord(props)
    && Array.isArray(props.targets)
    && props.targets.length > 0
    && props.targets.every((target) => isRecord(target)
      && nonEmptyString(target.canonicalWordId)
      && nonEmptyString(target.word)
      && nonEmptyString(target.definition))
    && functionValue(props.onComplete);
}

function validateBinSort(props: unknown): boolean {
  return isRecord(props)
    && Array.isArray(props.items)
    && props.items.length > 0
    && props.items.every((item) => isRecord(item) && nonEmptyString(item.id) && nonEmptyString(item.text) && nonEmptyString(item.destination)
      && (item.choiceIds === undefined || (Array.isArray(item.choiceIds) && item.choiceIds.length >= 2
        && item.choiceIds.includes(item.destination) && item.choiceIds.every(nonEmptyString))))
    && Array.isArray(props.bins)
    && props.bins.length > 0
    && props.bins.every((bin) => isRecord(bin) && nonEmptyString(bin.id) && nonEmptyString(bin.label));
}

function validateBalloonPop(props: unknown): boolean {
  if (!isRecord(props) || !Array.isArray(props.words) || !Array.isArray(props.prompts)) return false;
  const words = props.words;
  return words.length >= 2
    && words.every(word => isRecord(word) && nonEmptyString(word.word) && nonEmptyString(word.feedbackReason))
    && props.prompts.length >= words.length
    && props.prompts.every(prompt => isRecord(prompt) && nonEmptyString(prompt.sentence) && nonEmptyString(prompt.answer)
      && prompt.sentence.split("____").length === 2 && words.some(word => word.word === prompt.answer)
      && (prompt.choices === undefined || (Array.isArray(prompt.choices) && prompt.choices.length >= 2
        && prompt.choices.includes(prompt.answer) && prompt.choices.every(choice => words.some(word => word.word === choice)))))
    && typeof props.initialBest === "number" && props.initialBest >= 0
    && functionValue(props.onFinish) && functionValue(props.onContinue);
}

function validateCoverShutter(props: unknown): boolean {
  return isRecord(props)
    && nonEmptyString(props.word)
    && numberArray(props.splitPoints)
    && functionValue(props.onContinue);
}

function validateSentenceDictation(props: unknown): boolean {
  return isRecord(props)
    && nonEmptyString(props.audioText)
    && nonEmptyString(props.correctSentence)
    && typeof props.value === "string"
    && typeof props.checked === "boolean"
    && nonEmptyString(props.stepLabel)
    && functionValue(props.onValueChange)
    && functionValue(props.onCheck)
    && functionValue(props.onContinue);
}

function validateLessonReflection(props: unknown): boolean {
  return isRecord(props)
    && Array.isArray(props.mistakes)
    && nonEmptyString(props.prompt)
    && typeof props.response === "string"
    && functionValue(props.onResponseChange)
    && (props.completionType === "submit" || functionValue(props.onComplete));
}

function validateTransformation(props: unknown): boolean {
  return isRecord(props)
    && nonEmptyString(props.surfaceText)
    && nonEmptyString(props.sourceText)
    && nonEmptyString(props.explanation)
    && functionValue(props.onContinue);
}

function validateHistoricalIntro(props: unknown): boolean {
  return isRecord(props) && isRecord(props.item);
}

function validateColdWordRecall(props: unknown): boolean {
  return isRecord(props)
    && (props.mode === "scheduled_review" || props.mode === "diagnostic_probe")
    && nonEmptyString(props.targetWord)
    && typeof props.value === "string"
    && typeof props.locked === "boolean"
    && nonEmptyString(props.label)
    && functionValue(props.onValueChange)
    && functionValue(props.onLock);
}

function validateErrorRepair(props: unknown): boolean {
  return isRecord(props)
    && isRecord(props.item)
    && typeof props.priorAttempt === "string"
    && typeof props.value === "string"
    && functionValue(props.onChange);
}

function validateGuidedCompatibility(props: unknown): boolean {
  return isRecord(props)
    && isRecord(props.item)
    && (props.variant === "memory_cue" || props.variant === "historical_free_response")
    && typeof props.value === "string"
    && functionValue(props.onChange);
}

function validateCompatibilityNoop(props: unknown): boolean {
  return isRecord(props);
}

function moduleLoader(
  load: () => Promise<Record<string, unknown>>,
  exportName: string,
): () => Promise<RendererModule> {
  return async () => {
    const imported = await load();
    const component = imported[exportName];
    if (typeof component !== "function") throw new Error(`Missing canonical renderer export ${exportName}`);
    return { default: component as ComponentType<Record<string, unknown>> };
  };
}

const teachingPagesRenderer = TeachingPages as ComponentType<Record<string, unknown>>;
const teachingPagesLoader = async (): Promise<RendererModule> => ({ default: teachingPagesRenderer });
const discoveryLoader = moduleLoader(() => import("@/components/adle/morphology/morphology-guided-lesson"), "Discovery");
const familyRevealLoader = moduleLoader(() => import("@/components/adle/morphology/base-word-family-guided-lesson"), "FamilyReveal");
const baseCleaveLoader = moduleLoader(() => import("@/components/adle/morphology/base-word-family-guided-lesson"), "Cleave");
const splitHandleLoader = moduleLoader(() => import("@/components/adle/activities/shared/split-handle"), "SplitHandle");
const definitionBuilderLoader = moduleLoader(() => import("@/components/adle/activities/shared/definition-word-builder"), "DefinitionWordBuilder");
const sentenceSuffixLoader = moduleLoader(() => import("@/components/adle/activities/shared/sentence-suffix-builder"), "SentenceSuffixBuilder");
const ingScrabbleLoader = moduleLoader(() => import("@/components/adle/activities/shared/ing-scrabble"), "IngScrabble");
const transformTargetLoader = moduleLoader(() => import("@/components/adle/activities/shared/split-handle"), "SplitHandle");
const compoundJigsawLoader = moduleLoader(() => import("@/components/adle/morphology/compound-jigsaw-activity"), "CompoundJigsawActivity");
const pluralPairLoader=moduleLoader(()=>import("@/components/adle/morphology/meaning-connection-activity"),"WordPairConnectionActivity");
const meaningConnectionLoader = moduleLoader(() => import("@/components/adle/morphology/meaning-connection-activity"), "MeaningConnectionActivity");
const binSortLoader = moduleLoader(() => import("@/components/adle/activities/shared/bin-sort"), "BinSort");
const balloonPopLoader = moduleLoader(() => import("@/components/adle/activities/balloon-pop"), "BalloonPop");
const coverShutterLoader = moduleLoader(() => import("@/components/adle/activities/shared/cover-shutter"), "CoverShutter");
const sentenceDictationLoader = moduleLoader(() => import("@/components/adle/activities/shared/sentence-dictation"), "SentenceDictation");
const lessonReflectionLoader = moduleLoader(() => import("@/components/adle/activities/lesson-reflection"), "LessonReflection");
const transformationLoader = moduleLoader(() => import("@/components/adle/activities/shared/spelling-transformation-reveal"), "SpellingTransformationReveal");
const historicalIntroLoader = moduleLoader(() => import("@/components/adle/activities/intro-activity"), "IntroActivity");
const coldWordRecallLoader = moduleLoader(() => import("@/components/adle/activities/shared/cold-word-recall"), "ColdWordRecall");
const errorRepairLoader = moduleLoader(() => import("@/components/adle/activities/reflection-activity"), "ReflectionActivity");
const guidedCompatibilityLoader = moduleLoader(() => import("@/components/adle/activities/guided-activity"), "GuidedActivity");
const compatibilityNoopLoader = moduleLoader(() => import("@/components/adle/activities/compatibility-noop"), "CompatibilityNoop");
const dinnerLoader = moduleLoader(() => import("@/components/adle/word-lab/call-it-to-dinner-activity"), "CallItToDinnerActivity");
const detectiveLoader = moduleLoader(() => import("@/components/adle/word-lab/family-tree-detective-activity"), "FamilyTreeDetectiveActivity");

function registration(
  concept: string,
  mode: string,
  catalogueComponent: string | null,
  load: () => Promise<RendererModule>,
  validate: (props: unknown) => boolean,
  runtimeAdapter?: string,
): RendererRegistration {
  return { concept, mode, contractVersion: 1, catalogueComponent, runtimeAdapter, load, validate };
}

export function canonicalActivityContractKey(identity: CanonicalActivityIdentity): string {
  return `${identity.concept}.${identity.mode}@${identity.contractVersion}`;
}

const irregularSentenceLoader = moduleLoader(() => import("@/components/adle/activities/shared/irregular-comparison"), "IrregularSentenceChoice");
const irregularMatchLoader = moduleLoader(() => import("@/components/adle/activities/shared/irregular-comparison"), "IrregularComparisonMatch");
const edCleaverLoader = moduleLoader(() => import("@/components/adle/activities/shared/ed-cleaver"), "EdCleaver");
const edRocketLoader = moduleLoader(() => import("@/components/adle/activities/shared/ed-rocket-choice"), "EdRocketChoice");
const registrations = [
  registration("WORD_ASSEMBLY", "ed_spelling_choice", "MultipleChoice", edRocketLoader, props => isRecord(props) && isRecord(props.question) && Array.isArray(props.question.options) && functionValue(props.onSelected) && functionValue(props.onContinue)),
  registration("BALLOON_POP", "ending_sound", "BalloonPop", balloonPopLoader, props => isRecord(props) && props.soundRounds === true && Array.isArray(props.pool) && Array.isArray(props.initialRounds) && functionValue(props.onRound) && functionValue(props.onContinue)),
  registration("CLEAVER", "ed_transform_target", "SplitHandle", edCleaverLoader, props => isRecord(props) && isRecord(props.word) && isRecord(props.word.facts) && Array.isArray(props.word.facts.parts) && functionValue(props.onProgress) && functionValue(props.onContinue)),
  registration("WORD_ASSEMBLY", "sentence_whole_word", "DefinitionWordBuilder", irregularSentenceLoader, props => isRecord(props) && irregularSentencePayloadValid(props) && functionValue(props.onContinue), "IrregularSentenceChoice"),
  registration("MEANING_MATCH", "comparison_relationship", "MeaningConnectionActivity", irregularMatchLoader, props => isRecord(props) && irregularMatchPayloadValid(props) && functionValue(props.onContinue), "IrregularComparisonMatch"),
  registration("INTRODUCTION", "teaching_page", "TeachingPages", teachingPagesLoader, validateTeachingPages),
  registration("MEANING_DISCOVERY", "prefix", "Discovery", discoveryLoader, validateDiscovery),
  registration("MEANING_DISCOVERY", "suffix", "Discovery", discoveryLoader, validateDiscovery),
  registration("WORD_FAMILY_REVEAL", "base_led_family", "FamilyReveal", familyRevealLoader, validateFamilyReveal),
  registration("CLEAVER", "find_boundaries", "SplitHandle", splitHandleLoader, validateSplitHandle),
  registration("CLEAVER", "transform_target", "SplitHandle", transformTargetLoader, props => isRecord(props) && transformTargetPayloadValid(props) && functionValue(props.onContinue)),
  registration("CLEAVER", "ing_transform_target", "SplitHandle", transformTargetLoader, props => isRecord(props) && isRecord(props.transformation) && (props.transformation.ending === "ing" || props.transformation.ending === "ed") && nonEmptyString(props.transformation.base) && nonEmptyString(props.transformation.result) && isRecord(props.question) && functionValue(props.onContinue)),
  registration("CLEAVER", "isolate_component", "SplitHandle", baseCleaveLoader, validateBaseCleaveAdapter, "Cleave"),
  registration("CALL_IT_TO_DINNER", "reviewed_syllable_and_span", "CallItToDinnerActivity", dinnerLoader,
    props => isRecord(props) && parseDinnerActivityConfig(props.config, props.previewCandidate === true) !== null &&
      functionValue(props.onStateChange) && functionValue(props.onComplete)),
  registration("VOWEL_DETECTIVE", "missing_vowel_and_family", "FamilyTreeDetectiveActivity", detectiveLoader,
    props => isRecord(props) && parseDetectiveActivityConfig(props.config, props.previewCandidate === true) !== null &&
      functionValue(props.onStateChange) && functionValue(props.onComplete)),
  registration("WORD_ASSEMBLY", "definition_word_builder", "DefinitionWordBuilder", definitionBuilderLoader, validateDefinitionBuilder),
  registration("WORD_ASSEMBLY", "sentence_suffix", "DefinitionWordBuilder", sentenceSuffixLoader, props => isRecord(props) && sentenceSuffixPayloadValid(props) && functionValue(props.onContinue), "SentenceSuffixBuilder"),
  registration("SCRABBLE", "ing_tiles", "IngScrabble", ingScrabbleLoader, props => isRecord(props) && isRecord(props.word) && nonEmptyString(props.word.base) && nonEmptyString(props.word.word) && functionValue(props.onComplete) && functionValue(props.onContinue)),
  registration("COMPOUND_JIGSAW", "jigsaw_multi_target", "CompoundJigsawActivity", compoundJigsawLoader, validateCompoundJigsaw),
  registration("MEANING_MATCH","singular_to_plural","MeaningConnectionActivity",pluralPairLoader,props=>isRecord(props)&&Array.isArray(props.pairs)&&props.pairs.length>=1&&props.pairs.length<=6&&props.pairs.every(pair=>isRecord(pair)&&nonEmptyString(pair.pairId)&&isRecord(pair.singular)&&isRecord(pair.plural)&&nonEmptyString(pair.singular.wordId)&&nonEmptyString(pair.singular.senseId)&&nonEmptyString(pair.plural.wordId)&&nonEmptyString(pair.plural.senseId)&&pair.plural.word===String(pair.singular.word)+'s')&&functionValue(props.onComplete),"WordPairConnectionActivity"),
  registration("BALLOON_POP","untimed_sentence_choice","BalloonPop",balloonPopLoader,props=>isRecord(props)&&props.untimed===true&&props.appearance==='archery'&&Array.isArray(props.words)&&props.words.length>=1&&Array.isArray(props.prompts)&&props.prompts.length>=1&&props.prompts.every(p=>isRecord(p)&&nonEmptyString(p.id)&&nonEmptyString(p.answer)&&Array.isArray(p.choices)&&p.choices.length===3&&new Set(p.choices).size===3&&p.choices.includes(p.answer)&&Array.isArray(p.choiceIds)&&p.choiceIds.length===3&&new Set(p.choiceIds).size===3)&&isRecord(props.roundProgress)&&functionValue(props.roundProgress.onCheckpoint)&&functionValue(props.onContinue)),
  registration("MEANING_MATCH", "word_to_definition", "MeaningConnectionActivity", meaningConnectionLoader, validateMeaningConnection),
  registration("MEANING_MATCH", "component_clues", "MeaningConnectionActivity", meaningConnectionLoader, validateMeaningConnection),
  registration("MEANING_SORT", "meaning", "BinSort", binSortLoader, validateBinSort),
  registration("MEANING_SORT", "prefix_form", "BinSort", binSortLoader, validateBinSort),
  registration("BALLOON_POP", "timed_sentence_choice", "BalloonPop", balloonPopLoader, validateBalloonPop),
  registration("COVER_CHECK", "whole_word", "CoverShutter", coverShutterLoader, validateCoverShutter),
  registration("COVER_CHECK", "component_marked", "CoverShutter", coverShutterLoader, validateCoverShutter),
  registration("COVER_CHECK", "ratio_close_policy", "CoverShutter", coverShutterLoader, validateCoverShutter),
  registration("DICTATION", "whole_sentence", "SentenceDictation", sentenceDictationLoader, validateSentenceDictation),
  registration("DICTATION", "two_word_gaps", "SentenceDictation", sentenceDictationLoader, props => isRecord(props) && props.mode === "two_word_gaps"
    && Array.isArray(props.segments) && props.segments.length === 3 && props.segments.every(x => typeof x === "string")
    && Array.isArray(props.targets) && props.targets.length === 2 && props.targets.every(nonEmptyString)
    && Array.isArray(props.values) && props.values.length === 2 && props.values.every(x => typeof x === "string")
    && typeof props.checked === "boolean" && functionValue(props.onValuesChange) && functionValue(props.onCheck) && functionValue(props.onContinue)),
  registration("DICTATION", "paired_word_gaps", "SentenceDictation", sentenceDictationLoader, props => isRecord(props) && props.mode === "paired_word_gaps" && pairedWordGapsPayloadValid(props)
    && Array.isArray(props.values) && props.values.length === 2 && props.values.every(x => typeof x === "string") && typeof props.checked === "boolean"
    && functionValue(props.onValuesChange) && functionValue(props.onCheck) && functionValue(props.onContinue)),
  registration("DICTATION", "single_word_gap", "SentenceDictation", sentenceDictationLoader, props => isRecord(props) && props.mode === "single_word_gap" && nonEmptyString(props.word) && nonEmptyString(props.sentence) && nonEmptyString(props.audioText)
    && typeof props.value === "string" && typeof props.checked === "boolean" && functionValue(props.onValueChange) && functionValue(props.onCheck) && functionValue(props.onContinue)),
  registration("DICTATION", "target_token", "SentenceDictation", sentenceDictationLoader, validateSentenceDictation),
  registration("DICTATION", "target_span", "SentenceDictation", sentenceDictationLoader, validateSentenceDictation),
  registration("LESSON_REFLECTION", "standard_lesson_reflection", "LessonReflection", lessonReflectionLoader, validateLessonReflection),
  registration("TRANSFORMATION", "surface_to_source", "SpellingTransformationReveal", transformationLoader, validateTransformation),
  registration("INTRODUCTION", "historical_generic_read_only", "TeachingPages", historicalIntroLoader, validateHistoricalIntro, "IntroActivity"),
  registration("COLD_WORD_RECALL", "scheduled_review", "ColdWordRecall", coldWordRecallLoader, validateColdWordRecall),
  registration("COLD_WORD_RECALL", "diagnostic_probe", "ColdWordRecall", coldWordRecallLoader, validateColdWordRecall),
  registration("ERROR_REPAIR", "reveal_hide_retry", "ReflectionActivity", errorRepairLoader, validateErrorRepair),
  registration("MEMORY_CUE", "child_authored_cue", "GuidedActivity", guidedCompatibilityLoader, validateGuidedCompatibility),
  registration("MEANING_MATCH", "historical_free_response", "MeaningConnectionActivity", guidedCompatibilityLoader, validateGuidedCompatibility, "GuidedActivity"),
  registration("FREE_WRITING", "first_impression_transfer", null, guidedCompatibilityLoader, validateGuidedCompatibility, "GuidedActivity"),
  registration("FREE_WRITING", "review_transfer", null, guidedCompatibilityLoader, validateGuidedCompatibility, "GuidedActivity"),
  registration("REVIEW_SORT", "compatibility_noop", null, compatibilityNoopLoader, validateCompatibilityNoop, "CompatibilityNoop"),
] as const;

const registry = new Map(registrations.map((entry) => [canonicalActivityContractKey(entry), entry]));

function CanonicalActivityLoadingState() {
  return <div role="status" className="brand-card rounded-3xl p-8 text-center text-sm text-[color:var(--mid)]">Preparing the activity…</div>;
}

// next/dynamic needs stable, module-level component identities so Next can
// preload the corresponding chunks and React can preserve hydration state.
const dynamicRenderers = new Map<string, ComponentType<Record<string, unknown>>>(
  registrations.filter((entry) => canonicalActivityContractKey(entry) !== "INTRODUCTION.teaching_page@1").map((entry) => [
    canonicalActivityContractKey(entry),
    dynamic(entry.load, { loading: CanonicalActivityLoadingState }),
  ]),
);

const eagerRenderers = new Map<string, ComponentType<Record<string, unknown>>>([
  ["INTRODUCTION.teaching_page@1", teachingPagesRenderer],
]);

export function listCanonicalActivityRendererRegistrations(): readonly RendererRegistration[] {
  return registrations;
}

export function createCanonicalActivityBinding(input: CanonicalActivityBinding): CanonicalActivityBinding {
  return input;
}

export function validateCanonicalActivityBinding(binding: CanonicalActivityBinding): CanonicalActivityValidationFailure | null {
  const contractKey = canonicalActivityContractKey(binding);
  const registered = registry.get(contractKey);
  if (!registered) return { code: "ADLE_ACTIVITY_UNKNOWN_CONTRACT", activityId: binding.id, contractKey, detail: "No canonical renderer is registered for this concept, mode, and contract version." };
  let props: unknown;
  try {
    props = binding.createProps(noOpNavigation);
  } catch (error) {
    return { code: "ADLE_ACTIVITY_PROPS_FACTORY_FAILED", activityId: binding.id, contractKey, detail: error instanceof Error ? error.message : "The runtime props factory failed." };
  }
  return registered.validate(props)
    ? null
    : { code: "ADLE_ACTIVITY_INVALID_PAYLOAD", activityId: binding.id, contractKey, detail: `Payload does not satisfy the ${registered.catalogueComponent} v${registered.contractVersion} contract.` };
}

export function validateCanonicalActivitySequence(bindings: readonly CanonicalActivityBinding[]): CanonicalActivityValidationFailure[] {
  return bindings.flatMap((binding) => {
    const failure = validateCanonicalActivityBinding(binding);
    return failure ? [failure] : [];
  });
}

export async function loadCanonicalActivityRenderer(identity: CanonicalActivityIdentity): Promise<ComponentType<Record<string, unknown>>> {
  const contractKey = canonicalActivityContractKey(identity);
  const registered = registry.get(contractKey);
  if (!registered) throw new Error(`Unknown canonical activity contract: ${contractKey}`);
  return (await registered.load()).default;
}

function LazyCanonicalActivity(props: { binding: CanonicalActivityBinding; navigation: CanonicalActivityNavigation }) {
  const contractKey = canonicalActivityContractKey(props.binding);
  const registered = registry.get(contractKey);
  if (!registered) return <CanonicalActivityBlockedState failure={{ code: "ADLE_ACTIVITY_UNKNOWN_CONTRACT", activityId: props.binding.id, contractKey, detail: "No canonical renderer is registered for this activity." }} />;
  const failure = validateCanonicalActivityBinding(props.binding);
  if (failure) return <CanonicalActivityBlockedState failure={failure} />;
  const Renderer = eagerRenderers.get(contractKey) ?? dynamicRenderers.get(contractKey);
  if (!Renderer) return <CanonicalActivityBlockedState failure={{ code: "ADLE_ACTIVITY_UNKNOWN_CONTRACT", activityId: props.binding.id, contractKey, detail: "No canonical renderer is available for this activity." }} />;
  const activity = createElement(Renderer, {
    ...(props.binding.createProps(props.navigation) as Record<string, unknown>),
    key: props.binding.renderKey,
  });
  return props.binding.wrap ? props.binding.wrap(activity) : activity;
}

export function CanonicalActivityRenderer(props: { binding: CanonicalActivityBinding; navigation: CanonicalActivityNavigation }) {
  return <LazyCanonicalActivity {...props} />;
}

export function CanonicalActivityHost(props: {
  spec: CanonicalActivitySpec;
  runtimeProps?: Readonly<Record<string, unknown>>;
  navigation?: CanonicalActivityNavigation;
  wrap?: (activity: ReactNode) => ReactNode;
}) {
  const binding = createCanonicalActivityBinding({
    id: props.spec.id,
    label: props.spec.label,
    concept: props.spec.concept,
    mode: props.spec.mode,
    contractVersion: props.spec.contractVersion,
    renderKey: props.spec.id,
    createProps: () => ({ ...props.spec.payload, ...props.runtimeProps }),
    wrap: props.wrap,
  });
  return <CanonicalActivityRenderer binding={binding} navigation={props.navigation ?? noOpNavigation} />;
}

export function CanonicalActivityBlockedState(props: { failure: CanonicalActivityValidationFailure }) {
  return (
    <section role="alert" data-adle-activity-blocker={props.failure.code} className="brand-card grid gap-3 rounded-3xl p-8 text-center">
      <h2 className="text-xl font-black text-[color:var(--ink)]">This activity is not ready yet</h2>
      <p className="text-sm text-[color:var(--mid)]">Ask your grown-up to try this lesson again later. No answer has been saved.</p>
      {process.env.NODE_ENV !== "production" ? <code className="text-xs text-[color:var(--mid)]">{props.failure.code}: {props.failure.contractKey} — {props.failure.detail}</code> : null}
    </section>
  );
}

export function CanonicalActivityNormalizationBlockedState(props: { blocker: CanonicalActivityNormalizationBlocker }) {
  return (
    <section role="alert" data-adle-activity-blocker={props.blocker.code} className="brand-card grid gap-3 rounded-3xl p-8 text-center">
      <h2 className="text-xl font-black text-[color:var(--ink)]">This activity is not ready yet</h2>
      <p className="text-sm text-[color:var(--mid)]">Ask your grown-up to try this lesson again later. No answer has been saved.</p>
      {process.env.NODE_ENV !== "production" ? <code className="text-xs text-[color:var(--mid)]">{props.blocker.code}: {props.blocker.templateKey || "metadata-free"} — {props.blocker.detail}</code> : null}
    </section>
  );
}
