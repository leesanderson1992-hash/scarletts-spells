import { canonicalCianActivityMeaning } from "./cian-activity-presentation";
import { canonicalAtionActivityMeaning } from "./ation-activity-presentation";
import { canonicalOusActivityMeaning } from "./ous-activity-presentation";
import { canonicalLyActivityMeaning } from "./ly-activity-presentation";
import { canonicalItyActivityMeaning } from "./ity-activity-presentation";
import { canonicalAlActivityMeaning } from "./al-activity-presentation";
import { SUFFIX_CURRICULUM_VERSION, SUFFIX_SPELLING_PATTERN_SKILLS } from "./suffix-curriculum";
import { nessMeaningFrame } from "./ness-activity-presentation";
import { canonicalMentActivityMeaning, mentMeaningFrame } from "./ment-activity-presentation";
import { canonicalFulLessActivityMeaning } from "./ful-less-activity-presentation";
import type { GuideBeatV1, MorphologyIntroductionScreenV1, MorphologyLessonPayloadV1 } from "./payload";
import { dynamicAffixExpectedItemCount, validateDynamicAffixWordLabPayload, type DynamicAffixLessonPayloadV3 } from "./affix-word-lab";
import { resolveMorphologyTeachingPages, type ResolvedMorphologyTeachingPages } from "./morphology-teaching-pages";

function compileDynamicAffixRuntime(payload: unknown): MorphologyLessonPayloadV1 | null {
  if (!validateDynamicAffixWordLabPayload(payload)) return null;
  const snapshot = payload as DynamicAffixLessonPayloadV3;
  const curriculum = snapshot.activities.introduction.curriculumVersion === SUFFIX_CURRICULUM_VERSION;
  const mentTables = snapshot.microSkillId === "D4_MOR_SUFFIXES_MENT"
    && snapshot.activities.introduction.discoveryTitle === "Discover the suffix -ment";
  const fulLessTables = snapshot.microSkillId === "D4_MOR_SUFFIXES_FUL_LESS"
    && snapshot.activities.introduction.discoveryTitle === "Discover the suffixes -ful and -less";
  const pattern = curriculum && SUFFIX_SPELLING_PATTERN_SKILLS.has(snapshot.microSkillId);
  const introPattern = pattern && snapshot.microSkillId !== "D4_MOR_SUFFIXES_ABLY_IBLY" && !["ly_canonical_suffix", "ous_canonical_suffix", "ation_canonical_suffix", "agent_canonical_suffix", "ion_canonical_suffix", "cian_canonical_suffix"].includes(snapshot.activities.introduction.discoveryMeaningFocus ?? "");
  const words = snapshot.words.lesson.map((word) => ({ ...word, affixPosition: snapshot.affix.position, affixText: word.affixText, affixLabel: word.affixLabel, ...(pattern ? { teachingPattern: true } : {}) }));
  const first = words[0];
  const split = snapshot.activities.guided.splitCanonicalWordIds.map((id) => words.find((word) => word.canonicalWordId === id));
  if (!first || split.some((word) => !word)) return null;
  const term: "suffix" | "prefix" | "ending" = pattern ? "ending" : snapshot.affix.position === "after" ? "suffix" : "prefix";
  const pluralAffix = snapshot.affix.position === "after" && snapshot.affix.label.includes(" and ");
  const affixMeaningSentence = snapshot.activities.introduction.meaningStatement
    ?? `The ${pluralAffix ? "suffixes" : term} ${snapshot.affix.label} ${pluralAffix ? "mean" : "means"} ${snapshot.affix.meaning}.`;
  const reflectionPrompt = curriculum ? snapshot.activities.reflection.promptText : `We have been learning about ${snapshot.affix.label}. How does ${snapshot.affix.label} affect the word when it is added on?`;
  const introScreens: MorphologyIntroductionScreenV1[] = snapshot.affix.position === "after"
    ? [
      {
        id: "affix",
        title: introPattern ? "Suffixes and ending spellings" : "What is a suffix?",
        paragraphs: [
          "A suffix is a group of letters added to the end of a base or root that change the meaning of the word.",
          introPattern ? "An ending spelling can cross a word-part boundary. Use the reviewed word parts to see how each word is formed." : "Each suffix carries its own way to change the word.",
        ],
        model: { prefix: "base word", base: "suffix", result: "Changed word" },
        ctaLabel: introPattern ? "Meet today’s endings" : "Meet today’s suffix",
      },
      {
        id: "today-suffix",
        title: snapshot.activities.introduction.discoveryTitle ?? `Today’s ${pattern ? "ending patterns" : "suffix"}: ${snapshot.affix.label}`,
        paragraphs: [
          ...snapshot.activities.introduction.paragraphs.filter((paragraph) => paragraph !== "A suffix is added to the end of a base or root."),
          ...(snapshot.activities.introduction.ruleExamples ? [] : snapshot.activities.introduction.spellingRules),
        ],
        wordCards: curriculum && !mentTables ? snapshot.activities.introduction.examples.map(example => ({
          base: example.adjective ? `${example.base} → ${example.adjective}` : example.wordSum?.split(" → ")[0] ?? example.base, derived: example.word, meaning: example.teachingNote ?? example.meaning,
        })) : undefined,
        examples: curriculum ? undefined : snapshot.activities.introduction.examples.map((example) => ({
          prefix: example.base,
          base: example.affix,
          word: example.word,
          meaning: example.meaning,
        })),
        ...(snapshot.activities.introduction.discoveryClosing ? {
          sections: [
            ...(mentTables ? [{ paragraphs: [], comparison: { columns: ["Verb", "Noun", "Meaning"],
              rows: snapshot.activities.introduction.examples.map(example => [example.base, example.word, example.teachingNote ?? example.meaning]) } }] : []),
            { paragraphs: [...snapshot.activities.introduction.discoveryClosing] }],
        } : {}),
        ctaLabel: "Meet the words",
      },
      ...(snapshot.activities.introduction.ruleExamples ? [{
        id: "spelling-rules",
        title: "Learn the spelling rules",
        paragraphs: [...snapshot.activities.introduction.spellingRules],
        wordCards: snapshot.activities.introduction.ruleGroups ? undefined : snapshot.activities.introduction.ruleExamples.map(example => ({
          base: example.wordSum?.split(" → ")[0] ?? example.base, derived: example.word, meaning: example.meaning,
        })),
        ...(snapshot.activities.introduction.ruleGroups ? { sections: [
          ...snapshot.activities.introduction.ruleGroups.map((group, index) => ({ heading: group.heading,
            paragraphs: [...group.paragraphs], ...(group.examples.length ? { comparison: fulLessTables && index === 0 ? {
              columns: ["Base word", "-ful", "-less"],
              rows: [...new Set(group.examples.map(example => example.base))].map(base => [base,
                group.examples.find(example => example.base === base && example.affix === "ful")?.word ?? "",
                group.examples.find(example => example.base === base && example.affix === "less")?.word ?? ""]),
            } : {
              columns: snapshot.microSkillId === "D4_MOR_SUFFIXES_ABLY_IBLY" ? ["Base word", "Adjective", "Adverb"] : mentTables && group.examples.some(example => example.teachingNote) ? ["Base word", "New word", "Spelling change"] : ["Base word", "New word"],
              rows: group.examples.map(example => example.adjective ? [example.base, example.adjective, example.word] : mentTables && group.examples.some(item => item.teachingNote)
                ? [example.base, example.word, example.teachingNote ?? ""] : [example.base, example.word]) } } : {}),
            afterParagraphs: [...(group.afterParagraphs ?? [])] })),
          { paragraphs: [...(snapshot.activities.introduction.ruleClosing ?? [])] },
        ] } : {}),
        ctaLabel: "Ready for your challenges?",
      }] : []),
    ]
    : [{
      id: "affix",
      title: snapshot.activities.introduction.title,
      paragraphs: [...snapshot.activities.introduction.paragraphs, ...snapshot.activities.introduction.spellingRules],
      meaningCallout: affixMeaningSentence,
      model: { prefix: first.affixText, base: first.teachingBaseText, result: first.displayWord },
      ctaLabel: "Meet the words",
    }];
  const beats: GuideBeatV1[] = [
    { id: "intro", activityId: "introduction", state: "invite", goal: `notice the ${term}`, waitFor: "continue", onComplete: "discover" },
    { id: "discover", activityId: "discover", state: "observe", goal: "notice meaning", waitFor: "choose", onComplete: "strip-build" },
    { id: "strip-build", activityId: "strip-build", state: "scaffold", goal: "find the parts", waitFor: "split", onComplete: snapshot.activities.guided.includeMeaningSort ? "meaning-match" : "build-word" },
    ...(snapshot.activities.guided.includeMeaningSort ? [{ id: "meaning-match", activityId: "meaning-match", state: "interpret" as const, goal: "compare the meanings", waitFor: "sort", onComplete: "build-word" }] : []),
    { id: "build-word", activityId: "build-word", state: "scaffold", goal: "build the word", waitFor: "build", onComplete: "controlled-spelling" },
    { id: "controlled-spelling", activityId: "controlled-spelling", state: "withdraw", goal: "remember each word", waitFor: "write", onComplete: "dictation" },
    { id: "dictation", activityId: "dictation", state: "guideSilent", goal: "write the sentence", waitFor: "dictate", onComplete: "reflection" },
    { id: "reflection", activityId: "reflection", state: "reflect", goal: "explain what you noticed", waitFor: "reflect", onComplete: "done" },
  ];
  return { schemaVersion: 1, experience: "D4_MOR_GUIDED", contentVersion: snapshot.contentVersion, microSkillId: snapshot.microSkillId, experienceProfile: "word_lab_v1", guide: { persona: "prefix_scout", displayName: snapshot.affix.position === "after" ? "Suffix Scout" : "Prefix Scout", narrationEnabled: true, beats }, words: { anchor: first, lesson: words, stretch: [] }, activities: [
    { id: "introduction", type: "introduction", assignmentBindings: ["intro-root", "intro-words"], answerVisibility: "teaching", evidenceMode: "none", introScreens },
    { id: "discover", type: "discovery", assignmentBindings: [], answerVisibility: "teaching", evidenceMode: "none", prefixLabel: snapshot.affix.label, affixTerm: term, affixPosition: snapshot.affix.position, discoveryCards: snapshot.activities.discovery.map((card) => ({ ...card, prefixLabel: card.affixLabel,
      ...(snapshot.microSkillId === "D4_MOR_SUFFIXES_CIAN_PEOPLE" && snapshot.activities.introduction.discoveryMeaningFocus === "cian_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const, teachingMeaning: card.teachingMeaning ?? canonicalCianActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId)) ?? card.derivedMeaning }
        : snapshot.microSkillId === "D4_MOR_SUFFIXES_ATION" && snapshot.activities.introduction.discoveryMeaningFocus === "ation_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const, teachingMeaning: card.teachingMeaning ?? canonicalAtionActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId)) ?? card.derivedMeaning }
        : snapshot.microSkillId === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && snapshot.activities.introduction.discoveryMeaningFocus === "ous_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const, teachingMeaning: card.meaningActivity ? card.derivedMeaning : card.teachingMeaning ?? canonicalOusActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId)) ?? card.derivedMeaning }
        : snapshot.microSkillId === "D4_MOR_SUFFIXES_LY_ALLY" && snapshot.activities.introduction.discoveryMeaningFocus === "ly_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const, teachingMeaning: card.teachingMeaning ?? canonicalLyActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId)) ?? card.derivedMeaning }
        : snapshot.microSkillId === "D4_MOR_SUFFIXES_ITY" && snapshot.activities.introduction.discoveryMeaningFocus === "ity_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const, teachingMeaning: card.teachingMeaning ?? canonicalItyActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId)) ?? card.derivedMeaning }
        : snapshot.microSkillId === "D4_MOR_SUFFIXES_AL" && snapshot.activities.introduction.discoveryMeaningFocus === "al_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const, teachingMeaning: card.teachingMeaning ?? canonicalAlActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId)) ?? card.derivedMeaning }
        : snapshot.microSkillId === "D4_MOR_SUFFIXES_FUL_LESS" && snapshot.activities.introduction.discoveryMeaningFocus === "ful_less_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const,
          teachingMeaning: card.teachingMeaning ?? canonicalFulLessActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId)) ?? card.derivedMeaning }
        : snapshot.microSkillId === "D4_MOR_SUFFIXES_MENT" && snapshot.activities.introduction.discoveryMeaningFocus === "ment_canonical_suffix"
        ? { meaningSource: "canonical_suffix" as const,
          teachingMeaning: card.teachingMeaning ?? canonicalMentActivityMeaning(words.find(word => word.canonicalWordId === card.canonicalWordId), true) ?? card.derivedMeaning }
        : snapshot.microSkillId === 'D4_MOR_SUFFIXES_NESS' && snapshot.activities.introduction.discoveryMeaningFocus === 'ness_state_quality' ? { teachingMeaning: nessMeaningFrame(card.baseWord) } : snapshot.microSkillId === 'D4_MOR_SUFFIXES_MENT' && snapshot.activities.introduction.discoveryMeaningFocus === 'ment_action_process_result' ? { teachingMeaning: mentMeaningFrame(card.baseMeaning) } : {}) })) },
    { id: "strip-build", type: "strip_build", assignmentBindings: split.map((word) => `guided-strip-${word!.canonicalWordId}`), answerVisibility: "guided", evidenceMode: "guided_completion", wordIds: split.map((word) => word!.canonicalWordId), affixTerm: term, affixPosition: snapshot.affix.position },
    ...(snapshot.activities.guided.includeMeaningSort ? [{ id: "meaning-match", type: "meaning_sort" as const, assignmentBindings: words.map((word) => `guided-meaning-${word.canonicalWordId}`), answerVisibility: "guided" as const, evidenceMode: "guided_completion" as const, wordIds: words.map((word) => word.canonicalWordId), meaningBins: snapshot.activities.meaningBins, prefixLabel: snapshot.affix.label, affixTerm: term, affixPosition: snapshot.affix.position }] : []),
    { id: "build-word", type: "prefix_choice", assignmentBindings: snapshot.activities.guided.builds.map((build) => `guided-build-${build.canonicalWordId}`), answerVisibility: "guided", evidenceMode: "guided_completion", affixTerm: term, affixPosition: snapshot.affix.position, builds: snapshot.activities.guided.builds.map((build) => ({ canonicalWordId: build.canonicalWordId, baseWord: build.baseWord, targetMeaning: build.targetMeaning, prefixChoices: build.choices })), baseWord: snapshot.activities.guided.builds[0].baseWord, targetMeaning: snapshot.activities.guided.builds[0].targetMeaning, prefixChoices: snapshot.activities.guided.builds[0].choices },
    { id: "controlled-spelling", type: "look_cover_write_check", assignmentBindings: words.map((word) => `controlled-${word.canonicalWordId}`), answerVisibility: "recall_neutral", evidenceMode: "first_exposure_word" },
    { id: "dictation", type: "sentence_dictation", assignmentBindings: words.map((word) => `dictation-${word.canonicalWordId}`), answerVisibility: "recall_neutral", evidenceMode: "first_exposure_word", sentences: snapshot.activities.dictation },
    { id: "reflection", type: "reflection", assignmentBindings: [], answerVisibility: "post_submit", evidenceMode: "none", promptKey: snapshot.activities.reflection.promptKey, promptText: reflectionPrompt },
  ] };
}

/**
 * The single resolved authority for Dynamic Affix v3.  The source payload is
 * retained for completion lineage while runtimePayload is exactly what the
 * existing MorphologyGuidedLesson renders, including code-owned teaching and
 * Reflection copy.
 */
export type ResolvedDynamicAffixLessonV3 = Readonly<{
  sourcePayload: DynamicAffixLessonPayloadV3;
  runtimePayload: MorphologyLessonPayloadV1;
  teaching: ResolvedMorphologyTeachingPages;
}>;

export function resolveDynamicAffixLessonAuthorityV3(
  payload: unknown,
): ResolvedDynamicAffixLessonV3 | null {
  if (!validateDynamicAffixWordLabPayload(payload)) return null;
  // This authority is persisted as JSON. Normalize optional `undefined`
  // properties once here so both the live runtime and snapshot compiler see
  // the exact same JSON-representable lesson.
  const sourcePayload = JSON.parse(JSON.stringify(payload)) as DynamicAffixLessonPayloadV3;
  const compiledRuntime = compileDynamicAffixRuntime(sourcePayload);
  const runtimePayload = compiledRuntime
    ? JSON.parse(JSON.stringify(compiledRuntime)) as MorphologyLessonPayloadV1
    : null;
  return runtimePayload
    ? { sourcePayload, runtimePayload, teaching: resolveMorphologyTeachingPages(runtimePayload) }
    : null;
}

export function dynamicAffixRuntime(payload: unknown): MorphologyLessonPayloadV1 | null {
  return resolveDynamicAffixLessonAuthorityV3(payload)?.runtimePayload ?? null;
}

export function resolveDynamicAffixRuntime(enabled: boolean, items: readonly { promptData: Record<string, unknown>; sectionKey: string; templateKey: string; canonicalWordId: string | null; targetWord: string | null }[]): MorphologyLessonPayloadV1 | null {
  if (!enabled) return null;
  const root = items.find((item) => item.promptData.dynamicAffixActivityId === "intro-root");
  const source = root?.promptData.dynamicAffixLesson;
  const runtime = dynamicAffixRuntime(source);
  if (!runtime || !validateDynamicAffixWordLabPayload(source) || items.length !== dynamicAffixExpectedItemCount(source)) return null;
  const required = new Set(["intro-root", "intro-words", ...runtime.activities.flatMap((activity) => activity.assignmentBindings)]);
  return [...required].every((id) => items.some((item) => item.promptData.dynamicAffixActivityId === id)) ? runtime : null;
}
