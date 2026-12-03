import {isRootReviewSkill} from "./root-workflow";
import { canonicalStructureBlockers, generatedWordSum, targetOccurrences } from "./authoring";
import { emptyMorphology } from "./contracts";
import { senseSetErrors } from "./senses";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import type { CanonicalLatinRootFamily } from "@/lib/adle/morphology/latin-root-word-facts";
import { latinRootMorphologyBlocker } from "@/lib/adle/morphology/latin-root-morphology";
import type { LatinRootReviewStatus } from "./latin-root-review-groups";
import type { WordRouteStatus } from "./word-route-status";

export type WordLessonStep = { key: string; label: string; ready: boolean; pending?: boolean; detail: string; href?: string };
export type WordLessonProgress = {
  skillKey: string; senseId: string; status: LatinRootReviewStatus; supportOnly: boolean;
  steps: WordLessonStep[]; blockers: string[]; bulkHref: string;
};

/** Facts are checked independently; publication never stands in for missing dictionary facts. */
export function wordLessonProgress(input: {
  skillKey: string; senseId: string; bundle?: MultiSenseCsvBundle;
  latinFamilies?: readonly CanonicalLatinRootFamily[]; latinStatus?: LatinRootReviewStatus;
  nativeRootFacts?: { family: boolean; parts: boolean; label: string };
  latinIssues?: string[]; publicationIssues?: string[]; activated?: boolean;
  excluded: boolean; assigned: boolean; boundSenseIds: readonly string[];
  route?: WordRouteStatus;
}): WordLessonProgress {
  const { bundle, senseId, skillKey } = input;
  const sense = bundle?.senseSet.senses.find(s => s.id === senseId);
  const pronunciation = bundle?.senseSet.pronunciations.find(p => p.id === sense?.pronunciationId);
  const analysis = bundle?.analyses.find(a => a.senseId === senseId);
  const rootOnly = sense?.partOfSpeech === "root";
  const latin = isRootReviewSkill(skillKey);
  const family = input.latinFamilies?.find(f => f.familyKey === analysis?.familyKey || analysis?.familyLinks?.some(l => l.familyKey === f.familyKey));
  const hasFamily = input.nativeRootFacts?.family ?? (latin ? Boolean(family) : Boolean(analysis?.familyKey || analysis?.familyLinks?.length));
  const meaning = Boolean(sense?.definition.trim() && sense.partOfSpeech && !rootOnly);
  const spoken = Boolean(pronunciation && sense && bundle && !senseSetErrors({
    senses: [sense], pronunciations: [pronunciation],
  }).length);
  const parts = input.nativeRootFacts?.parts ?? Boolean(analysis?.parts.length && analysis.wordSum.trim() &&
    (latin ? family && !latinRootMorphologyBlocker({ ...analysis, root: family.root,
      componentPartId: analysis.familyLinks?.find(l => l.familyKey === family.familyKey)?.componentPartId ?? analysis.componentPartId,
      spelling: bundle!.displayWord }) : !canonicalStructureBlockers({ ...emptyMorphology(), analysisStatus: "approved", parts: analysis.parts,
      joins: analysis.joins, transformations: analysis.transformations, wordSum: analysis.wordSum }, bundle!.displayWord).length
      && analysis.wordSum === generatedWordSum(analysis.parts, bundle!.displayWord)));
  const sentence = Boolean(sense?.dictationSentence && bundle &&
    targetOccurrences(sense.dictationSentence, bundle.displayWord).length === 1 &&
    targetOccurrences(sense.dictationSentence, bundle.displayWord).includes(sense.dictationTargetTokenIndex ?? -1));
  const steps: WordLessonStep[] = [];
  const add = (key: string, label: string, ready: boolean, detail: string, href?: string, pending = false) =>
    steps.push({ key, label, ready, detail, href, ...(pending ? { pending } : {}) });
  add("meaning", "Meaning", meaning, meaning ? sense!.definition : rootOnly ? "Root support entries are teaching ingredients, not spelling targets." : "Approve a clear meaning and part of speech.", "#td-definition");
  add("pronunciation", "British pronunciation and syllables", spoken, spoken ? pronunciation!.ipa : "Review British IPA, spoken syllable count and stress.", "#td-written-syllables");
  add("parts", "Word parts and spelling changes", parts, parts ? analysis!.wordSum : "Review this meaning’s word sum, joins, linking vowels and spelling changes.", "#td-canonical-parts");
  add("family", latin ? "Root family" : "Word family", hasFamily, hasFamily ? latin ? input.nativeRootFacts?.label ?? `${family!.root} — ${family!.meaning}` : "Reviewed family link present." : "Approve the family link for this meaning.", "#td-canonical-parts");
  add("sentence", "Dictation sentence and target word", sentence, sentence ? sense!.dictationSentence! : "Approve a full sentence with this word once and its exact target position.", "#td-dictation");
  if (input.nativeRootFacts) {
    add("introduction", "Introduction and root meaning", meaning && hasFamily, "Uses the approved Greek root and word meaning.");
    add("family_tree", "Family tree and word builder", meaning && spoken && parts && hasFamily, "Uses this meaning’s approved root-family component and word parts.");
    add("root_cut", "Root cutting and meaning match", parts && hasFamily, "Uses the approved root’s visible letters and meaning.");
    add("forge", "Word forge and meaning choices", meaning && parts && hasFamily, "Uses the approved parts, word sum and meanings.");
    add("cover_check", "Cover and check", meaning && spoken && parts, "Uses the approved spelling and pronunciation.");
    add("dictation", "Full-sentence dictation", sentence && spoken && meaning && parts, "Uses the approved sentence and target word.");
    add("reflection", "ADLE reflection", true, "Provided by the Greek lesson template.");
  } else if (latin) {
    add("introduction", "Introduction and root meaning", meaning && hasFamily, "Uses the reviewed word meaning and family root meaning.");
    add("family_tree", "Family tree and word builder", meaning && spoken && parts && hasFamily, "Uses the reviewed family, word parts, meanings and pronunciation.");
    add("spell_class", "Spells class", parts && hasFamily, "Uses the reviewed root and its meaning as the spell ingredient.");
    add("cover_check", "Cover and check", meaning && spoken && parts, "Uses this spelling, meaning and British pronunciation.");
    add("dictation", "Full-sentence dictation", sentence && spoken && meaning && parts, "Uses the reviewed full sentence and target word.");
    add("reflection", "ADLE reflection", true, "The shared ADLE reflection and error feedback are built into the root lesson template.");
  } else {
    add("activities", "Lesson activities", input.route?.contentPreflightReady === true,
      input.route?.blockers.join(" ") || "The native lesson validator must confirm this word’s activities.", undefined, !input.route);
  }
  const bound = input.boundSenseIds.includes(senseId);
  const publishedMeaning = latin && input.latinStatus === "already-live" && !input.excluded && !rootOnly;
  add("approval", "Teaching meaning approval", (input.assigned && bound || publishedMeaning) && !input.excluded,
    input.excluded ? "Deassigned. Family membership will not automatically reassign this word." : publishedMeaning ? "This meaning is approved in the published root lesson." : bound && input.assigned ? "This meaning is approved for this micro-skill." : "Approve this meaning for the lesson in Bulk review.");
  const published = !input.excluded && !rootOnly && (latin ? input.latinStatus === "already-live" : bound && input.route?.administrativeCandidate === true);
  const publicationIssues = input.publicationIssues ?? [];
  add("publication", "Family and lesson publication", published, published ? "This meaning’s current facts are in the published lesson pool." : publicationIssues.join(" ") || "Preview and publish the reviewed lesson update.");
  const activated = latin ? input.activated : input.route?.routeActivated;
  add("activation", "Lesson route enabled", activated === true,
    activated === undefined ? "Native route availability has not been checked yet."
      : activated ? "The lesson route is enabled. Child selection still checks the child’s queue." : "The lesson route needs to be enabled.", undefined, activated === undefined);
  const status: LatinRootReviewStatus = input.excluded ? "excluded" : rootOnly ? "needs-attention"
    : latin ? input.latinStatus ?? "needs-attention"
      : published ? "already-live"
        : input.route?.technicalFacts === "complete" && input.route.editorialApproved && input.assigned && bound ? "ready-to-publish" : "needs-attention";
  return { skillKey, senseId, status, supportOnly: rootOnly, steps,
    blockers: [...new Set([...(input.latinIssues ?? []), ...publicationIssues])],
    bulkHref: `/admin/teaching-dictionary/lesson-updates?skill=${encodeURIComponent(skillKey)}` };
}

/** Native compiler results can arrive later without rerunning dictionary/bulk reads. */
export function withNativeWordLessonProgress(progress: WordLessonProgress, routes: readonly WordRouteStatus[]): WordLessonProgress {
  if (isRootReviewSkill(progress.skillKey)) return progress;
  const route = routes.find(r => r.microSkillKey === progress.skillKey);
  if (!route) return progress;
  const approved = progress.steps.some(s => s.key === "approval" && s.ready);
  const live = approved && route.administrativeCandidate;
  return { ...progress,
    status: progress.status === "excluded" ? "excluded" : live ? "already-live"
      : approved && route.technicalFacts === "complete" && route.editorialApproved ? "ready-to-publish" : "needs-attention",
    steps: progress.steps.map(step => step.key === "activities" ? { ...step, pending: false,
      ready: approved && route.contentPreflightReady,
      detail: !approved ? "Approve this meaning before confirming its native lesson activities." : route.blockers.join(" ") || "The native lesson validator confirms this word’s activities." }
      : step.key === "activation" ? { ...step, pending: false, ready: route.routeActivated,
        detail: route.routeActivated ? "The lesson route is enabled. Child selection still checks the child’s queue." : "The lesson route needs to be enabled." }
      : step.key === "publication" ? { ...step, ready: live,
        detail: live ? "This meaning’s current facts are in the published lesson pool." : step.detail } : step),
  };
}
