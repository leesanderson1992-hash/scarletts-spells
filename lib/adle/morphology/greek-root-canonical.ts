import { greekRootWrittenFormValid, type GreekRootWrittenFormFact } from './greek-root-written-form';
import { greekAncestryPath, greekRootAncestryValid, type GreekRootAncestryFact } from './greek-root-ancestry';
import { fingerprintSnapshotValue, canonicalSnapshotJson } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { selectableLearningItems, type LearningItemFact } from "@/lib/adle/learning-items";
import { latinRootMorphologyBlocker } from "@/lib/adle/morphology/latin-root-morphology";

export const GREEK_ROOT_SKILL = "D4_MOR_ROOTS_COMMON_GREEK_ROOTS" as const;
export const GREEK_ROOT_ROUTE = "greek_root_word_lab" as const;
export const GREEK_ROOT_CONTENT_VERSION = "greek_root_word_lab:v1" as const;
export const GREEK_PILOT = [ ["biology", "bio"], ["biography", "bio"], ["geography", "geo"], ["geology", "geo"], ["geothermal", "geo"] ] as const;
export const GREEK_PILOT_SUMS = ["bio + log + y → biology", "bio + graph + y → biography", "geo + graph + y → geography", "geo + log + y → geology", "geo + therm + al → geothermal"];
export type GreekSourceClass = "canonical_reviewed" | "synthetic_fixture";
export interface GreekRootFamilyFact {
  familyKey: string; revision: number; rootWordId: string; rootSenseId: string;
  root: string; meaning: string; origin: string; baseKind: "bound_root";
  microSkillKey: typeof GREEK_ROOT_SKILL; reviewStatus: "approved";
  approvalRef: string; sourceFingerprint: string;
}
export interface GreekRootWordFact {
  rootAncestry?: GreekRootAncestryFact[];
  rootWrittenForms?: GreekRootWrittenFormFact[];
  canonicalWordId: string; spelling: string; dialect: "en-GB"; rowStatus: "active";
  senseId: string; pronunciationId: string; definition: string; partOfSpeech: string;
  ipa: string; spokenSyllableCount: number; stressPattern: string;
  sentence: string; targetTokenIndex: number; morphologyId: string;
  wordSum: string; parts: { id: string; kind: "prefix" | "root" | "base" | "suffix" | "connector"; sourceText: string; surfaceText: string; gloss: string; displayRange: { start: number; end: number } }[];
  joins: unknown[]; transformations: unknown[];
  memberships: { familyKey: string; familyRevision: number; senseId: string; morphologyId: string; componentPartId: string; reviewStatus: "approved" }[];
  reviewStatus: "approved_for_first_exposure"; reviewedAt: string; approvalRef: string;
  sourceFingerprint: string;
}
export interface GreekRootRosterBinding { canonicalWordId: string; senseId: string; familyKey: string; componentPartId: string }
export interface GreekRootCanonicalLessonV1 {
  schemaVersion: 1; routeId: typeof GREEK_ROOT_ROUTE; microSkillKey: typeof GREEK_ROOT_SKILL;
  sourceClass: GreekSourceClass; assignmentKey: string; childId: string;
  facts: { families: GreekRootFamilyFact[]; words: GreekRootWordFact[] };
  roster: GreekRootRosterBinding[];
  lineage: { canonicalWordId: string; learningItemId: string | null; sourceKind: string | null; sourceRef: string | null }[];
  contentVersion: string;
}
export const greekUuid = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
export const greekHash = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const text = (v: unknown): v is string => typeof v === "string" && !!v.trim();
const AUTHENTIC_SOURCE_KINDS = ["verified_misspelling", "probe_miss", "review_ejection", "slippage_reentry", "transfer_confirmation", "parent_verified_contextual_choice"];
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: unknown, names: string[]) => record(v) && Object.keys(v).length === names.length && Object.keys(v).every(k => names.includes(k));
export function greekFactFingerprint(value: { sourceFingerprint: string }) { const { sourceFingerprint: _fingerprint, ...body } = value; void _fingerprint; return fingerprintSnapshotValue(body); }
export function greekWordBlocker(word: GreekRootWordFact, family: GreekRootFamilyFact, binding: GreekRootRosterBinding): string | null {
  try {
    if (!exact(family, ["familyKey","revision","rootWordId","rootSenseId","root","meaning","origin","baseKind","microSkillKey","reviewStatus","approvalRef","sourceFingerprint"]) || family.baseKind !== "bound_root" || family.microSkillKey !== GREEK_ROOT_SKILL || !/^(Ancient |Classical )?Greek( via .+)?$/i.test(family.origin) || family.reviewStatus !== "approved" || !greekUuid(family.rootWordId) || !text(family.familyKey) || !text(family.rootSenseId) || !Number.isSafeInteger(family.revision) || family.revision < 1 || !text(family.root) || !text(family.meaning) || !text(family.approvalRef) || greekFactFingerprint(family) !== family.sourceFingerprint) return "greek_family_authority_invalid";
    if (!exact(word, ["canonicalWordId","spelling","dialect","rowStatus","senseId","pronunciationId","definition","partOfSpeech","ipa","spokenSyllableCount","stressPattern","sentence","targetTokenIndex","morphologyId","wordSum","parts","joins","transformations","memberships","reviewStatus","reviewedAt","approvalRef","sourceFingerprint",...(word.rootAncestry ? ["rootAncestry"] : []),...(word.rootWrittenForms ? ["rootWrittenForms"] : [])]) || !greekUuid(word.canonicalWordId) || !greekUuid(word.morphologyId) || word.dialect !== "en-GB" || word.rowStatus !== "active" || word.reviewStatus !== "approved_for_first_exposure" || !text(word.approvalRef) || !text(word.reviewedAt) || !Number.isFinite(Date.parse(word.reviewedAt)) || greekFactFingerprint(word) !== word.sourceFingerprint) return "greek_word_authority_invalid";
    if (word.partOfSpeech === "root" || word.canonicalWordId === family.rootWordId && word.senseId === family.rootSenseId) return "root_support_not_spelling_target";
    if (![word.senseId, word.pronunciationId, word.definition, word.partOfSpeech, word.ipa, word.stressPattern, word.wordSum].every(text) || !Number.isSafeInteger(word.spokenSyllableCount) || word.spokenSyllableCount < 1 || word.spokenSyllableCount > 20) return "greek_word_facts_incomplete";
    if (!exact(binding, ["canonicalWordId","senseId","familyKey","componentPartId"]) || binding.canonicalWordId !== word.canonicalWordId || binding.senseId !== word.senseId || binding.familyKey !== family.familyKey || !text(binding.componentPartId)) return "greek_roster_binding_invalid";
    if (word.memberships.some(link => !exact(link, ["familyKey","familyRevision","senseId","morphologyId","componentPartId","reviewStatus"]) || !text(link.familyKey) || !text(link.componentPartId) || !Number.isSafeInteger(link.familyRevision) || link.familyRevision < 1 || link.senseId !== word.senseId || link.morphologyId !== word.morphologyId || link.reviewStatus !== "approved")) return "greek_membership_facts_invalid";
    const links = word.memberships.filter(link => link.familyKey === family.familyKey && link.senseId === word.senseId && link.morphologyId === word.morphologyId && link.componentPartId === binding.componentPartId && link.familyRevision === family.revision && link.reviewStatus === "approved");
    if (links.length !== 1 || new Set(word.memberships.map(link => canonicalSnapshotJson(link))).size !== word.memberships.length) return "greek_exact_component_membership_required";
    if (word.parts.some(p => !exact(p, ["id","kind","sourceText","surfaceText","gloss","displayRange"]) || !text(p.gloss) || !exact(p.displayRange, ["start","end"]))) return "greek_part_facts_invalid";
    let offset = 0;
    for (const part of word.parts) { if (part.displayRange.start !== offset || part.displayRange.end !== offset + part.surfaceText.length) return "greek_display_range_invalid"; offset = part.displayRange.end; }
    const ancestry=word.rootAncestry??[];
    if(word.rootAncestry&&(!Array.isArray(ancestry)||ancestry.length!==1||new Set(ancestry.map(a=>greekAncestryPath(a))).size!==ancestry.length))return "greek_root_ancestry_invalid";
    // Each proof is checked against its exact approved root authority by its roster entry.
    if(ancestry.some(a=>a.familyKey!==family.familyKey||greekAncestryPath(a)!==binding.componentPartId||!greekRootAncestryValid(a,word,family)))return "greek_root_ancestry_invalid";
    const nested=ancestry.filter(a=>a.familyKey===family.familyKey&&greekAncestryPath(a)===binding.componentPartId);
    const nestedRoot=nested.length===1&&greekRootAncestryValid(nested[0],word,family);
    const blocker = latinRootMorphologyBlocker({ spelling: word.spelling, root: family.root, componentPartId: binding.componentPartId, parts: word.parts, joins: word.joins, transformations: word.transformations });
    if (blocker && !(blocker==="reviewed_root_component_mismatch"&&nestedRoot)) return blocker;
    const writtenForms=word.rootWrittenForms??[];
    if(word.rootWrittenForms&&(!Array.isArray(writtenForms)||writtenForms.length!==1||!greekRootWrittenFormValid(writtenForms[0],word,family)||writtenForms[0].componentPartId!==binding.componentPartId))return "greek_root_written_form_invalid";
    if ((word.transformations.length || word.parts.some(p => p.sourceText !== p.surfaceText)) && writtenForms.length!==1) return "greek_pilot_unapproved_spelling_transformation";
    if (word.wordSum !== `${word.parts.map(p => p.sourceText).join(" + ")} → ${word.spelling}`) return "greek_shared_word_sum_mismatch";
    const tokens = word.sentence.match(/[\p{L}]+(?:['’ʼ-][\p{L}]+)*/gu) ?? [];
    if (!Number.isSafeInteger(word.targetTokenIndex) || tokens[word.targetTokenIndex]?.toLowerCase() !== word.spelling.toLowerCase() || tokens.filter(t => t.toLowerCase() === word.spelling).length !== 1) return "greek_sentence_target_invalid";
    return null;
  } catch { return "greek_word_facts_invalid"; }
}
function lessonFingerprint(body: Omit<GreekRootCanonicalLessonV1, "contentVersion">) { return `${GREEK_ROOT_CONTENT_VERSION}:${fingerprintSnapshotValue(body)}`; }
export function validateCanonicalGreekRootLesson(value: unknown, options: { allowSynthetic?: boolean } = {}): value is GreekRootCanonicalLessonV1 {
  try {
    if (!exact(value, ["schemaVersion","routeId","microSkillKey","sourceClass","assignmentKey","childId","facts","roster","lineage","contentVersion"])) return false;
    const lesson = value as GreekRootCanonicalLessonV1;
    if (lesson.schemaVersion !== 1 || lesson.routeId !== GREEK_ROOT_ROUTE || lesson.microSkillKey !== GREEK_ROOT_SKILL || !["canonical_reviewed","synthetic_fixture"].includes(lesson.sourceClass) || lesson.sourceClass === "synthetic_fixture" && !options.allowSynthetic || !text(lesson.assignmentKey) || !greekUuid(lesson.childId) || !exact(lesson.facts, ["families","words"]) || lesson.facts.families.length < 1 || lesson.facts.families.length > 2 || lesson.facts.words.length !== 5 || lesson.roster.length !== 5 || lesson.lineage.length !== 5) return false;
    const { families, words } = lesson.facts;
    if (new Set(families.map(f => f.familyKey)).size !== families.length || new Set(words.map(w => w.canonicalWordId)).size !== 5 || new Set(words.map(w => w.spelling)).size !== 5) return false;
    for (const [i, binding] of lesson.roster.entries()) {
      const word = words[i], family = families.find(f => f.familyKey === binding.familyKey);
      if (!family || greekWordBlocker(word, family, binding)) return false;
      const line = lesson.lineage[i];
      if (!exact(line, ["canonicalWordId","learningItemId","sourceKind","sourceRef"]) || line.canonicalWordId !== word.canonicalWordId || (line.learningItemId === null ? line.sourceKind !== null || line.sourceRef !== null : !greekUuid(line.learningItemId) || !AUTHENTIC_SOURCE_KINDS.includes(line.sourceKind ?? "") || !text(line.sourceKind) || !text(line.sourceRef))) return false;
    }
    if (families.some(f => lesson.roster.filter(r => r.familyKey === f.familyKey).length < 1)) return false;
    const authentic = lesson.lineage.filter(l => l.learningItemId !== null);
    if (authentic.length < 2 || new Set(authentic.map(l => l.learningItemId)).size !== authentic.length) return false;
    const { contentVersion: _ignored, ...body } = lesson; void _ignored;
    return lesson.contentVersion === lessonFingerprint(body);
  } catch { return false; }
}
export function prepareCanonicalGreekRootLesson(input: {
  sourceClass: GreekSourceClass; assignmentKey: string; childId: string;
  families: readonly GreekRootFamilyFact[]; words: readonly GreekRootWordFact[];
  roster: readonly GreekRootRosterBinding[]; learningItems: readonly LearningItemFact[];
}, options: { allowSynthetic?: boolean } = {}): { status: "ready"; lesson: GreekRootCanonicalLessonV1 } | { status: "blocked"; reason: string } {
  const blocked = (reason: string) => ({ status: "blocked" as const, reason });
  if (input.sourceClass === "synthetic_fixture" && !options.allowSynthetic) return blocked("synthetic_facts_not_runtime_authority");
  if (input.learningItems.some(item => item.childId === input.childId && item.rowStatus === "active" && item.itemStatus === "paused_parent_review" && input.roster.some(r => r.canonicalWordId === item.canonicalWordId))) return blocked("word_pending_parent_review");
  const demand = selectableLearningItems(input.learningItems).filter(item => item.childId === input.childId && item.microSkillKey === GREEK_ROOT_SKILL && item.sourceKind !== "stretch_selection");
  if (demand.length < 2) return blocked("greek_requires_two_authentic_targets");
  if (!input.roster.some(r => r.canonicalWordId === demand[0].canonicalWordId)) return blocked("oldest_greek_demand_outside_released_pilot");
  if (demand.some((item, i) => demand.findIndex(other => other.canonicalWordId === item.canonicalWordId) !== i)) return blocked("ambiguous_greek_learning_item_lineage");
  const selectedWords = input.roster.map(r => input.words.filter(w => w.canonicalWordId === r.canonicalWordId && w.senseId === r.senseId));
  if (selectedWords.some(matches => matches.length !== 1)) return blocked("greek_exact_reviewed_sense_required");
  const selectedFamilies = [...new Set(input.roster.map(r => r.familyKey))].map(key => input.families.filter(f => f.familyKey === key)).sort((a,b) => (a[0]?.root ?? "").localeCompare(b[0]?.root ?? "", "en"));
  if (selectedFamilies.some(matches => matches.length !== 1)) return blocked("greek_family_revision_ambiguous");
  const words = selectedWords.map(matches => structuredClone(matches[0]));
  const body: Omit<GreekRootCanonicalLessonV1, "contentVersion"> = { schemaVersion: 1, routeId: GREEK_ROOT_ROUTE, microSkillKey: GREEK_ROOT_SKILL, sourceClass: input.sourceClass, assignmentKey: input.assignmentKey, childId: input.childId,
    facts: { families: selectedFamilies.map(matches => structuredClone(matches[0])), words }, roster: structuredClone([...input.roster]),
    lineage: words.map(w => { const item = demand.find(d => d.canonicalWordId === w.canonicalWordId); return { canonicalWordId: w.canonicalWordId, learningItemId: item?.learningItemId ?? null, sourceKind: item?.sourceKind ?? null, sourceRef: item?.sourceRef ?? null }; }) };
  const lesson = { ...body, contentVersion: lessonFingerprint(body) };
  return validateCanonicalGreekRootLesson(lesson, options) ? { status: "ready", lesson } : blocked("greek_canonical_admission_failed");
}

/** Pool facts are canonical authority, independent of child-specific admission. */
export function validateGreekRootDictionaryFacts(c: {families: readonly GreekRootFamilyFact[]; words: readonly GreekRootWordFact[]; roster: readonly GreekRootRosterBinding[]}): boolean {
  try {
    if (c.words.length < 1 || c.words.length > 100 || c.families.length < 1 || c.families.length > 32 || c.roster.length < c.words.length || c.roster.length > 200 || new Set(c.words.map(w => w.canonicalWordId)).size !== c.words.length || new Set(c.words.map(w => w.spelling.toLowerCase())).size !== c.words.length || new Set(c.families.map(f => f.familyKey)).size !== c.families.length || new Set(c.roster.map(r => canonicalSnapshotJson(r))).size !== c.roster.length) return false;
    if (c.words.some(w => !c.roster.some(r => r.canonicalWordId === w.canonicalWordId && r.senseId === w.senseId)) || c.families.some(f => !c.roster.some(r => r.familyKey === f.familyKey))) return false;
    if(c.words.some(w=>w.rootAncestry?.some(a=>!c.roster.some(r=>r.canonicalWordId===w.canonicalWordId&&r.senseId===w.senseId&&r.familyKey===a.familyKey&&r.componentPartId===greekAncestryPath(a)))))return false;
    return c.roster.every(r => {
      const word = c.words.find(w => w.canonicalWordId === r.canonicalWordId && w.senseId === r.senseId), family = c.families.find(f => f.familyKey === r.familyKey);
      return !!word && !!family && !greekWordBlocker(word,family,r);
    });
  } catch { return false; }
}
