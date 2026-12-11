import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { normaliseStressPattern } from "./stress-pattern";
import { evaluateLessonCandidate } from "./lesson-candidate";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import type { WordDraftPayload } from "./contracts";
import type { CanonicalPart, CanonicalJoin } from "./canonical-morphology";
import { UN_PREFIX_SKILL } from "./prefix-content";
import { prefixWorkbookChoiceForPart } from "./prefix-workbook";

export type LessonRevalidationBundle = MultiSenseCsvBundle & { sharedLessonFacts?: {
  ageBand: string; frequencyBand: string; complexityBand: string;
  spokenDivisions: string; hasSchwa: boolean | null;
} };

/** Content used by a lesson, excluding review timestamps and storage IDs.
 * Another meaning on the same spelling cannot invalidate this selection. */
export function lessonFacts(bundle: LessonRevalidationBundle, senseId: string, includeShared = Boolean(bundle.sharedLessonFacts)) {
  const sense = bundle.senseSet.senses.find(s => s.id === senseId);
  const pronunciation = bundle.senseSet.pronunciations.find(p => p.id === sense?.pronunciationId);
  const analysis = bundle.analyses.find(a => a.senseId === senseId);
  const index = new Map(analysis?.parts.map((part, i) => [part.id, i]));
  return {
    spelling: bundle.displayWord, senseId, sense,
    ...(includeShared ? { shared: bundle.sharedLessonFacts } : {}),
    pronunciation: pronunciation ? { ...pronunciation,
      stressPattern: normaliseStressPattern(pronunciation.stressPattern, pronunciation.spokenSyllableCount) } : null,
    analysis: analysis ? {
      parts: analysis.parts.map(p => ({ kind: p.kind, sourceText: p.sourceText, surfaceText: p.surfaceText, gloss: p.gloss })),
      joins: analysis.joins.map(j => ({ after: index.get(j.afterPartId), before: index.get(j.beforePartId), joinType: j.joinType })),
      transformations: analysis.transformations.map(t => ({ ...t, sourcePartId: index.get(t.sourcePartId) })),
      wordSum: analysis.wordSum,
    } : null,
  };
}

export function draftLessonBundle(wordId: string, payload: WordDraftPayload): LessonRevalidationBundle {
  return { wordId, displayWord: payload.displayWord, sourceSenseReviewedAt: "",
    senseSet: payload.senseSet ?? { senses: [], pronunciations: [] },
    sharedLessonFacts: { ageBand: payload.ageBand, frequencyBand: payload.frequencyBand,
      complexityBand: payload.complexityBand, spokenDivisions: payload.writtenSyllableBreakdown ?? "",
      hasSchwa: payload.metadata.has_schwa },
    analyses: Object.values(payload.skillSenseIds ?? {}).map(senseId => ({ senseId,
      parts: payload.canonicalMorphology.parts as CanonicalPart[], joins: payload.canonicalMorphology.joins as CanonicalJoin[],
      transformations: payload.canonicalMorphology.transformations ?? [], wordSum: payload.canonicalMorphology.wordSum,
      familyKey: "", componentPartId: "", relationshipKind: "", requestedSkillKeys: [] })),
  };
}

export function prefixMemberMatchesPublished(member: { base_word: string; base_meaning: string;
  child_friendly_meaning: string; meaning_bin_key: string; prefix_variant: string | null;
  teaching_split_parts: unknown; teaching_split_joins: unknown }, payload: WordDraftPayload, skill: string) {
  const route = payload.routeContents.find(r => r.routeId === "dynamic_prefix_word_lab" && r.microSkillKey === skill);
  if (!route) return false;
  const c = route.content;
  return fingerprintSnapshotValue([member.base_word, member.base_meaning, member.child_friendly_meaning,
    member.meaning_bin_key, member.prefix_variant, member.teaching_split_parts, member.teaching_split_joins]) ===
    fingerprintSnapshotValue([c.baseWord, c.baseMeaning, route.wordMeaning,
      c.meaningBinKey, c.prefixVariant, c.teachingSplitParts, c.teachingSplitJoins]);
}

export function revalidateLessonFacts(input: {
  bundle: LessonRevalidationBundle | undefined; skill: string; selectedSenseId?: string;
  published?: WordDraftPayload;
}) {
  const { bundle, skill, published } = input;
  // Never substitute a different sense when the saved choice was removed.
  const senseId = input.selectedSenseId ?? (bundle?.senseSet.senses.length === 1 ? bundle.senseSet.senses[0].id : undefined);
  const analysis = bundle?.analyses.find(a => a.senseId === senseId);
  const decision = evaluateLessonCandidate({ wordId: bundle?.wordId ?? "", displayWord: bundle?.displayWord ?? "",
    suffixNestedBase: published?.suffixNestedBase,
    skillKey: skill, senseId, senseSet: bundle?.senseSet ?? null,
    morphology: analysis ? { parts: analysis.parts, joins: analysis.joins, transformations: analysis.transformations,
      wordSum: analysis.wordSum, analysisStatus: "approved", reviewStatus: "approved_for_first_exposure" } : null,
    familyLinks: (analysis?.familyLinks?.length ? analysis.familyLinks : analysis?.familyKey ? [analysis] : [])
      .map(link => ({ sense_id: senseId!, family_key: link.familyKey, component_part_id: link.componentPartId,
        relationship_kind: link.relationshipKind })),
  });
  if (!bundle?.sourceSenseReviewedAt || !senseId || decision.status !== "ready") return {
    status: "needs_facts" as const, senseId,
    issues: decision.issues.map(i => i.message).length ? decision.issues.map(i => i.message)
      : ["Review the approved meaning, pronunciation, word parts and family for this lesson."],
  };
  // The old combined un- gloss does not tell the lesson whether this word
  // means Not or Reverse. Keep that genuine editorial choice in Bulk review.
  if (skill === UN_PREFIX_SKILL && !prefixWorkbookChoiceForPart(skill, analysis?.parts[0])) return {
    status: "needs_facts" as const, senseId,
    issues: ["Choose the specific un- prefix meaning: Not or Reverse, in Word parts or the workbook."],
  };
  const publishedSense = published?.skillSenseIds?.[skill];
  const current = published && publishedSense === senseId && fingerprintSnapshotValue(lessonFacts(bundle, senseId)) ===
    fingerprintSnapshotValue(lessonFacts(draftLessonBundle(bundle.wordId, published), senseId, Boolean(bundle.sharedLessonFacts)));
  return { status: current ? "current" as const : "ready_to_publish" as const, senseId, issues: [] as string[] };
}
