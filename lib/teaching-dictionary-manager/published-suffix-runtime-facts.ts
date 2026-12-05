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

/** Word facts come only from the reviewed snapshot. Routes select the lesson
 * meaning group; their copied parts, definitions and base glosses are ignored. */
export function projectPublishedSuffixFacts(payload: WordDraftPayload, skill: string, authorityId = "preflight") {
  const route = payload.routeContents.find(r => r.routeId === "dynamic_affix_word_lab" && r.microSkillKey === skill);
  const senseId = payload.skillSenseIds?.[skill];
  const sense = payload.senseSet?.senses.find(s => s.id === senseId);
  const pronunciation = payload.senseSet?.pronunciations.find(p => p.id === sense?.pronunciationId);
  const morphology = payload.canonicalMorphology;
  if (!route || !sense || sense.partOfSpeech === "root" || !pronunciation || !sense.dictationSentence ||
    !morphology || !Array.isArray(morphology.parts) || !Array.isArray(morphology.joins) ||
    morphology.transformations !== undefined && !Array.isArray(morphology.transformations) ||
    canonicalStructureBlockers(morphology, payload.displayWord).length ||
    !Number.isInteger(sense.dictationTargetTokenIndex) || morphology.analysisStatus !== "approved" ||
    auditCanonicalMorphology({ parts: morphology.parts, joins: morphology.joins,
      displayWord: payload.displayWord, linkedToFamily: false }).status !== "canonical") return null;
  const parts = morphology.parts as CanonicalPart[];
  const suffix = parts.at(-1), base = parts.find(p => p.kind === "base" || p.kind === "root");
  const mapping = getSharedAffixProfileMapping(skill);
  if (!base || suffix?.kind !== "suffix" || !mapping?.forms.includes(suffix.sourceText.toLowerCase()) ||
    route.content.suffixVariant !== suffix.surfaceText || typeof route.content.meaningBinKey !== "string") return null;
  if (skill === "D4_MOR_SUFFIXES_FUL_LESS" && route.content.meaningBinKey !==
    (suffix.sourceText === "ful" ? "full_of" : "without")) return null;
  // Rebuild the route's duplicated fields for validation, never for authority.
  const canonicalRoute = { ...route, wordMeaning: sense.definition, wordSum: morphology.wordSum, content: { ...route.content,
    meaningBinKey: route.content.meaningBinKey, semanticBaseText: base.sourceText, semanticBaseKind: base.kind, baseMeaning: base.gloss,
    suffixVariant: suffix.surfaceText, teachingSplitParts: parts, teachingSplitJoins: morphology.joins,
    trueMorphologyParts: parts, trueMorphologyJoins: morphology.joins,
    trueMorphologyTransformations: morphology.transformations } };
  if (routeBlockers(canonicalRoute, payload).length) return null;
  return { payload, parts, joins: morphology.joins, transformations: morphology.transformations,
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
    if (!approved.has(id) || vetoes.has(canonicalPairKey(id, skill))) continue;
    const choices = bindings.data.filter(b => b.canonical_word_id === id &&
      payload.senseSet?.senses.some(sense => sense.id === b.sense_id));
    if (choices.length !== 1 || choices[0].sense_id !== payload.skillSenseIds?.[skill]) continue;
    const facts = projectPublishedSuffixFacts(payload, skill, members.find(m => m.wordId === id)?.contentVersionId);
    if (facts) result.set(id, facts);
  }
  return result;
}
