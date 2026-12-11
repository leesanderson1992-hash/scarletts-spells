import type { WordDraftPayload } from "./contracts";
import type { CanonicalPart } from "./canonical-morphology";
import { auditCanonicalMorphology } from "./canonical-morphology";
import { canonicalStructureBlockers, generatedWordSum, type ReviewedTransformation } from "./authoring";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";

export type NestedSuffixBase = {
  version: 1;
  parentPartId: string;
  parentFamilyKey: string;
  baseWordId: string;
  baseSenseId: string;
  displayWord: string;
  meaning: string;
  contentVersionId: string;
  parts: CanonicalPart[];
  joins: { afterPartId: string; beforePartId: string; joinType: string }[];
  transformations: ReviewedTransformation[];
  teachingPartId: string;
};
type Morphology = { parts: unknown[]; joins: unknown[]; transformations?: ReviewedTransformation[]; wordSum?: string | null };

export const nestedSuffixPartId = (base: NestedSuffixBase, id = base.teachingPartId) => base.parentPartId + "__" + id;

export function nestedSuffixBaseFacts(base: NestedSuffixBase | undefined) {
  if (!base) return null;
  const { contentVersionId: _version, ...facts } = base;
  void _version;
  return facts;
}

/** Expands a published inner analysis for this suffix lesson only. The parent
 * Dictionary analysis and every prefix lesson keep their complete base. */
export function suffixLessonMorphology<T extends Morphology>(word: string, morphology: T,
  base: NestedSuffixBase | undefined, skill: string): T {
  if (!base || skill !== "D4_MOR_SUFFIXES_ABLE_IBLE") return morphology;
  const fail = () => { throw new Error("Rebuild the nested suffix snapshot from the approved published base."); };
  if (base.version !== 1 || !base.baseWordId || !base.baseSenseId || !base.contentVersionId
    || !base.parentFamilyKey || !base.meaning || !Array.isArray(base.parts) || !Array.isArray(base.joins)
    || !Array.isArray(base.transformations)) return fail();
  const parts = morphology.parts as CanonicalPart[];
  const outer = parts.at(-1);
  if (!outer || outer.id !== base.parentPartId || outer.kind !== "base" || parts.length < 2
    || parts.slice(0, -1).some(p => p.kind !== "prefix")
    || outer.sourceText !== base.displayWord || outer.surfaceText !== base.displayWord
    || base.parts.length < 2 || !base.parts.some(p => p.id === base.teachingPartId && ["base", "root"].includes(p.kind))
    || base.parts.at(-1)?.kind !== "suffix" || !["able", "ible"].includes(base.parts.at(-1)!.sourceText)
    || auditCanonicalMorphology({ parts, joins: morphology.joins, displayWord: word, linkedToFamily: false }).status !== "canonical"
    || auditCanonicalMorphology({ parts: base.parts, joins: base.joins, displayWord: base.displayWord, linkedToFamily: false }).status !== "canonical"
    || (morphology.transformations ?? []).some(t => t.sourcePartId === outer.id)) return fail();
  const inner = base.parts.map(p => ({ ...p, id: nestedSuffixPartId(base, p.id),
    displayRange: { start: outer.displayRange.start + p.displayRange.start, end: outer.displayRange.start + p.displayRange.end } }));
  const expanded = [...parts.slice(0, -1), ...inner];
  if (new Set(expanded.map(p => p.id)).size !== expanded.length) return fail();
  const joins = (morphology.joins as NestedSuffixBase["joins"]).map(j => ({ ...j,
    afterPartId: j.afterPartId === outer.id ? inner.at(-1)!.id : j.afterPartId,
    beforePartId: j.beforePartId === outer.id ? inner[0].id : j.beforePartId }))
    .concat(base.joins.map(j => ({ ...j, afterPartId: nestedSuffixPartId(base, j.afterPartId), beforePartId: nestedSuffixPartId(base, j.beforePartId) })));
  const transformations = [...(morphology.transformations ?? []),
    ...base.transformations.map(t => ({ ...t, sourcePartId: nestedSuffixPartId(base, t.sourcePartId) }))];
  const projected = { ...morphology, parts: expanded, joins, transformations, wordSum: generatedWordSum(expanded, word) };
  if (canonicalStructureBlockers({ rawSegmentation: "", rawPartOfSpeech: "", featureKeys: [], transformationNotes: "", analysisStatus: "approved", reviewNotes: "", ...projected }, word).length) return fail();
  return projected;
}

export const sameNestedSuffixBaseFacts = (a: NestedSuffixBase | undefined, b: NestedSuffixBase | undefined) =>
  fingerprintSnapshotValue(nestedSuffixBaseFacts(a)) === fingerprintSnapshotValue(nestedSuffixBaseFacts(b));

export function suffixPayloadMorphology(payload: Pick<WordDraftPayload, "displayWord" | "canonicalMorphology" | "suffixNestedBase">, skill: string) {
  return suffixLessonMorphology(payload.displayWord, payload.canonicalMorphology, payload.suffixNestedBase, skill);
}
