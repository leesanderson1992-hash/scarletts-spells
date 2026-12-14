import { diaTeachingScreens } from "./dia-prefix-teaching";
import { meaningForgeWord } from "./meaning-forge";
import type { GuideBeatV1, MorphologyLessonPayloadV1 } from "./payload";
import {
  DEFAULT_PREFIX_CLEAVER_FEEDBACK_POLICY,
  validateDynamicPrefixWordLabPayload,
  type DynamicPrefixLessonPayloadV2,
} from "./dynamic-prefix-word-lab";
import { resolveMorphologyTeachingPages, type ResolvedMorphologyTeachingPages } from "./morphology-teaching-pages";

/**
 * Presents a v2 immutable snapshot through the shared Word Lab mechanics.
 * This is an adapter only: the persisted source remains the v2 payload.
 */
function compileDynamicPrefixRuntime(payload: unknown): MorphologyLessonPayloadV1 | null {
  if (!validateDynamicPrefixWordLabPayload(payload)) return null;
  const snapshot = payload as DynamicPrefixLessonPayloadV2;
  const words = snapshot.words.lesson;
  const isDia = snapshot.microSkillId === "D4_MOR_PREFIXES_DIA";
  const first = words[0];
  if (snapshot.microSkillId === "D4_MOR_PREFIXES_DIA" && words.some(word => !meaningForgeWord(word))) return null;
  const guided = snapshot.activities.guided ?? {
    splitCanonicalWordIds: [first?.canonicalWordId],
    builds: [snapshot.activities.build],
    includeMeaningSort: true,
  };
  const splitWords = guided.splitCanonicalWordIds.map((id) => words.find((word) => word.canonicalWordId === id));
  const builds = guided.builds.map((build) => ({ ...build, word: words.find((word) => word.canonicalWordId === build.canonicalWordId) }));
  if (!first || splitWords.some((word) => !word) || builds.some((build) => !build.word)) return null;
  const bindings = {
    strip: splitWords.map((word) => `guided-strip-${word!.canonicalWordId}`),
    build: builds.map(({ word }) => `guided-build-${word!.canonicalWordId}`),
    meaning: guided.includeMeaningSort ? words.map((word) => `guided-meaning-${word.canonicalWordId}`) : [],
    controlled: words.map((word) => `controlled-${word.canonicalWordId}`),
    dictation: words.map((word) => `dictation-${word.canonicalWordId}`),
  };
  const beats: GuideBeatV1[] = [
    { id: "intro", activityId: "introduction", state: "invite", goal: "notice the prefix", waitFor: "continue", onComplete: "discover" },
    { id: "discover", activityId: "discover", state: "observe", goal: "notice meaning", ...(snapshot.microSkillId === "D4_MOR_PREFIXES_DIA" ? { say: "Forge each word from its meaningful parts. Compare the clues with its meaning today." } : {}), waitFor: "choose", onComplete: "strip-build" },
    { id: "strip-build", activityId: "strip-build", state: "scaffold", goal: "find the parts", waitFor: "split", onComplete: guided.includeMeaningSort ? "meaning-match" : "build-word" },
    ...(guided.includeMeaningSort ? [{ id: "meaning-match", activityId: "meaning-match", state: "interpret" as const, goal: "sort meanings", waitFor: "sort", onComplete: "build-word" }] : []),
    { id: "build-word", activityId: "build-word", state: "scaffold", goal: "build the word", waitFor: "build", onComplete: "controlled-spelling" },
    { id: "controlled-spelling", activityId: "controlled-spelling", state: "withdraw", goal: "remember each word", waitFor: "write", onComplete: "dictation" },
    { id: "dictation", activityId: "dictation", state: "guideSilent", goal: "write the sentence", waitFor: "dictate", onComplete: "reflection" },
    { id: "reflection", activityId: "reflection", state: "reflect", goal: "explain what you noticed", waitFor: "reflect", onComplete: "done" },
  ];
  if (isDia) {
    const next: Record<string, string> = { introduction: "build-word", "build-word": "discover", discover: "strip-build", "strip-build": guided.includeMeaningSort ? "meaning-match" : "controlled-spelling", "meaning-match": "controlled-spelling" };
    for (const beat of beats) if (next[beat.activityId]) beat.onComplete = next[beat.activityId];
  }
  const pedagogy = snapshot.presentationPolicyVersion === "dynamic_prefix_pedagogy_v1";
  const teachingCards = snapshot.activities.introduction.teachingCards?.map(card => {
    if (snapshot.microSkillId !== "D4_MOR_PREFIXES_IN_IM_IL_IR") return card;
    const matching = words.filter(word => word.prefixText === card.text);
    const glosses = [...new Set(matching.map(word => word.parts.find(part => part.role === "prefix")?.gloss).filter(Boolean))];
    if (!glosses.length || glosses.every(gloss => gloss === card.meaning)) return card;
    const word = matching[0];
    return { ...card, meaning: glosses.join("; "), example: {
      prefix: card.text, base: word.baseWord, word: word.displayWord, meaning: word.derivedMeaning,
    } };
  });
  const introScreens = pedagogy && teachingCards ? [
    { id: "prefix", title: snapshot.activities.introduction.title, paragraphs: snapshot.activities.introduction.paragraphs, model: { prefix: first.prefixText ?? snapshot.prefix.text, base: first.baseWord, result: first.displayWord }, ctaLabel: "Study the prefixes" },
    { id: "teaching-cards", title: teachingCards.length === 1 ? "Meet this prefix" : "Meet these prefixes", paragraphs: ["Read the meaning and rule for each prefix."], teachingCards, ctaLabel: "Explore the words" },
    { id: "words", title: "Four words to explore", paragraphs: ["See how each prefix changes its base word."], wordCards: words.map((word) => ({ base: word.baseWord, derived: word.displayWord, meaning: word.derivedMeaning })), ctaLabel: "Watch the meaning change" },
  ] : [{ id: "prefix", title: snapshot.activities.introduction.title, paragraphs: snapshot.activities.introduction.paragraphs, model: { prefix: first.prefixText ?? snapshot.prefix.text, base: first.baseWord, result: first.displayWord }, ctaLabel: snapshot.activities.introduction.profileTitle ? "Meet this prefix family" : "Explore the words" }, snapshot.activities.introduction.profileTitle ? { id: "profile", title: snapshot.activities.introduction.profileTitle, paragraphs: snapshot.activities.introduction.profileParagraphs ?? [], examples: snapshot.activities.introduction.profileExamples, ctaLabel: "Explore the words" } : { id: "words", title: "Four words to explore", paragraphs: ["See how the prefix changes each base word."], wordCards: words.map((word) => ({ base: word.baseWord, derived: word.displayWord, meaning: word.derivedMeaning })), ctaLabel: "Watch the meaning change" }, snapshot.activities.introduction.profileTitle ? { id: "words", title: "Four words to explore", paragraphs: ["See how the prefix family changes each base or root word."], wordCards: words.map((word) => ({ base: word.baseWord, derived: word.displayWord, meaning: word.derivedMeaning })), ctaLabel: "Watch the meaning change" } : { id: "ready", title: "Ready to investigate?", paragraphs: ["Find the prefix and the base word."], ctaLabel: "Start" }];
  const runtime: MorphologyLessonPayloadV1 = {
    schemaVersion: 1, experience: "D4_MOR_GUIDED", contentVersion: snapshot.contentVersion, microSkillId: snapshot.microSkillId, experienceProfile: "word_lab_v1",
    guide: { persona: "prefix_scout", narrationEnabled: true, beats }, words: { anchor: first, lesson: words, stretch: [] },
    activities: [
      { id: "introduction", type: "introduction", assignmentBindings: ["intro-root", "intro-words"], answerVisibility: "teaching", evidenceMode: "none", introScreens, ...(teachingCards ? { teachingCards } : {}) },
      { id: "discover", type: "discovery", assignmentBindings: [], answerVisibility: "teaching", evidenceMode: "none", prefixLabel: snapshot.prefix.label, discoveryCards: snapshot.activities.discovery, ...(snapshot.microSkillId === "D4_MOR_PREFIXES_DIA" ? { discoveryPresentation: "forge_v1" as const } : {}) },
      {
        id: "strip-build",
        type: "strip_build",
        assignmentBindings: bindings.strip,
        answerVisibility: "guided",
        evidenceMode: "guided_completion",
        wordIds: splitWords.map((word) => word!.canonicalWordId),
        cleaverFeedbackPolicy:
          guided.cleaverFeedbackPolicy ?? DEFAULT_PREFIX_CLEAVER_FEEDBACK_POLICY,
      },
      ...(guided.includeMeaningSort ? [{ id: "meaning-match", type: "meaning_sort" as const, assignmentBindings: bindings.meaning, answerVisibility: "guided" as const, evidenceMode: "guided_completion" as const, prefixLabel: snapshot.prefix.label, meaningBins: snapshot.activities.meaningBins, meaningCheckKind: guided.meaningCheckKind ?? "meaning", meaningResultsPresentation: isDia ? "overview_and_reflection" as const : "none" as const, ...(teachingCards ? { teachingCards } : {}) }] : []),
      { id: "build-word", type: "prefix_choice", assignmentBindings: bindings.build, answerVisibility: "guided", evidenceMode: "guided_completion", builds: builds.map(({ word, choices, targetMeaning, baseWord }) => ({ canonicalWordId: word!.canonicalWordId, baseWord: snapshot.microSkillId === "D4_MOR_PREFIXES_DIA" ? baseWord : word!.baseWord, targetMeaning, prefixChoices: choices })), baseWord: snapshot.microSkillId === "D4_MOR_PREFIXES_DIA" ? builds[0].baseWord : builds[0].word!.baseWord, targetMeaning: builds[0].targetMeaning, prefixChoices: builds[0].choices, ...(teachingCards ? { teachingCards } : {}) },
      { id: "controlled-spelling", type: "look_cover_write_check", assignmentBindings: bindings.controlled, answerVisibility: "recall_neutral", evidenceMode: "first_exposure_word", ...(snapshot.activities.controlledPolicy?.coverClosePolicy ? { coverClosePolicy: snapshot.activities.controlledPolicy.coverClosePolicy } : {}) },
      { id: "dictation", type: "sentence_dictation", assignmentBindings: bindings.dictation, answerVisibility: "recall_neutral", evidenceMode: "first_exposure_word", dictationContextPolicyVersion: "dictation_target_context_v1", sentences: snapshot.activities.dictation.map((sentence) => ({ canonicalWordId: sentence.canonicalWordId, targetWord: sentence.targetWord, sentence: sentence.sentence, targetTokenIndex: sentence.targetTokenIndex })) },
      { id: "reflection", type: "reflection", assignmentBindings: [], answerVisibility: "post_submit", evidenceMode: "none", promptKey: snapshot.activities.reflection.promptKey, promptText: snapshot.activities.reflection.promptText, ...(teachingCards ? { teachingCards } : {}) },
    ],
  };
  if (isDia) {
    const order = ["introduction", "build-word", "discover", "strip-build", "meaning-match", "controlled-spelling", "dictation", "reflection"];
    runtime.activities.find(activity => activity.type === "introduction")!.introScreens = diaTeachingScreens(words);
    runtime.activities.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    runtime.guide.beats.sort((a, b) => order.indexOf(a.activityId) - order.indexOf(b.activityId));
  }
  return runtime;
}

/** One JSON-stable authority shared by the live Prefix runtime and snapshot compiler. */
export type ResolvedDynamicPrefixLessonV2 = Readonly<{
  sourcePayload: DynamicPrefixLessonPayloadV2;
  runtimePayload: MorphologyLessonPayloadV1;
  teaching: ResolvedMorphologyTeachingPages;
}>;

export function resolveDynamicPrefixLessonAuthorityV2(payload: unknown): ResolvedDynamicPrefixLessonV2 | null {
  if (!validateDynamicPrefixWordLabPayload(payload)) return null;
  const sourcePayload = JSON.parse(JSON.stringify(payload)) as DynamicPrefixLessonPayloadV2;
  const compiled = compileDynamicPrefixRuntime(sourcePayload);
  const runtimePayload = compiled ? JSON.parse(JSON.stringify(compiled)) as MorphologyLessonPayloadV1 : null;
  return runtimePayload ? { sourcePayload, runtimePayload, teaching: resolveMorphologyTeachingPages(runtimePayload) } : null;
}

export function dynamicPrefixRuntime(payload: unknown): MorphologyLessonPayloadV1 | null {
  return resolveDynamicPrefixLessonAuthorityV2(payload)?.runtimePayload ?? null;
}

export function resolveDynamicPrefixRuntime(
  enabled: boolean,
  items: readonly {
    promptData: Record<string, unknown>;
    sectionKey: string;
    templateKey: string;
    canonicalWordId: string | null;
    targetWord: string | null;
  }[],
): MorphologyLessonPayloadV1 | null {
  if (!enabled) return null;
  const root = items.find((item) => item.promptData.dynamicPrefixActivityId === "intro-root");
  const runtime = dynamicPrefixRuntime(root?.promptData.dynamicPrefixLesson);
  if (!runtime || !hasCompleteDynamicPrefixBindings(items, runtime)) return null;
  return runtime;
}

/** Reject a partially written or mismatched v2 assignment rather than rendering it. */
function hasCompleteDynamicPrefixBindings(
  items: readonly { promptData: Record<string, unknown>; sectionKey: string; templateKey: string; canonicalWordId: string | null; targetWord: string | null }[],
  runtime: MorphologyLessonPayloadV1,
): boolean {
  const words = runtime.words.lesson;
  if (words.length !== 4) return false;
  const strip = runtime.activities.find((activity) => activity.type === "strip_build");
  const prefix = runtime.activities.find((activity) => activity.type === "prefix_choice");
  if (!strip || !prefix) return false;
  const includeMeaningSort = Boolean(runtime.activities.find((activity) => activity.type === "meaning_sort"));
  const splitWords = strip.assignmentBindings.map((binding) => words.find((word) => binding === `guided-strip-${word.canonicalWordId}`));
  const buildWords = prefix.assignmentBindings.map((binding) => words.find((word) => binding === `guided-build-${word.canonicalWordId}`));
  if (splitWords.some((word) => !word) || buildWords.some((word) => !word)) return false;
  const expected = [
    { id: "intro-root", section: "lesson_intro", template: "MICRO_READ_ONLY_INTRO", word: null },
    { id: "intro-words", section: "lesson_intro", template: "LESSON_WORDS_INTRO", word: null },
    ...splitWords.map((word) => ({ id: `guided-strip-${word!.canonicalWordId}`, section: "guided_practice", template: "MOR_STRIP_BUILD", word: word! })),
    ...(includeMeaningSort ? words.map((word) => ({ id: `guided-meaning-${word.canonicalWordId}`, section: "guided_practice", template: "MOR_MEANING_MATCH", word })) : []),
    ...buildWords.map((word) => ({ id: `guided-build-${word!.canonicalWordId}`, section: "guided_practice", template: "MOR_BUILD_WORD", word: word! })),
    ...words.map((word) => ({ id: `controlled-${word.canonicalWordId}`, section: "lesson_production", template: "CONTROLLED_SPELLING", word })),
    ...words.map((word) => ({ id: `dictation-${word.canonicalWordId}`, section: "lesson_dictation", template: "DICTATION_NO_IMAGE", word })),
  ];
  return items.length === expected.length && expected.every(({ id, section, template, word }) => items.some((item) =>
    item.promptData.dynamicPrefixActivityId === id
    && item.sectionKey === section
    && item.templateKey === template
    && (word === null || (item.canonicalWordId === word.canonicalWordId && item.targetWord === word.displayWord)),
  ));
}
