import { suffixPersonBaseMeaning } from "@/lib/teaching-dictionary-manager/suffix-person-base-facts";
import { CIAN_TEACHING_EXAMPLES } from "./cian-teaching-examples";
import { loadLegacySuffixRuntimePins } from "./legacy-suffix-runtime-pins";
import { loadCurrentPairDeassignments } from "../word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "../word-skill-relationships/pair-key";
import { canonicalAtionActivityMeaning } from "./ation-activity-presentation";
import type { SuffixSpellingReference } from "@/lib/teaching-dictionary-manager/suffix-spelling-reference-facts";
import { suffixCurriculumDefinition, suffixCurriculumEnabled, suffixCurriculumRuntimeEnabled, suffixReviewFirstEnabled, SUFFIX_CURRICULUM, suffixSkillForNewWork, suffixSkillReadKeys, SUFFIX_CURRICULUM_VERSION, SUFFIX_SKILL_SUCCESSORS } from "./suffix-curriculum";
import { canonicalSuffixIntroduction } from "./canonical-suffix-examples";
import { canonicalSuffixRevalidationEnabled } from "@/lib/teaching-dictionary-manager/lesson-revalidation-scope";
import { loadPublishedSuffixRuntimeFacts, projectPublishedSuffixFacts } from "@/lib/teaching-dictionary-manager/published-suffix-runtime-facts";
import { loadPublishedAffixFacts } from "@/lib/teaching-dictionary-manager/able-ible-published-facts";
import { ABLE_IBLE_SKILL, isSuffixReviewSkill, suffixDictionaryOnly } from "@/lib/teaching-dictionary-manager/able-ible-workbook";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { loadDictationPool } from "@/lib/teaching-dictionary-manager/dictation-pool";
import type { WordDraftPayload } from "@/lib/teaching-dictionary-manager/contracts";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { auditCanonicalMorphology, canonicalWordSum, exactLegacyPartAliases } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { LearningItemFact } from "../learning-items";
import type { MorphologyPartRole, MorphologyWordSnapshot } from "./payload";
import type { DynamicAffixProfile, DynamicAffixWord } from "./affix-word-lab";
import { DYNAMIC_SUFFIX_PROFILE_KEYS, LEGACY_SUFFIX_PROFILE_KEYS } from "./dynamic-suffix-profile-keys";
import { auditDerivedItyCandidates } from "./derived-suffix-candidate-loader";

export { DYNAMIC_SUFFIX_PROFILE_KEYS } from "./dynamic-suffix-profile-keys";

type DynamicSuffixProfileLoadDiagnostic = {
  profileKey: string;
  blockerCode:
    | "dictionary_approval_required"
    | "profile_validation_failed"
    | "member_validation_failed"
    | "micro_skill_not_route_ready"
    | "insufficient_route_ready_candidates";
  memberIndex?: number;
};

type JsonRecord = Record<string, unknown>;
type ProfileRow = {
  id: unknown;
  import_batch_id: unknown;
  source_row_hash: unknown;
  micro_skill_key: unknown;
  suffix_label: unknown;
  suffix_text: unknown;
  suffix_meaning: unknown;
  meaning_bins: unknown;
  include_meaning_sort: unknown;
  suffix_choices: unknown;
  intro_content: unknown;
  reflection_prompt_key: unknown;
  reflection_prompt_text: unknown;
  production_enabled: unknown;
  canonical_teaching_dictionary_suffix_members: unknown;
};
type MemberRow = {
  id: unknown;
  source_row_hash: unknown;
  source_metadata?: unknown;
  canonical_word_id: unknown;
  member_role: unknown;
  suffix_variant: unknown;
  semantic_base_text: unknown;
  semantic_base_kind: unknown;
  base_meaning: unknown;
  new_word_meaning: unknown;
  meaning_bin_key: unknown;
  teaching_split_parts: unknown;
  teaching_split_joins: unknown;
  true_morphology_parts: unknown;
  true_morphology_joins: unknown;
  true_morphology_transformations: unknown;
  transformation_notes: unknown;
  true_morphology_provenance: unknown;
  assignment_eligible: unknown;
  row_status: unknown;
  review_status: unknown;
};
type DictionaryWordRow = {
  id: unknown;
  source_row_hash: unknown;
  display_word: unknown;
  frequency_band: unknown;
  age_band: unknown;
  complexity_band: unknown;
  row_status: unknown;
  review_status: unknown;
};
type DictationRow = {
  id: unknown;
  source_row_hash: unknown;
  canonical_word_id: unknown;
  dictation_sentence: unknown;
  dictation_target_token_index: unknown;
  audio_text: unknown;
  row_status: unknown;
  review_status: unknown;
};
type MetadataRow = {
  canonical_word_id: unknown;
  syllables: unknown;
  phoneme_hint: unknown;
  stress_pattern: unknown;
  has_schwa: unknown;
  row_status: unknown;
  review_status: unknown;
};
type MorphologyRow = {
  canonical_word_id: unknown;
  morphology_parts: unknown;
  morphology_joins: unknown;
  morphology_transformations: unknown;
  word_sum: unknown;
  analysis_status: unknown;
  review_status: unknown;
  row_status: unknown;
};
type DefinitionRow = {
  canonical_word_id: unknown;
  definition: unknown;
  published_at: unknown;
};
type LearningItemRow = {
  id: unknown;
  child_id: unknown;
  canonical_word_id: unknown;
  micro_skill_key: unknown;
  item_status: unknown;
  source_kind: unknown;
  source_ref: unknown;
  source_attempt_text: unknown;
  reteach_priority: unknown;
  ejected_on: unknown;
  intake_on: unknown;
  row_status: unknown;
};
type MicroSkillRow = {
  micro_skill_key: unknown;
  mastery_domain_key: unknown;
  is_active: unknown;
  is_assignable: unknown;
};

const PART_ROLES = new Set<MorphologyPartRole>(["prefix", "base", "root", "suffix", "connector"]);
const JOIN_TYPES = new Set<MorphologyWordSnapshot["joins"][number]["joinType"]>(["none", "space", "hyphen"]);

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function records<T>(value: unknown): T[] {
  return Array.isArray(value) ? value.filter(isRecord) as T[] : [];
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function parts(value: unknown): MorphologyWordSnapshot["parts"] | null {
  if (!Array.isArray(value)) return null;
  const parsed: MorphologyWordSnapshot["parts"] = [];
  for (const candidate of value) {
    if (!isRecord(candidate) || !isRecord(candidate.displayRange)) return null;
    const role = candidate.kind;
    if (
      typeof candidate.id !== "string"
      || typeof candidate.surfaceText !== "string"
      || typeof candidate.sourceText !== "string"
      || typeof role !== "string"
      || !PART_ROLES.has(role as MorphologyPartRole)
      || typeof candidate.displayRange.start !== "number"
      || typeof candidate.displayRange.end !== "number"
      || (candidate.gloss !== undefined && typeof candidate.gloss !== "string")
    ) return null;
    parsed.push({
      id: candidate.id,
      text: candidate.surfaceText,
      sourceText: candidate.sourceText,
      role: role as MorphologyPartRole,
      ...(candidate.gloss ? { gloss: candidate.gloss as string } : {}),
      start: candidate.displayRange.start,
      end: candidate.displayRange.end,
    });
  }
  return parsed;
}

function joins(value: unknown): MorphologyWordSnapshot["joins"] | null {
  if (!Array.isArray(value)) return null;
  const parsed: MorphologyWordSnapshot["joins"] = [];
  for (const candidate of value) {
    if (!isRecord(candidate)) return null;
    const joinType = candidate.joinType;
    if (
      typeof candidate.afterPartId !== "string"
      || typeof candidate.beforePartId !== "string"
      || typeof joinType !== "string"
      || !JOIN_TYPES.has(joinType as MorphologyWordSnapshot["joins"][number]["joinType"])
    ) return null;
    parsed.push({
      afterPartId: candidate.afterPartId,
      beforePartId: candidate.beforePartId,
      joinType: joinType as MorphologyWordSnapshot["joins"][number]["joinType"],
    });
  }
  return parsed;
}

function meaningBins(value: unknown): DynamicAffixProfile["meaningBins"] | null {
  if (!Array.isArray(value)) return null;
  const parsed: DynamicAffixProfile["meaningBins"] = [];
  for (const candidate of value) {
    if (
      !isRecord(candidate)
      || typeof candidate.id !== "string"
      || typeof candidate.label !== "string"
      || typeof candidate.description !== "string"
    ) return null;
    parsed.push({ id: candidate.id, label: candidate.label, description: candidate.description });
  }
  return parsed;
}

function choices(value: unknown): DynamicAffixProfile["choices"] | null {
  if (!Array.isArray(value)) return null;
  const parsed: DynamicAffixProfile["choices"] = [];
  for (const candidate of value) {
    if (
      !isRecord(candidate)
      || typeof candidate.text !== "string"
      || typeof candidate.label !== "string"
      || (candidate.outcome !== null && typeof candidate.outcome !== "string")
      || (candidate.meaning !== null && typeof candidate.meaning !== "string")
      || !["target", "valid_alternative", "unsupported"].includes(String(candidate.status))
    ) return null;
    parsed.push({
      text: candidate.text,
      label: candidate.label,
      outcome: candidate.outcome as string | null,
      meaning: candidate.meaning as string | null,
      status: candidate.status as DynamicAffixProfile["choices"][number]["status"],
    });
  }
  return parsed;
}

function introduction(value: unknown): DynamicAffixProfile["introduction"] | null {
  if (!isRecord(value) || !Array.isArray(value.paragraphs) || !Array.isArray(value.spellingRules) || !Array.isArray(value.examples)) return null;
  if (
    typeof value.title !== "string"
    || value.paragraphs.some((entry) => typeof entry !== "string")
    || value.spellingRules.some((entry) => typeof entry !== "string")
    || (value.meaningStatement !== undefined && typeof value.meaningStatement !== "string")
  ) return null;
  const examples: DynamicAffixProfile["introduction"]["examples"] = [];
  for (const candidate of value.examples) {
    if (
      !isRecord(candidate)
      || typeof candidate.affix !== "string"
      || typeof candidate.base !== "string"
      || typeof candidate.word !== "string"
      || typeof candidate.meaning !== "string"
    ) return null;
    examples.push({
      affix: candidate.affix,
      base: candidate.base,
      word: candidate.word,
      meaning: candidate.meaning,
    });
  }
  return {
    title: value.title,
    paragraphs: value.paragraphs as string[],
    spellingRules: value.spellingRules as string[],
    examples,
    ...(typeof value.meaningStatement === "string" ? { meaningStatement: value.meaningStatement } : {}),
  };
}

/** The review-first release keeps the previous released pool until that
 * micro-skill's revised lesson is deliberately activated. Preflight always
 * checks the proposed canonical curriculum instead of this fallback. */
export async function loadDynamicSuffixProfiles(
  client: SupabaseClient, childId: string, options: Parameters<typeof loadDynamicSuffixProfilesCore>[2] = {},
): ReturnType<typeof loadDynamicSuffixProfilesCore> {
  if (!suffixReviewFirstEnabled() || options.curriculumPreview || options.candidateMembers?.length)
    return loadDynamicSuffixProfilesCore(client, childId, options);
  const legacyKeys = LEGACY_SUFFIX_PROFILE_KEYS.filter(key => !suffixCurriculumRuntimeEnabled(suffixSkillForNewWork(key))
    && (!options.microSkillKeys || options.microSkillKeys.includes(key)));
  const activeKeys = SUFFIX_CURRICULUM.filter(skill => suffixCurriculumRuntimeEnabled(skill.key)
    && (!options.microSkillKeys || options.microSkillKeys.some(key => suffixSkillForNewWork(key) === skill.key))).map(skill => skill.key);
  const [legacy, active] = await Promise.all([
    loadLegacySuffixRuntimePins(client, childId, legacyKeys),
    activeKeys.length ? loadDynamicSuffixProfilesCore(client, childId, { ...options, microSkillKeys: activeKeys })
      : Promise.resolve({ profiles: [], learningItems: [], diagnostics: [], dictionaryReadyWordIds: new Set<string>() }),
  ]);
  return { profiles: [...legacy.profiles, ...active.profiles], learningItems: [...legacy.learningItems, ...active.learningItems],
    diagnostics: active.diagnostics, dictionaryReadyWordIds: new Set([...legacy.dictionaryReadyWordIds, ...active.dictionaryReadyWordIds]) };
}

/** Service-role-only dictionary read; all incomplete suffix facts reject the profile. */
async function loadDynamicSuffixProfilesCore(
  client: SupabaseClient,
  childId: string,
  options: { allowStagingProfiles?: boolean; microSkillKeys?: readonly string[]; dictationSeed?: string; includeDerivedItyCandidates?: boolean;
    allowLegacyAbleIble?: boolean; curriculumPreview?: boolean;
    candidateMembers?: readonly { microSkillKey: string; canonicalWordId: string; content: Record<string, unknown>; wordMeaning: string; dictionary?: WordDraftPayload }[] } = {},
): Promise<{
  profiles: DynamicAffixProfile[];
  learningItems: LearningItemFact[];
  diagnostics: DynamicSuffixProfileLoadDiagnostic[];
  dictionaryReadyWordIds: Set<string>;
}> {
  const canonicalRuntimeEnabled = (skill: string) => canonicalSuffixRevalidationEnabled(skill);
  const profileKeys = DYNAMIC_SUFFIX_PROFILE_KEYS.filter(key =>
    (suffixCurriculumEnabled() ? !SUFFIX_SKILL_SUCCESSORS[key] : (LEGACY_SUFFIX_PROFILE_KEYS as readonly string[]).includes(key))
    && (!options.microSkillKeys || options.microSkillKeys.some(requested => suffixSkillForNewWork(requested) === key)));
  if (!profileKeys.length) return { profiles: [], learningItems: [], diagnostics: [], dictionaryReadyWordIds: new Set() };
  const [
    { data: rawProfiles, error: profileError },
    { data: rawItems, error: itemError },
    { data: rawSkills, error: skillError },
  ] = await Promise.all([
      client.from("canonical_teaching_dictionary_suffix_profiles").select("id,import_batch_id,source_row_hash,micro_skill_key,suffix_label,suffix_text,suffix_meaning,meaning_bins,include_meaning_sort,suffix_choices,intro_content,reflection_prompt_key,reflection_prompt_text,production_enabled,row_status,review_status,canonical_teaching_dictionary_suffix_members(id,source_row_hash,source_metadata,canonical_word_id,member_role,suffix_variant,semantic_base_text,semantic_base_kind,base_meaning,new_word_meaning,meaning_bin_key,teaching_split_parts,teaching_split_joins,true_morphology_parts,true_morphology_joins,true_morphology_transformations,transformation_notes,true_morphology_provenance,assignment_eligible,row_status,review_status)").in("micro_skill_key", profileKeys).eq("row_status", "active").eq("review_status", "approved_for_first_exposure"),
    client.from("adle_learning_items").select("id,child_id,canonical_word_id,micro_skill_key,item_status,source_kind,source_ref,source_attempt_text,reteach_priority,ejected_on,intake_on,row_status").eq("child_id", childId).in("micro_skill_key", [...new Set(profileKeys.flatMap(suffixSkillReadKeys))]).eq("row_status", "active"),
    client.from("micro_skill_catalog").select("micro_skill_key,mastery_domain_key,is_active,is_assignable").in("micro_skill_key", profileKeys),
  ]);
  if (profileError || itemError || skillError) throw new Error(`loadDynamicSuffixProfiles: ${profileError?.message ?? itemError?.message ?? skillError?.message}`);
  const profileRows = records<ProfileRow>(rawProfiles);
  const candidateParts = new Map((options.candidateMembers ?? []).map(candidate =>
    [`${candidate.microSkillKey}:${candidate.canonicalWordId}`, candidate.content]));
  for (const candidate of options.candidateMembers ?? []) {
    const profile = profileRows.find((row) => row.micro_skill_key === candidate.microSkillKey);
    if (!profile) continue;
    const members = records<MemberRow>(profile.canonical_teaching_dictionary_suffix_members);
    const existing = members.find((row) => row.canonical_word_id === candidate.canonicalWordId);
    const facts = candidate.content;
    const member: MemberRow = {
      id: existing?.id ?? `preflight:${candidate.canonicalWordId}`,
      source_row_hash: existing?.source_row_hash ?? "preflight",
      canonical_word_id: candidate.canonicalWordId,
      member_role: existing?.member_role ?? "authentic_target",
      suffix_variant: facts.suffixVariant,
      semantic_base_text: facts.semanticBaseText,
      semantic_base_kind: facts.semanticBaseKind,
      base_meaning: facts.baseMeaning,
      new_word_meaning: candidate.wordMeaning,
      meaning_bin_key: facts.meaningBinKey,
      teaching_split_parts: facts.teachingSplitParts,
      teaching_split_joins: facts.teachingSplitJoins,
      true_morphology_parts: facts.trueMorphologyParts,
      true_morphology_joins: facts.trueMorphologyJoins,
      true_morphology_transformations: facts.trueMorphologyTransformations ?? [],
      transformation_notes: facts.transformationNotes ?? "",
      true_morphology_provenance: facts.trueMorphologyProvenance,
      assignment_eligible: true, row_status: "active", review_status: "approved_for_first_exposure",
    };
    profile.canonical_teaching_dictionary_suffix_members = [
      ...members.filter((row) => row.canonical_word_id !== candidate.canonicalWordId), member,
    ];
  }
  const dictionaryEnvironment = ingReviewEnvironment();
  const deassignedPairs = dictionaryEnvironment ? await loadCurrentPairDeassignments({
    client, environmentKey: dictionaryEnvironment,
    pairs: profileRows.flatMap(profile => records<MemberRow>(profile.canonical_teaching_dictionary_suffix_members)
      .flatMap(member => typeof member.canonical_word_id === "string" && typeof profile.micro_skill_key === "string"
        ? [{ canonicalWordId: member.canonical_word_id, microSkillKey: profile.micro_skill_key }] : [])),
  }) : new Set<string>();
  for (const profile of profileRows) {
    profile.canonical_teaching_dictionary_suffix_members = records<MemberRow>(profile.canonical_teaching_dictionary_suffix_members)
      .filter(member => !deassignedPairs.has(canonicalPairKey(String(member.canonical_word_id), String(profile.micro_skill_key))));
  }
  const itemRows = records<LearningItemRow>(rawItems).map(row => ({ ...row,
    micro_skill_key: typeof row.micro_skill_key === "string" ? suffixSkillForNewWork(row.micro_skill_key) : row.micro_skill_key,
  })).filter(row => !deassignedPairs.has(canonicalPairKey(String(row.canonical_word_id), String(row.micro_skill_key))));
  const routeReadySkillKeys = new Set(
    records<MicroSkillRow>(rawSkills)
      .filter((row) => row.mastery_domain_key === "D4" && row.is_active === true && row.is_assignable === true)
      .map((row) => text(row.micro_skill_key))
      .filter((key): key is string => key !== null),
  );
  const wordIds = [...new Set(profileRows.flatMap((profile) =>
    records<MemberRow>(profile.canonical_teaching_dictionary_suffix_members)
      .map((member) => text(member.canonical_word_id))
      .filter((id): id is string => id !== null),
  ))];
  const readsPublishedDictionary = (skill: unknown) => isSuffixReviewSkill(skill)
    && (dictionaryEnvironment === "staging" || (dictionaryEnvironment === "production" && skill !== ABLE_IBLE_SKILL));
  const loadPublishedDictionary = async () => {
    const wordResult = wordIds.length ? await client.from("canonical_teaching_dictionary_words").select("id,source_row_hash,display_word,frequency_band,age_band,complexity_band,row_status,review_status").in("id", wordIds) : null;
    if (wordResult?.error) throw new Error(`loadDynamicSuffixProfiles dictionary: ${wordResult.error.message}`);
    const wordsById = new Map(records<DictionaryWordRow>(wordResult?.data ?? []).flatMap(word => {
      const id = text(word.id);
      return id ? [[id, word] as const] : [];
    }));
    for (const candidate of options.candidateMembers ?? []) if (candidate.dictionary) {
      const current = wordsById.get(candidate.canonicalWordId);
      if (current) Object.assign(current, { display_word: candidate.dictionary.displayWord, age_band: candidate.dictionary.ageBand,
        frequency_band: candidate.dictionary.frequencyBand, complexity_band: candidate.dictionary.complexityBand,
        source_row_hash: fingerprintSnapshotValue(candidate.dictionary) });
    }
    const dictionaryFactsBySkill = new Map(await Promise.all(profileRows.filter(profile =>
      readsPublishedDictionary(profile.micro_skill_key) && !canonicalRuntimeEnabled(String(profile.micro_skill_key)))
      .map(async profile => {
        const skill = String(profile.micro_skill_key);
        const members = records<MemberRow>(profile.canonical_teaching_dictionary_suffix_members).flatMap(member => {
          const wordId = text(member.canonical_word_id);
          const word = wordId ? text(wordsById.get(wordId)?.display_word) : null;
          const contentVersionId = isRecord(member.source_metadata) ? text(member.source_metadata.contentVersionId) : null;
          return wordId && word && contentVersionId ? [{ wordId, word, contentVersionId }] : [];
        });
        return [skill, await loadPublishedAffixFacts(client, skill, members)] as const;
      })));
    const frozenFactsBySkill = new Map(await Promise.all(profileRows.filter(profile =>
      canonicalRuntimeEnabled(String(profile.micro_skill_key))).map(async profile => {
        const skill = String(profile.micro_skill_key);
        const members = records<MemberRow>(profile.canonical_teaching_dictionary_suffix_members).flatMap(member => {
          const wordId = text(member.canonical_word_id);
          const contentVersionId = isRecord(member.source_metadata) ? text(member.source_metadata.contentVersionId) : null;
          return wordId && contentVersionId ? [{ wordId, contentVersionId }] : [];
        });
        return [skill, await loadPublishedSuffixRuntimeFacts(client, skill, members)] as const;
      })));
    return { wordsById, dictionaryFactsBySkill, frozenFactsBySkill };
  };

  const legacyWordIds = [...new Set(profileRows.filter(profile => !canonicalRuntimeEnabled(String(profile.micro_skill_key)))
    .flatMap(profile => records<MemberRow>(profile.canonical_teaching_dictionary_suffix_members).flatMap(m => text(m.canonical_word_id) ? [String(m.canonical_word_id)] : [])))];
  // Published-fact checks only need the member IDs and display spellings.
  // Dictation and the remaining legacy facts can load while those checks run.
  const [{ wordsById, dictionaryFactsBySkill, frozenFactsBySkill }, [
    { data: rawDictations, error: dictationError },
    { data: rawMetadata, error: metadataError },
    { data: rawMorphology, error: morphologyError },
    { data: rawDefinitions, error: definitionError },
  ], pool] = await Promise.all([
    loadPublishedDictionary(),
    legacyWordIds.length ? Promise.all([
      client.from("canonical_teaching_dictionary_dictation_sentences").select("id,source_row_hash,canonical_word_id,dictation_sentence,dictation_target_token_index,audio_text,row_status,review_status").in("canonical_word_id", legacyWordIds),
      client.from("canonical_teaching_dictionary_word_metadata").select("canonical_word_id,syllables,phoneme_hint,stress_pattern,has_schwa,row_status,review_status").in("canonical_word_id", legacyWordIds),
      client.from("canonical_teaching_dictionary_word_morphology").select("canonical_word_id,morphology_parts,morphology_joins,morphology_transformations,word_sum,analysis_status,review_status,row_status").in("canonical_word_id", legacyWordIds).eq("row_status", "active"),
      client.from("teaching_dictionary_definition_versions").select("canonical_word_id,definition,published_at").in("canonical_word_id", legacyWordIds).is("route_id", null).order("published_at", { ascending: false }),
    ]) : Array.from({ length: 4 }, () => ({ data: [], error: null })),
    loadDictationPool(client, legacyWordIds, options.dictationSeed ?? `${childId}:${new Date().toISOString().slice(0,10)}`, options.candidateMembers),
  ]);
  if (dictationError || metadataError || morphologyError || definitionError) throw new Error(`loadDynamicSuffixProfiles dictionary: ${dictationError?.message ?? metadataError?.message ?? morphologyError?.message ?? definitionError?.message}`);

  const dictations = records<DictationRow>(rawDictations);
  const metadata = records<MetadataRow>(rawMetadata);
  const morphology = records<MorphologyRow>(rawMorphology);
  const definitions = records<DefinitionRow>(rawDefinitions);
  const dictationsByWordId = new Map<string, DictationRow[]>();
  for (const row of dictations) {
    const id = text(row.canonical_word_id);
    if (id) dictationsByWordId.set(id, [...(dictationsByWordId.get(id) ?? []), row]);
  }
  const metadataByWordId = new Map<string, MetadataRow[]>();
  for (const row of metadata) {
    const id = text(row.canonical_word_id);
    if (id) metadataByWordId.set(id, [...(metadataByWordId.get(id) ?? []), row]);
  }
  const morphologyByWordId = new Map(morphology.flatMap((row) => {
    const id = text(row.canonical_word_id);
    return id ? [[id, row] as const] : [];
  }));
  const definitionByWordId = new Map<string, string>();
  for (const row of definitions) {
    const id = text(row.canonical_word_id);
    const definition = text(row.definition);
    if (id && definition && !definitionByWordId.has(id)) definitionByWordId.set(id, definition);
  }

  for (const candidate of options.candidateMembers ?? []) if (candidate.dictionary) {
    metadataByWordId.set(candidate.canonicalWordId, [{ canonical_word_id: candidate.canonicalWordId,
      ...candidate.dictionary.metadata, row_status: "active", review_status: "approved_for_first_exposure" }]);
  }
  const dictionaryReadyWordIds = new Set<string>();
  const profiles: DynamicAffixProfile[] = [];
  const diagnostics: DynamicSuffixProfileLoadDiagnostic[] = [];
  for (const row of profileRows) {
    const profileKey = text(row.micro_skill_key) ?? "invalid_profile";
    if (!routeReadySkillKeys.has(profileKey)) {
      diagnostics.push({ profileKey, blockerCode: "micro_skill_not_route_ready" });
      continue;
    }
    const bins = meaningBins(row.meaning_bins);
    const declaredChoices = choices(row.suffix_choices);
    const intro = introduction(row.intro_content);
    const members = records<MemberRow>(row.canonical_teaching_dictionary_suffix_members);
    if (
      !bins
      || !declaredChoices
      || !intro
      || typeof row.include_meaning_sort !== "boolean"
      || !text(row.suffix_label)
      || !text(row.suffix_text)
      || !text(row.suffix_meaning)
      || !text(row.reflection_prompt_key)
      || !text(row.reflection_prompt_text)
    ) {
      diagnostics.push({ profileKey, blockerCode: "profile_validation_failed" });
      continue;
    }
    const canonicalRuntime = canonicalRuntimeEnabled(profileKey);
    const strict = canonicalRuntime || readsPublishedDictionary(profileKey) && suffixDictionaryOnly(profileKey) && !options.allowLegacyAbleIble;
    const words = new Map<string, DynamicAffixWord>();
    const wordClasses = new Map<string, string>();
    const spellingReferenceSets = new Map<string, readonly SuffixSpellingReference[]>();
    for (const [memberIndex, storedMember] of members.entries()) {
      let member = storedMember;
      const canonicalWordId = text(member.canonical_word_id);
      const candidate = (options.candidateMembers ?? []).find(c => c.microSkillKey === profileKey && c.canonicalWordId === canonicalWordId);
      const frozen = canonicalRuntime ? candidate?.dictionary ? projectPublishedSuffixFacts(candidate.dictionary, profileKey)
        : canonicalWordId ? frozenFactsBySkill.get(profileKey)?.get(canonicalWordId) : undefined : undefined;
      const dictionary = frozen ?? (canonicalRuntime ? undefined : canonicalWordId ? dictionaryFactsBySkill.get(profileKey)?.get(canonicalWordId) : undefined);
      const storedWord = canonicalWordId ? wordsById.get(canonicalWordId) : undefined;
      const word = frozen && storedWord ? { ...storedWord, display_word: frozen.payload.displayWord,
        age_band: frozen.payload.ageBand, frequency_band: frozen.payload.frequencyBand, complexity_band: frozen.payload.complexityBand } : storedWord;
      if (frozen) {
        const c = frozen.route.content;
        member = { ...member, suffix_variant: c.suffixVariant, meaning_bin_key: c.meaningBinKey,
          semantic_base_text: c.semanticBaseText, semantic_base_kind: c.semanticBaseKind, base_meaning: c.baseMeaning,
          new_word_meaning: frozen.sense.meaning, teaching_split_parts: frozen.teachingParts, teaching_split_joins: frozen.teachingJoins,
          true_morphology_parts: frozen.parts, true_morphology_joins: frozen.joins,
          true_morphology_transformations: frozen.transformations, transformation_notes: frozen.payload.metadata.morphology_notes,
          true_morphology_provenance: { source: "published canonical Dictionary snapshot", status: "reviewed" } };
      }
      if (strict && !dictionary) {
        diagnostics.push({ profileKey, blockerCode: "dictionary_approval_required", memberIndex });
        continue;
      }
      const dictation = dictionary ? {
        id: dictionary.sense.dictationAuthorityId, source_row_hash: dictionary.sense.dictationSourceHash,
        dictation_sentence: dictionary.sense.dictationSentence, audio_text: dictionary.sense.dictationSentence,
        dictation_target_token_index: dictionary.sense.dictationTargetTokenIndex,
      } : canonicalWordId
        ? pool.get(canonicalWordId) ?? dictationsByWordId.get(canonicalWordId)?.find((entry) => entry.row_status === "active" && entry.review_status === "approved_for_first_exposure")
        : undefined;
      const wordMetadata = frozen ? frozen.payload.metadata : canonicalWordId
        ? metadataByWordId.get(canonicalWordId)?.find((entry) => entry.row_status === "active" && entry.review_status === "approved_for_first_exposure")
        : undefined;
      const displayWord = text(word?.display_word);
      const teachingParts = parts(member.teaching_split_parts);
      const canonical = canonicalWordId ? morphologyByWordId.get(canonicalWordId) : undefined;
      const candidateContent = frozen ? frozen.route.content : candidateParts.get(`${profileKey}:${canonicalWordId}`);
      const legacyParts = canonical?.morphology_parts;
      const compatibleParts = profileKey === "D4_MOR_SUFFIXES_TION" ? exactLegacyPartAliases(legacyParts) : null;
      const canonicalParts = candidateContent?.trueMorphologyParts ?? dictionary?.parts ?? compatibleParts ?? legacyParts;
      // Older approved rows can have source/surface letters but no reviewed
      // glosses or ranges. Keep their reviewed suffix member as the teaching
      // authority until Overview is converted. A typed but conflicting
      // Overview still blocks instead of falling back to the old member.
      const legacyPartialOverview = Array.isArray(canonicalParts) && canonicalParts.length > 0
        && canonicalParts.every((part) => isRecord(part)
          && !("gloss" in part) && !("displayRange" in part));
      const canonicalIntent = !legacyPartialOverview && Array.isArray(canonicalParts)
        && canonicalParts.some((part) =>
          isRecord(part) && ("sourceText" in part || "surfaceText" in part));
      const canonicalAudit = canonicalIntent && displayWord ? auditCanonicalMorphology({
        parts: canonicalParts, joins: candidateContent?.trueMorphologyJoins ?? dictionary?.joins ?? canonical?.morphology_joins,
        displayWord, linkedToFamily: false,
      }) : null;
      if (!candidateContent && !dictionary && canonicalIntent && (canonical?.analysis_status !== "approved" ||
        canonical?.review_status !== "approved_for_first_exposure" || canonicalAudit?.status !== "canonical" ||
        canonical?.word_sum !== canonicalWordSum(canonicalParts as Parameters<typeof canonicalWordSum>[0], displayWord!) ||
        !definitionByWordId.has(canonicalWordId!))) {
        diagnostics.push({ profileKey, blockerCode: "member_validation_failed", memberIndex });
        continue;
      }
      const reviewedCanonical = canonicalIntent && canonicalAudit?.status === "canonical";
      const canonicalBase = reviewedCanonical && Array.isArray(canonicalParts)
        ? canonicalParts.find((part) => isRecord(part) && (part.kind === "base" || part.kind === "root"))
        : null;
      const semanticBaseText = frozen ? text(frozen.route.content.semanticBaseText) : ["D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_ABLY_IBLY", "D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS", "D4_MOR_SUFFIXES_CIAN_PEOPLE"].includes(profileKey) && candidateContent ? text(candidateContent.semanticBaseText) : canonicalBase && isRecord(canonicalBase)
        ? text(canonicalBase.sourceText) : text(member.semantic_base_text);
      const semanticBaseKind = frozen ? frozen.route.content.semanticBaseKind : profileKey === "D4_MOR_SUFFIXES_ABLY_IBLY" && candidateContent ? candidateContent.semanticBaseKind : canonicalBase && isRecord(canonicalBase)
        ? canonicalBase.kind : member.semantic_base_kind;
      const baseMeaning = frozen ? text(frozen.route.content.baseMeaning) : ["D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_ABLY_IBLY", "D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS", "D4_MOR_SUFFIXES_CIAN_PEOPLE"].includes(profileKey) && candidateContent ? text(candidateContent.baseMeaning) : canonicalBase && isRecord(canonicalBase)
        ? text(canonicalBase.gloss) : text(member.base_meaning);
      const derivedMeaning = dictionary?.sense.meaning ?? (!candidateContent && reviewedCanonical ? definitionByWordId.get(canonicalWordId!) : text(member.new_word_meaning));
      const trueParts = parts(reviewedCanonical ? canonicalParts : member.true_morphology_parts);
      const teachingJoins = joins(member.teaching_split_joins);
      const trueJoins = joins(candidateContent?.trueMorphologyJoins ?? dictionary?.joins ?? (reviewedCanonical ? canonical?.morphology_joins : member.true_morphology_joins));
      const suffixPart = teachingParts?.find((part) => part.role === "suffix");
      const teachingBase = teachingParts?.filter((part) => part.role !== "suffix").map((part) => part.text).join("") ?? "";
      const split = teachingParts?.filter((part) => part.role === "suffix").map((part) => part.start) ?? [];
      const dictationSentence = text(dictation?.dictation_sentence);
      const audioText = text(dictation?.audio_text);
      const provenance = reviewedCanonical
        ? { source: "approved Teaching Dictionary Overview", status: "reviewed" }
        : isRecord(member.true_morphology_provenance) ? member.true_morphology_provenance : null;
      const metadataReady = Boolean(
        text(word?.frequency_band)
        && text(word?.age_band)
        && text(word?.complexity_band)
        && text(wordMetadata?.syllables)
        && text(wordMetadata?.phoneme_hint)
        && text(wordMetadata?.stress_pattern)
        && typeof wordMetadata?.has_schwa === "boolean",
      );
      const valid = Boolean(
        canonicalWordId
        && member.assignment_eligible === true
        && member.row_status === "active"
        && member.review_status === "approved_for_first_exposure"
        && word?.row_status === "active"
        && word.review_status === "approved_for_first_exposure"
        && metadataReady
        && dictation
        && dictationSentence
        && audioText === dictationSentence
        && typeof dictation.dictation_target_token_index === "number"
        && text(member.suffix_variant)
        && semanticBaseText
        && (semanticBaseKind === "base" || semanticBaseKind === "root")
        && baseMeaning
        && derivedMeaning
        && text(member.meaning_bin_key)
        && (!canonicalRuntime || bins.some(bin => bin.id === member.meaning_bin_key))
        && teachingParts
        && trueParts
        && teachingJoins
        && trueJoins
        && split.length === 1
        && displayWord
        && split[0]! > 0
        && split[0]! < displayWord.length
        && teachingParts.map((part) => part.text).join("") === displayWord
        && trueParts.map((part) => part.text).join("") === displayWord
        && trueParts.length >= 2
        && trueJoins.length === trueParts.length - 1
        && provenance
        && Object.keys(provenance).length > 0
        && provenance.status !== "draft_requires_editorial_review"
        && typeof member.transformation_notes === "string"
        && suffixPart?.text === member.suffix_variant
        && `${teachingBase}${member.suffix_variant}` === displayWord
        && (profileKey !== "D4_MOR_SUFFIXES_TION" || member.suffix_variant !== "ion"
          || (teachingBase.endsWith("t") && trueParts.length === 2
            && trueParts[0]?.text === teachingBase && trueParts[1]?.text === "ion"
            && trueParts[1]?.sourceText === "ion")),
      );
      if (!valid || !canonicalWordId || !displayWord || !dictationSentence || !audioText || !teachingParts || !trueParts || !teachingJoins || !trueJoins || !provenance) {
        diagnostics.push({ profileKey, blockerCode: "member_validation_failed", memberIndex });
        continue;
      }
      if (dictionary) dictionaryReadyWordIds.add(canonicalWordId);
      if (frozen?.payload.suffixSpellingReferences)
        spellingReferenceSets.set(fingerprintSnapshotValue(frozen.payload.suffixSpellingReferences), frozen.payload.suffixSpellingReferences);
      if (frozen) wordClasses.set(displayWord, frozen.payload.senseSet?.senses.find(sense => sense.id === frozen.sense.senseId)?.partOfSpeech ?? "");
      words.set(canonicalWordId, {
        canonicalWordId,
        displayWord,
        audioText,
        semanticBaseText: semanticBaseText!,
        semanticBaseKind: semanticBaseKind as "base" | "root",
        ...(profileKey === "D4_MOR_SUFFIXES_CIAN_PEOPLE" && frozen && frozen.parts.length > 2 && !suffixPersonBaseMeaning(frozen.payload.suffixPersonBase)
          ? { componentMeaningFallback: true } : {}),
        teachingBaseText: teachingBase,
        baseMeaning: baseMeaning!,
        derivedMeaning: derivedMeaning!,
        effect: member.meaning_bin_key as string,
        affixVariant: member.suffix_variant as string,
        ...(suffixPart?.gloss ? { affixMeaning: suffixPart.gloss } : {}),
        parts: teachingParts,
        joins: teachingJoins,
        splitPoints: split,
        dictationSentence,
        dictationTargetTokenIndex: dictation!.dictation_target_token_index as number,
        trueMorphology: {
          parts: trueParts,
          joins: trueJoins,
          transformations: Array.isArray(candidateContent?.trueMorphologyTransformations) ? candidateContent.trueMorphologyTransformations
            : Array.isArray(dictionary?.transformations) ? dictionary.transformations : reviewedCanonical && Array.isArray(canonical?.morphology_transformations)
            ? canonical.morphology_transformations : Array.isArray(member.true_morphology_transformations) ? member.true_morphology_transformations : [],
          notes: typeof member.transformation_notes === "string" ? member.transformation_notes : "",
          provenance,
        },
        approvedTransfer: true, // Every validated, reviewed member may fill a lesson slot.
        governance: {
          memberId: member.id as string,
          memberSourceRowHash: member.source_row_hash as string,
          dictionaryWordSourceRowHash: word!.source_row_hash as string,
          dictationId: dictation!.id as string,
          dictationSourceRowHash: dictation!.source_row_hash as string,
        },
      });
    }
    if (words.size < 4) {
      diagnostics.push({ profileKey, blockerCode: "insufficient_route_ready_candidates" });
      continue;
    }
    // The reviewed -tion family includes words such as action where the final
    // t belongs to the base. Only a compiler-ready -ion member enables this
    // tile and rule; older assignment snapshots keep their original copy.
    const hasIonMember = profileKey === "D4_MOR_SUFFIXES_TION" && [...words.values()].some((word) => word.affixVariant === "ion");
    const lessonChoices = hasIonMember && !declaredChoices.some((choice) => choice.text === "ion")
      ? [...declaredChoices, { text: "ion", label: "-ion", outcome: null,
          meaning: "the action, process or result of", status: "valid_alternative" as const }]
      : declaredChoices;
    const lessonIntro = hasIonMember
      ? { ...intro, spellingRules: [...intro.spellingRules,
          "When a base ends in t, keep that t in the base and add -ion: act + ion → action."] }
      : intro;
    const curriculum = suffixCurriculumEnabled() ? suffixCurriculumDefinition(profileKey) : undefined;
    const curriculumChoices = curriculum && "distractors" in curriculum
      ? [...lessonChoices, ...curriculum.distractors.filter(form => !lessonChoices.some(choice => choice.text === form))
        .map(form => ({ text: form, label: `-${form}`, status: "unsupported" as const, outcome: null, meaning: null }))]
      : lessonChoices;
    const canonicalExample = (word: DynamicAffixWord) => ({ source: "published_dictionary" as const, affix: word.affixVariant, base: word.semanticBaseText,
      word: word.displayWord, meaning: word.derivedMeaning,
      ...(profileKey === "D4_MOR_SUFFIXES_ATION" ? { teachingNote: canonicalAtionActivityMeaning(word)?.replace(/^The action of /u, "The act of ") } : {}),
      ...(profileKey === "D4_MOR_SUFFIXES_ABLY_IBLY" ? { adjective: word.semanticBaseText,
        base: word.trueMorphology.parts.slice(0, -2).map(part => part.sourceText).join("") } : {}),
      wordSum: (profileKey === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? [word.semanticBaseText, word.trueMorphology.parts.at(-1)?.sourceText ?? "ian"] : profileKey === "D4_MOR_SUFFIXES_ION_NOUNS" ? [word.semanticBaseText, "ion"] : profileKey === "D4_MOR_SUFFIXES_LY_ALLY" ? [word.semanticBaseText, word.affixVariant] : word.trueMorphology.parts.map(part => part.sourceText)).join(" + ") + " → " + word.displayWord });
    const namedExamples = (names: readonly string[]) => names.flatMap(name => {
      const word = [...words.values()].find(word => word.displayWord === name);
      const note = curriculum && "exampleTeachingNotes" in curriculum
        ? (curriculum.exampleTeachingNotes as Record<string, string>)[name] : undefined;
      const example = word ? canonicalExample(word) : profileKey === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? CIAN_TEACHING_EXAMPLES.find(example => example.word === name) : undefined;
      return example ? [{ ...example, ...(note ? { teachingNote: profileKey === "D4_MOR_SUFFIXES_ANT_ENT" ? `${wordClasses.get(name) === "noun" ? "Noun" : "Adjective"}: ${note}` : note } : {}) }] : [];
    });
    if (["D4_MOR_SUFFIXES_ANT_ENT", "D4_MOR_SUFFIXES_OUS_IOUS_EOUS", "D4_MOR_SUFFIXES_ABLE_IBLE"].includes(profileKey) && curriculum && spellingReferenceSets.size !== 1) {
      diagnostics.push({ profileKey, blockerCode: "profile_validation_failed" });
      continue;
    }
    const spellingReferences = [...spellingReferenceSets.values()][0];
    const antEntClue = (word: string) => {
      const target = [...words.values()].find(target => target.displayWord === word);
      return spellingReferences?.find(ref => ref.baseText === target?.semanticBaseText);
    };
    const referenceWords = spellingReferences?.map(reference => reference.displayWord).join(" and ");
    if (["D4_MOR_SUFFIXES_ANT_ENT", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR", "D4_MOR_SUFFIXES_ION_NOUNS"].includes(profileKey) && curriculum && "introductionExampleWords" in curriculum
      && [...curriculum.introductionExampleWords, ...curriculum.ruleExampleWords].some(name => ![...words.values()].some(word => word.displayWord === name))) {
      diagnostics.push({ profileKey, blockerCode: "profile_validation_failed" });
      continue;
    }
    if (profileKey === "D4_MOR_SUFFIXES_ABLE_IBLE" && curriculum && "introductionExampleWords" in curriculum
      && [...curriculum.introductionExampleWords, ...curriculum.ruleExampleWords.filter(name => name !== "flexible")]
        .some(name => ![...words.values()].some(word => word.displayWord === name))) {
      diagnostics.push({ profileKey, blockerCode: "profile_validation_failed" });
      continue;
    }
    if (profileKey === "D4_MOR_SUFFIXES_ABLY_IBLY" && curriculum && "introductionExampleWords" in curriculum
      && [...curriculum.introductionExampleWords, ...curriculum.ruleExampleWords].some(name => {
        const word = [...words.values()].find(word => word.displayWord === name);
        const parts = word?.trueMorphology.parts;
        return !word || !parts || parts.length < 3 || parts.at(-1)?.role !== "suffix" || parts.at(-1)?.sourceText !== "ly"
          || parts.at(-2)?.role !== "suffix" || !["able", "ible"].includes(parts.at(-2)?.sourceText ?? "")
          || !word.semanticBaseText.endsWith(parts.at(-2)!.sourceText)
          || word.displayWord !== `${word.semanticBaseText.slice(0, -1)}y`;
      })) {
      diagnostics.push({ profileKey, blockerCode: "profile_validation_failed" });
      continue;
    }
    if (profileKey === "D4_MOR_SUFFIXES_ANT_ENT" && curriculum && "introductionWordClasses" in curriculum
      && Object.entries(curriculum.introductionWordClasses).some(([word, pos]) => wordClasses.get(word) !== pos)) {
      diagnostics.push({ profileKey, blockerCode: "profile_validation_failed" });
      continue;
    }
    const curriculumIntro = curriculum ? {
      ...(spellingReferences ? { spellingReferences } : {}),
      title: curriculum.goal, paragraphs: [curriculum.goal, ...("introductionParagraphs" in curriculum ? curriculum.introductionParagraphs : [])], spellingRules: [...curriculum.rules],
      curriculumVersion: SUFFIX_CURRICULUM_VERSION, meaningStatement: curriculum.goal,
      ...("discoveryTitle" in curriculum ? { discoveryTitle: curriculum.discoveryTitle, discoveryClosing: [...curriculum.discoveryClosing] } : {}),
      ...("discoveryMeaningFocus" in curriculum ? { discoveryMeaningFocus: curriculum.discoveryMeaningFocus } : {}),
      ...("ruleGroups" in curriculum ? { ruleGroups: curriculum.ruleGroups.map(group => ({ heading: group.heading,
        paragraphs: [...group.paragraphs], examples: profileKey === "D4_MOR_SUFFIXES_ANT_ENT" && group.heading.startsWith("Rule 3:")
          ? (spellingReferences ?? []).filter(ref => ["innocent", "intelligent", "frequent"].includes(ref.displayWord)).map(ref => ({ affix: "ent", base: ref.displayWord.slice(0, -3), word: ref.displayWord, meaning: ref.definition }))
          : profileKey === "D4_MOR_SUFFIXES_ANT_ENT" && /Rule [12]:/.test(group.heading)
            ? namedExamples(group.words).flatMap(example => { const clue = antEntClue(example.word); return clue ? [{ ...example, base: clue.displayWord }] : []; })
            : namedExamples(group.words), afterParagraphs: group.afterParagraphs.map(paragraph => paragraph.replace("{spellingReferences}", referenceWords ?? "")) })),
        ruleClosing: [...curriculum.ruleClosing] } : {}),
      ...("ruleExampleWords" in curriculum ? { ruleExamples: namedExamples(curriculum.ruleExampleWords) } : {}),
      examples: "introductionExampleWords" in curriculum ? namedExamples(curriculum.introductionExampleWords) : [...new Set([...words.values()].map(word => word.affixVariant))].map(form => {
        const word = [...words.values()].find(word => word.affixVariant === form)!;
        return { affix: form, base: word.semanticBaseText, word: word.displayWord, meaning: word.derivedMeaning,
          wordSum: (profileKey === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? [word.semanticBaseText, word.trueMorphology.parts.at(-1)?.sourceText ?? "ian"] : profileKey === "D4_MOR_SUFFIXES_ION_NOUNS" ? [word.semanticBaseText, "ion"] : profileKey === "D4_MOR_SUFFIXES_LY_ALLY" ? [word.semanticBaseText, word.affixVariant] : word.trueMorphology.parts.map(part => part.sourceText)).join(" + ") + " → " + word.displayWord };
      }),
    } : undefined;
    profiles.push({
      microSkillKey: profileKey,
      position: "after",
      productionEnabled: row.production_enabled === true || options.allowStagingProfiles === true,
      affixLabel: row.suffix_label as string,
      affixText: row.suffix_text as string,
      affixMeaning: curriculum?.goal ?? row.suffix_meaning as string,
      meaningBins: bins,
      includeMeaningSort: row.include_meaning_sort,
      wordsByCanonicalId: words,
      choices: curriculumChoices,
      reflection: {
        promptKey: curriculum ? `${SUFFIX_CURRICULUM_VERSION}:${profileKey}` : row.reflection_prompt_key as string,
        promptText: curriculum && "reflectionPrompt" in curriculum ? curriculum.reflectionPrompt
          : curriculum ? "How did the word parts and related words help you spell and understand these words?" : row.reflection_prompt_text as string,
      },
      introduction: curriculumIntro ?? (canonicalRuntime ? canonicalSuffixIntroduction(lessonIntro,[...words.values()]) : lessonIntro),
      governance: {
        profileId: row.id as string,
        importBatchId: row.import_batch_id as string,
        sourceRowHash: row.source_row_hash as string,
      },
    });
  }
  if (options.includeDerivedItyCandidates && !canonicalSuffixRevalidationEnabled("D4_MOR_SUFFIXES_ITY")) {
    const index = profiles.findIndex((profile) => profile.microSkillKey === "D4_MOR_SUFFIXES_ITY");
    if (index >= 0) {
      const profile = profiles[index]!;
      const audit = await auditDerivedItyCandidates(client, profile);
      const derivedVetoes = dictionaryEnvironment ? await loadCurrentPairDeassignments({ client, environmentKey: dictionaryEnvironment,
        pairs: audit.newlyEligible.map(word => ({ canonicalWordId: word.canonicalWordId, microSkillKey: profile.microSkillKey })) }) : new Set<string>();
      profiles[index] = { ...profile, wordsByCanonicalId: new Map([
        ...profile.wordsByCanonicalId,
        ...audit.newlyEligible.filter(word => !derivedVetoes.has(canonicalPairKey(word.canonicalWordId, profile.microSkillKey)))
          .map((word) => [word.canonicalWordId, word] as const),
      ]) };
    }
  }
  const learningItems = itemRows.flatMap((row): LearningItemFact[] => {
    if (
      typeof row.id !== "string"
      || typeof row.child_id !== "string"
      || typeof row.canonical_word_id !== "string"
      || typeof row.micro_skill_key !== "string"
      || typeof row.item_status !== "string"
      || typeof row.source_kind !== "string"
      || typeof row.source_ref !== "string"
      || (row.source_attempt_text !== null && typeof row.source_attempt_text !== "string")
      || typeof row.reteach_priority !== "boolean"
      || (row.ejected_on !== null && typeof row.ejected_on !== "string")
      || typeof row.intake_on !== "string"
      || typeof row.row_status !== "string"
    ) return [];
    return [{
      learningItemId: row.id,
      childId: row.child_id,
      canonicalWordId: row.canonical_word_id,
      microSkillKey: row.micro_skill_key,
      itemStatus: row.item_status as LearningItemFact["itemStatus"],
      sourceKind: row.source_kind as LearningItemFact["sourceKind"],
      sourceRef: row.source_ref,
      sourceAttemptText: row.source_attempt_text,
      reteachPriority: row.reteach_priority,
      ejectedOn: row.ejected_on,
      intakeOn: row.intake_on,
      rowStatus: row.row_status as LearningItemFact["rowStatus"],
    }];
  });
  return { profiles, learningItems, diagnostics, dictionaryReadyWordIds };
}
