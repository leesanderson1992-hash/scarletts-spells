import { wiseMeaningBin } from "@/lib/adle/morphology/wise-meaning";
import { ousTeachingBaseMeaning } from "./ous-teaching-base-facts";
import { suffixPayloadMorphology } from "./nested-suffix-base-facts";
import { validNestedSuffixPayloads } from "./nested-suffix-base";
import { suffixPersonBaseMeaning } from "./suffix-person-base-facts";
import { canonicalAtionActivityMeaning } from "@/lib/adle/morphology/ation-activity-presentation";
import { suffixImmediateBaseMeaning, suffixImmediateBaseStressPattern } from "./suffix-immediate-base-facts";
import { suffixAdjectiveMeaning } from "./suffix-adjective-source-facts";
import { suffixTeachingPattern } from "@/lib/adle/morphology/suffix-teaching-pattern";
import { suffixCurriculumEnabled, suffixCurriculumDefinition } from "@/lib/adle/morphology/suffix-curriculum";
import { canonicalStructureBlockers } from "./authoring";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WordDraftPayload } from "./contracts";
import { routeBlockers } from "./contracts";
import { auditCanonicalMorphology, type CanonicalPart } from "./canonical-morphology";
import { loadPublishedPrefixPayloads } from "./lesson-revalidation-source";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { loadPublishedWritingAssociations } from "@/lib/writing-engine/whole-writing/knowledge-repository";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { getSharedAffixProfileMapping } from "@/lib/adle/morphology/shared-affix-profile-registry";

/** A published lesson selects one sense; other approved Dictionary meanings
 * for the same spelling remain valid without becoming competing selections. */
export function hasPublishedSuffixSenseBinding(payload: Pick<WordDraftPayload, "skillSenseIds" | "senseSet">,
  skill: string, bindings: readonly { sense_id: string }[]) {
  const selected = payload.skillSenseIds?.[skill];
  return Boolean(selected && payload.senseSet?.senses.some(sense => sense.id === selected)
    && bindings.filter(binding => binding.sense_id === selected).length === 1);
}

/** Word facts come only from the reviewed snapshot. Routes select the lesson
 * meaning group; their copied parts, definitions and base glosses are ignored. */
export function projectPublishedSuffixFacts(payload: WordDraftPayload, skill: string, authorityId = "preflight") {
  const route = payload.routeContents.find(r => r.routeId === "dynamic_affix_word_lab" && r.microSkillKey === skill);
  const senseId = payload.skillSenseIds?.[skill];
  const sense = payload.senseSet?.senses.find(s => s.id === senseId);
  const pronunciation = payload.senseSet?.pronunciations.find(p => p.id === sense?.pronunciationId);
  let morphology: WordDraftPayload["canonicalMorphology"];
  try { morphology = suffixPayloadMorphology(payload, skill); } catch { return null; }
  if (!route || !sense || sense.partOfSpeech === "root" || !pronunciation || !sense.dictationSentence ||
    !morphology || !Array.isArray(morphology.parts) || !Array.isArray(morphology.joins) ||
    morphology.transformations !== undefined && !Array.isArray(morphology.transformations) ||
    canonicalStructureBlockers(morphology, payload.displayWord).length ||
    !Number.isInteger(sense.dictationTargetTokenIndex) || morphology.analysisStatus !== "approved" ||
    auditCanonicalMorphology({ parts: morphology.parts, joins: morphology.joins,
      displayWord: payload.displayWord, linkedToFamily: false }).status !== "canonical") return null;

  const parts = morphology.parts as CanonicalPart[];
  const teachingFamilyPartId = ["D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(skill) && typeof route.content.teachingFamilyPartId === "string"
    ? route.content.teachingFamilyPartId : undefined;
  const anchors = parts.filter(p => p.kind === "base" || p.kind === "root");
  let suffix = parts.at(-1);
  const base = ["D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(skill)
    ? teachingFamilyPartId ? anchors.find(p => p.id === teachingFamilyPartId) : anchors.length === 1 ? anchors[0] : undefined
    : anchors[0];
  const mapping = getSharedAffixProfileMapping(skill);
  const pattern = suffixCurriculumEnabled() && suffixCurriculumDefinition(skill)
    ? suffixTeachingPattern({ skill, word: payload.displayWord, partOfSpeech: sense.partOfSpeech, parts, adjectiveBase: suffixAdjectiveMeaning(payload.suffixAdjectiveSource), teachingFamilyPartId }) : undefined;
  if (pattern === null) return null;
  if (pattern?.targetSuffix) suffix = parts.find(p => p.id === pattern.targetSuffix!.partId);
  if (!base || !suffix || !pattern?.endingOnly && suffix?.kind !== "suffix" || (!pattern && !mapping?.forms.includes(suffix.sourceText.toLowerCase())) ||
    route.content.suffixVariant !== (pattern?.form ?? suffix.surfaceText) || typeof route.content.meaningBinKey !== "string") return null;
  if (skill === "D4_MOR_SUFFIXES_FUL_LESS" && route.content.meaningBinKey !==
    (suffix.sourceText === "ful" ? "full_of" : "without")) return null;
  if (skill === "D4_MOR_SUFFIXES_WISE" && route.content.meaningBinKey !== wiseMeaningBin(suffix.gloss)) return null;
  const targetParts = pattern?.targetSuffix ? parts.slice(0,parts.findIndex(p=>p.id===pattern.targetSuffix!.partId)+1) : parts;
  const adjective = ["D4_MOR_SUFFIXES_ABLY_IBLY", "D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY"].includes(skill) ? suffixAdjectiveMeaning(payload.suffixAdjectiveSource) : undefined;
  if (skill === "D4_MOR_SUFFIXES_ABLY_IBLY" && !(targetParts.length === 2 && /(?:able|ible)$/.test(base.sourceText)) && !adjective) return null;
  if (["D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY"].includes(skill) && targetParts.length > 2 && !adjective) return null;
  const immediateBase = ["D4_MOR_SUFFIXES_MENT", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS"].includes(skill) && suffixCurriculumEnabled() ? suffixImmediateBaseMeaning(payload.suffixImmediateBase) : undefined;
  if (["D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS"].includes(skill) && suffixCurriculumEnabled() && targetParts.length > 2 && !immediateBase) return null;
  if (skill === "D4_MOR_SUFFIXES_ATION" && base.kind === "root" && !immediateBase) return null;
  const personBase = skill === "D4_MOR_SUFFIXES_CIAN_PEOPLE" && suffixCurriculumEnabled() ? suffixPersonBaseMeaning(payload.suffixPersonBase) : undefined;
  // Missing complete person bases retain the approved component meanings.
  const ousBase = skill === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? ousTeachingBaseMeaning(payload.suffixOusBase, targetParts) : undefined;
  const sourceBase = ousBase ?? personBase ?? immediateBase ?? adjective;
  const baseStressPattern = skill === "D4_MOR_SUFFIXES_ATION" ? suffixImmediateBaseStressPattern(payload.suffixImmediateBase) : undefined;
  if (skill === "D4_MOR_SUFFIXES_ATION" && suffixCurriculumEnabled() && !pattern?.targetSuffix
    && !canonicalAtionActivityMeaning({ semanticBaseText: sourceBase?.text ?? base.sourceText,
      baseStressPattern, derivedMeaning: sense.definition, parts: parts.map(p => ({ role: p.kind, sourceText: p.sourceText, gloss: p.gloss })) })) return null;
  // Rebuild the route's duplicated fields for validation, never for authority.
  const canonicalRoute = { ...route, wordMeaning: sense.definition, wordSum: morphology.wordSum, content: { ...route.content,
    ...(typeof route.content.meaningActivity === "string" ? { meaningActivity: route.content.meaningActivity } : {}),
    ...(typeof route.content.meaningActivitySenseId === "string" ? { meaningActivitySenseId: route.content.meaningActivitySenseId } : {}),
    partsMeaningPresentation: route.content.partsMeaningPresentation, partsMeaningExplanation: route.content.partsMeaningExplanation,
    meaningBinKey: route.content.meaningBinKey, semanticBaseText: sourceBase?.text ?? base.sourceText, semanticBaseKind: sourceBase ? "base" : base.kind, baseMeaning: sourceBase?.meaning ?? base.gloss,
    ...(pattern?.endingOnly ? { endingOnly: true } : {}),
    ...(pattern?.targetSuffix ? { targetSuffix: pattern.targetSuffix } : {}),
    suffixVariant: pattern?.form ?? suffix.surfaceText, teachingSplitParts: pattern?.parts ?? parts, teachingSplitJoins: pattern?.joins ?? morphology.joins,
    trueMorphologyParts: parts, trueMorphologyJoins: morphology.joins,
    trueMorphologyTransformations: morphology.transformations } };
  if (routeBlockers(canonicalRoute, payload).length) return null;
  return { payload, ...(baseStressPattern ? { baseStressPattern } : {}), ...(pattern?.targetSuffix ? { targetSuffix: pattern.targetSuffix } : {}), teachingParts: pattern?.parts ?? parts, teachingJoins: pattern?.joins ?? morphology.joins, parts, joins: morphology.joins, transformations: morphology.transformations,
    wordSum: morphology.wordSum, route: canonicalRoute,
    sense: { status: "current" as const, senseId: senseId!, meaning: sense.definition, pronunciation,
      dictationSentence: sense.dictationSentence, dictationTargetTokenIndex: sense.dictationTargetTokenIndex!,
      dictationAuthorityId: authorityId, dictationSourceHash: fingerprintSnapshotValue(sense) } };
}

export async function loadPublishedSuffixRuntimeFacts(db: SupabaseClient, skill: string,
  members: readonly { wordId: string; contentVersionId?: string }[]) {
  const result = new Map<string, NonNullable<ReturnType<typeof projectPublishedSuffixFacts>>>();
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Suffix facts require a verified Dictionary environment.");
  const payloads = await loadPublishedPrefixPayloads(db, skill, members, "dynamic_affix_word_lab");
  const valid = await validNestedSuffixPayloads(db, skill, [...payloads.values()]);
  const ids = [...payloads.keys()];
  if (!ids.length) return result;
  const [bindings, associations, vetoes] = await Promise.all([
    db.from("teaching_dictionary_effective_lesson_sense_bindings").select("canonical_word_id,sense_id")
      .eq("environment_key", environment).eq("micro_skill_key", skill).in("canonical_word_id", ids),
    loadPublishedWritingAssociations(db, environment, ids),
    loadCurrentPairDeassignments({ client: db, environmentKey: environment,
      pairs: ids.map(canonicalWordId => ({ canonicalWordId, microSkillKey: skill })) }),
  ]);
  if (bindings.error) throw new Error("Could not verify the selected suffix meanings.");
  const approved = new Set(associations.filter(a => a.microSkillKey === skill &&
    a.relationshipRole === "demonstrates" && a.rowStatus === "active").map(a => a.canonicalWordId));
  for (const [id, payload] of payloads) {
    if (!valid.has(payload)) continue;
    if (!approved.has(id) || vetoes.has(canonicalPairKey(id, skill))) continue;
    if (!hasPublishedSuffixSenseBinding(payload, skill,
      bindings.data.filter(binding => binding.canonical_word_id === id))) continue;
    const facts = projectPublishedSuffixFacts(payload, skill, members.find(m => m.wordId === id)?.contentVersionId);
    if (facts) result.set(id, facts);
  }
  return result;
}
