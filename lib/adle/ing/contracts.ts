import type { LearningItemFact } from "../learning-items";
import { auditCanonicalMorphology } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import { parseSyllableBreakdown } from "@/lib/teaching-dictionary-manager/authoring";
import { ingPredecessorMatches } from "./complete-base";
import { reviewedEdDoublingPattern, reviewedIngDoublingPattern } from "./doubling";

export const ING_ROUTE_ID = "ing_endings_word_lab" as const;
export const ING_ROUTE_KEY = "ing_endings_word_lab:v1" as const;
export const ING_MICRO_SKILLS = [
  "D4_INF_ING_ENDINGS_REGULAR",
  "D4_INF_ING_ENDINGS_DROP_E",
  "D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT",
  "D4_INF_ING_ENDINGS_IE_TO_Y",
] as const;
export const ED_REGULAR_SKILL = "D4_INF_PAST_TENSE_ED_REGULAR" as const;
export const ED_DROP_E_SKILL = "D4_INF_PAST_TENSE_ED_DROP_E" as const;
export const ED_DOUBLING_SKILL = "D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT" as const;
export const ED_Y_TO_I_SKILL = "D4_INF_PAST_TENSE_ED_Y_TO_I" as const;
export const isEdEndingSkill = (skill: unknown): skill is typeof ED_REGULAR_SKILL | typeof ED_DROP_E_SKILL | typeof ED_DOUBLING_SKILL | typeof ED_Y_TO_I_SKILL => skill === ED_REGULAR_SKILL || skill === ED_DROP_E_SKILL || skill === ED_DOUBLING_SKILL || skill === ED_Y_TO_I_SKILL;
export const ENDING_MICRO_SKILLS = [...ING_MICRO_SKILLS,ED_REGULAR_SKILL,ED_DROP_E_SKILL,ED_DOUBLING_SKILL,ED_Y_TO_I_SKILL] as const;
export type IngMicroSkill = typeof ENDING_MICRO_SKILLS[number];
/** The established ending engine serves both suffixes without changing taxonomy. */
export const wordEnding = (skill: string): "ing" | "ed" => isEdEndingSkill(skill) ? "ed" : "ing";

/** Lessons migrated to reviewed, selected-sense Dictionary facts. */
export function usesCanonicalIngFacts(skill: string) {
  return (ENDING_MICRO_SKILLS as readonly string[]).includes(skill);
}
export type IngRule = "regular" | "drop_e" | "double_final_consonant" | "ie_to_y" | "y_to_i";
export type IngDoublingPattern = "short_cvc" | "stressed_final_syllable" | "british_final_l";
export const ING_RULE_FOR_SKILL: Record<IngMicroSkill, IngRule> = {
  D4_INF_PAST_TENSE_ED_Y_TO_I: "y_to_i",
  D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT: "double_final_consonant",
  D4_INF_PAST_TENSE_ED_REGULAR: "regular",
  D4_INF_PAST_TENSE_ED_DROP_E: "drop_e",
  D4_INF_ING_ENDINGS_REGULAR: "regular",
  D4_INF_ING_ENDINGS_DROP_E: "drop_e",
  D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT: "double_final_consonant",
  D4_INF_ING_ENDINGS_IE_TO_Y: "ie_to_y",
};

/** A governed derived word. The base is retained as a spelling fact, not a lesson word. */
export interface IngDictionaryWordV1 {
  /** Additional reviewed senses of this spelling; never extra spelling slots. */
  meaningVariants?: readonly IngDictionaryWordV1[];
  /** Frozen reviewed facts; historical releases intentionally omit these. */
  facts?: import("../inflection/contracts").DegreeWord["facts"];
  baseFacts?: import("../inflection/contracts").DegreeWord["facts"];
  dictationVariant?: { id: string; targetTokenIndex: number; authorityFingerprint: string };
  canonicalWordId: string;
  microSkillKey: IngMicroSkill;
  /** Present on Overview-generated words; omitted by historical releases. */
  senseId?: string;
  pronunciationId?: string;
  pronunciationIpa?: string;
  base: string;
  word: string;
  /** Required for doubling words so the lesson can teach the right pattern. */
  doublingPattern?: IngDoublingPattern;
  completeBaseChoice?: {canonicalWordId:string;senseId:string};
  grammaticalFunction?: import("../ed-sounds/contracts").EdFunction;
  meaning: string;
  dictationSentence: string;
  audioText: string;
  rowStatus: "active" | "draft";
  reviewStatus: "approved_for_first_exposure" | "in_review";
  reviewerRef: string | null;
  approvalRef: string | null;
  sourceRefs: readonly string[];
}
export interface IngLessonWordV1 extends IngDictionaryWordV1 {
  learningItemId: string | null;
}
export interface IngLessonV1 {
  schemaVersion: 1;
  canonicalFactsVersion?: 1;
  sixWordPracticeVersion?: 1 | 2;
  yToIQuestionVersion?: 1;
  teachingPagesVersion?: 3;
  ieToYTeachingVersion?: 1;
  doublingTeaching?: import("./doubling-teaching").DoublingIngTeachingV1;
  regularTeaching?: import("./regular-teaching").RegularIngTeachingV2;
  routeKey: typeof ING_ROUTE_KEY;
  assignmentKey: string;
  authority: "reviewed_content" | "dev_fixture";
  microSkillKey: IngMicroSkill;
  rule: IngRule;
  words: readonly IngLessonWordV1[];
  queuedTargets: readonly { canonicalWordId: string; learningItemId: string }[];
  deferredLearningItemIds: readonly string[];
  teaching: import("../../../components/adle/first-impression/teaching-pages").TeachingPagesConfig;
  reflectionPrompt: string;
}

export function ingStem(base: string, rule: IngRule): string {
  switch (rule) {
    case "regular": return base;
    case "y_to_i": return base.slice(0, -1) + "i";
    case "drop_e": return base.slice(0, -1);
    case "double_final_consonant": return base + base.at(-1);
    case "ie_to_y": return `${base.slice(0, -2)}y`;
  }
}
export function ingWordBlockers(value: IngDictionaryWordV1, fixture = false): string[] {
  const errors: string[] = [];
  if(value.meaningVariants?.some(v=>v.meaningVariants?.length || v.canonicalWordId!==value.canonicalWordId || v.word!==value.word
    ||v.microSkillKey!==value.microSkillKey||!v.senseId||v.senseId===value.senseId||ingWordBlockers(v,fixture).length)
    ||new Set(value.meaningVariants?.map(v=>v.senseId)).size!==(value.meaningVariants?.length??0))errors.push("meaning_variants_invalid");
  const rule = ING_RULE_FOR_SKILL[value.microSkillKey];
  if(isEdEndingSkill(value.microSkillKey)&&!fixture&&(!value.facts||!value.baseFacts||!value.completeBaseChoice?.canonicalWordId||value.completeBaseChoice.senseId!==value.baseFacts.senseId||!["past_tense","past_participle","adjective"].includes(value.grammaticalFunction??"")))errors.push("ed_canonical_function_required");
  if(value.facts||value.baseFacts){
    if(!value.facts||!value.baseFacts||value.facts.senseId!==value.senseId||value.facts.meaning!==value.meaning
      || value.facts.pronunciation.ipa!==value.pronunciationIpa
      || (isEdEndingSkill(value.microSkillKey) ? value.completeBaseChoice?.senseId!==value.baseFacts.senseId : !ingPredecessorMatches(value.facts.parts,value.baseFacts)))
      errors.push("canonical_facts_incomplete");
    for(const [spelling,facts] of [[value.word,value.facts],[value.base,value.baseFacts]] as const)if(facts &&
      (!facts.meaning.trim()||!facts.pronunciation.ipa.trim()||!facts.pronunciation.spokenSyllableCount
        ||facts.pronunciation.stressPattern.split("-").length!==facts.pronunciation.spokenSyllableCount
        ||parseSyllableBreakdown(spelling,facts.spokenDivisions)?.length!==facts.pronunciation.spokenSyllableCount
        ||auditCanonicalMorphology({displayWord:spelling,parts:facts.parts,joins:facts.joins,linkedToFamily:true}).status!=="canonical"))errors.push("canonical_facts_invalid");
  }
  if (!rule || !/^[a-z]+$/.test(value.base) || !/^[a-z]+$/.test(value.word)) return ["word_shape_invalid"];
  if ((value.senseId !== undefined || value.pronunciationId !== undefined || value.pronunciationIpa !== undefined)
    && (!value.senseId?.trim() || !value.pronunciationId?.trim() || !value.pronunciationIpa?.trim()))
    errors.push("sense_identity_incomplete");
  if (value.word !== `${ingStem(value.base, rule)}${wordEnding(value.microSkillKey)}`) errors.push("transformation_invalid");
  if (rule === "drop_e" && (!value.base.endsWith("e") || value.base.endsWith("ie") && !isEdEndingSkill(value.microSkillKey))) errors.push("drop_e_condition_invalid");
  if (rule === "y_to_i" && (!/[^aeiou]y$/.test(value.base) || value.facts && !value.facts.transformations.some(t=>!!t && typeof t === "object" && "type" in t && t.type==="change_final_y_to_i"))) errors.push("y_to_i_condition_invalid");
  if (rule === "ie_to_y" && !value.base.endsWith("ie")) errors.push("ie_condition_invalid");
  if (rule === "double_final_consonant") {
    const cvcEnding = /[aeiou][b-df-hj-np-tv-z]$/.test(value.base);
    if (!value.doublingPattern || !cvcEnding) errors.push("doubling_condition_invalid");
    if (value.facts && (isEdEndingSkill(value.microSkillKey) ? reviewedEdDoublingPattern(value.base,value.baseFacts?.pronunciation) : reviewedIngDoublingPattern(value.base,value.facts.pronunciation))!==value.doublingPattern) errors.push("doubling_stress_invalid");
    if (value.doublingPattern === "british_final_l" && !/[aeiou]l$/.test(value.base)) errors.push("british_final_l_condition_invalid");
    if (!value.senseId && value.doublingPattern === "short_cvc" && (value.base.length > 4 || (value.base.match(/[aeiou]/g) ?? []).length !== 1)) errors.push("short_cvc_condition_invalid");
    if (!value.senseId && value.doublingPattern === "stressed_final_syllable" && value.base.length <= 4) errors.push("stressed_final_syllable_condition_invalid");
  } else if (value.doublingPattern !== undefined) errors.push("unexpected_doubling_pattern");
  const tokens = value.dictationSentence?.toLocaleLowerCase("en-GB").match(/[a-z]+(?:'[a-z]+)*/g) ?? [];
  if (!value.meaning?.trim() || !value.dictationSentence?.trim() || !value.audioText?.trim() || (value.dictationVariant ? !Number.isInteger(value.dictationVariant.targetTokenIndex) || tokens[value.dictationVariant.targetTokenIndex]!==value.word : tokens.filter(token => token === value.word).length !== 1)) errors.push("content_missing");
  if (!Array.isArray(value.sourceRefs) || !value.sourceRefs.length || value.sourceRefs.some(ref => typeof ref !== "string" || !ref.trim())) errors.push("provenance_missing");
  if (!fixture && (value.rowStatus !== "active" || value.reviewStatus !== "approved_for_first_exposure" || !value.reviewerRef || !value.approvalRef || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.canonicalWordId))) errors.push("not_approved");
  return errors;
}

export interface IngSelection {
  ok: true;
  words: IngLessonWordV1[];
  queuedTargets: { canonicalWordId: string; learningItemId: string }[];
  deferredLearningItemIds: string[];
}
export type IngSelectionResult = IngSelection | { ok: false; blockers: string[] };
export type IngLearningItem = Pick<LearningItemFact, "learningItemId" | "childId" | "canonicalWordId" | "microSkillKey" | "itemStatus" | "rowStatus" | "sourceKind" | "intakeOn">;
