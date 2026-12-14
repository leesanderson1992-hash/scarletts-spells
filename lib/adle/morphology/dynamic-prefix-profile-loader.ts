import { prefixTeachingBoundary } from "./part-surface";
import { loadPublishedAffixFacts } from "@/lib/teaching-dictionary-manager/able-ible-published-facts";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { loadDictationPool } from "@/lib/teaching-dictionary-manager/dictation-pool";
import type { WordDraftPayload } from "@/lib/teaching-dictionary-manager/contracts";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { LearningItemFact } from "../learning-items";
import {
  DYNAMIC_PREFIX_PEDAGOGY_VERSION,
  type DynamicPrefixPedagogyV1,
  type DynamicPrefixProfile,
  type DynamicPrefixWord,
  type PrefixChoiceAuditV1,
  type PrefixTeachingCardV1,
} from "./dynamic-prefix-word-lab";
import type { MorphologyPartRole } from "./payload";
import { getSharedAffixProfileMapping } from "./shared-affix-profile-registry";
import { canonicalPrefixRevalidationEnabled } from "@/lib/teaching-dictionary-manager/lesson-revalidation-scope";
import { loadPublishedPrefixRuntimeFacts } from "@/lib/teaching-dictionary-manager/published-prefix-runtime-facts";
import { prefixMemberMatchesPublished } from "@/lib/teaching-dictionary-manager/lesson-fact-revalidation";
import { canonicalPrefixExamples } from "./canonical-prefix-examples";

export const DYNAMIC_PREFIX_PROFILE_KEYS = [
  "D4_MOR_PREFIXES_UN",
  "D4_MOR_PREFIXES_DIA",
  "D4_MOR_PREFIXES_DIS_MIS",
  "D4_MOR_PREFIXES_IN_IM_IL_IR",
  "D4_MOR_PREFIXES_RE_PRE",
  "D4_MOR_PREFIXES_SUB_INTER_SUPER",
] as const;

type DictionaryMember = {
  id: string; source_row_hash: string; source_metadata?: { contentVersionId?: string };
  canonical_word_id: string; member_role: "authentic_target" | "transfer"; base_word: string; base_meaning: string; child_friendly_meaning: string;
  meaning_bin_key: string; prefix_variant: string | null; teaching_split_parts: DictionaryPart[]; teaching_split_joins: DictionaryJoin[]; assignment_eligible: boolean; row_status: string; review_status: string;
  canonical_teaching_dictionary_words: {
    id: string; source_row_hash: string;
    display_word: string; frequency_band: string | null; age_band: string | null; complexity_band: string | null; row_status: string; review_status: string;
    canonical_teaching_dictionary_dictation_sentences: Array<{ id: string; source_row_hash: string; dictation_sentence: string; dictation_target_token_index: number; audio_text: string; row_status: string; review_status: string }>;
  } | null;
};
type DictionaryMetadata = { canonical_word_id: string; syllables: string | null; phoneme_hint: string | null; stress_pattern: string | null; has_schwa: boolean | null; morphemes: string | null; morphology_notes: string | null; row_status: string; review_status: string };
type DictionaryPart = {
  id: string;
  kind: string;
  surfaceText: string;
  sourceText: string;
  gloss?: string | null;
  displayRange?: { start?: number; end?: number };
};
type DictionaryJoin = {
  afterPartId: string;
  beforePartId: string;
  joinType: string;
};
type ReadyDictionaryPart = DictionaryPart & {
  displayRange: { start: number; end: number };
};
type ReadyDictionaryJoin = DictionaryJoin & {
  joinType: "none" | "space" | "hyphen";
};
type DictionaryIntroductionExample = {
  prefix: string;
  prefixMeaning?: string;
  base: string;
  word: string;
  meaning: string;
};
type DictionaryIntroduction = {
  title: string;
  paragraphs: string[];
  examples?: DictionaryIntroductionExample[];
  presentationPolicyVersion?: string;
  teachingCards?: PrefixTeachingCardV1[];
  meaningCheckKind?: "meaning" | "prefix_form";
  meaningResultsPresentation?: "none";
  coverClosePolicy?: { kind: "track_ratio"; threshold: 0.8 };
  validChoiceAudit?: PrefixChoiceAuditV1[];
};
type DictionaryProfileRow = {
  id: string;
  import_batch_id: string;
  source_row_hash: string;
  micro_skill_key: string;
  prefix_label?: string;
  prefix_text?: string;
  prefix_meaning?: string;
  meaning_bins: DynamicPrefixProfile["meaningBins"];
  prefix_choices: DynamicPrefixProfile["prefixChoices"];
  reflection_prompt_key: string;
  reflection_prompt_text: string;
  intro_content: unknown;
  production_enabled: boolean;
  canonical_teaching_dictionary_prefix_members: DictionaryMember[];
};
type LearningItemRow = {
  id: string;
  child_id: string;
  canonical_word_id: string;
  micro_skill_key: string;
  item_status: LearningItemFact["itemStatus"];
  source_kind: LearningItemFact["sourceKind"];
  source_ref: string;
  source_attempt_text: string | null;
  reteach_priority: boolean;
  ejected_on: string | null;
  intake_on: string;
  row_status: LearningItemFact["rowStatus"];
};

export function prefixRuntimeMeaningBin(skill: string, bins: readonly { id: string }[],
  prefixText: string, stored: string) {
  // Older releases grouped in-/im- together. The current form-sort has four
  // spelling bins; canonical visible parts supply the spelling being taught.
  return skill === "D4_MOR_PREFIXES_IN_IM_IL_IR" && bins.some(bin => bin.id === prefixText)
    ? prefixText : stored;
}

function isIntroductionExample(value: unknown): value is DictionaryIntroductionExample {
  if (typeof value !== "object" || value === null) return false;
  const example = value as Record<string, unknown>;
  return typeof example.prefix === "string"
    && Boolean(example.prefix.trim())
    && (example.prefixMeaning === undefined
      || (typeof example.prefixMeaning === "string" && Boolean(example.prefixMeaning.trim())))
    && typeof example.base === "string"
    && Boolean(example.base.trim())
    && typeof example.word === "string"
    && Boolean(example.word.trim())
    && typeof example.meaning === "string"
    && Boolean(example.meaning.trim());
}

function isTeachingCard(value: unknown): value is PrefixTeachingCardV1 {
  if (typeof value !== "object" || value === null) return false;
  const card = value as Record<string, unknown>;
  return typeof card.text === "string" && Boolean(card.text.trim())
    && typeof card.label === "string" && Boolean(card.label.trim())
    && typeof card.meaning === "string" && Boolean(card.meaning.trim())
    && Array.isArray(card.rules) && card.rules.length > 0
    && card.rules.every((rule) => typeof rule === "string" && Boolean(rule.trim()))
    && (card.example === undefined || isIntroductionExample(card.example));
}

function isChoiceAudit(value: unknown): value is PrefixChoiceAuditV1 {
  if (typeof value !== "object" || value === null) return false;
  const audit = value as Record<string, unknown>;
  if (typeof audit.word !== "string" || !audit.word.trim()) return false;
  if (typeof audit.choiceVerdicts !== "object" || audit.choiceVerdicts === null || Array.isArray(audit.choiceVerdicts)) return false;
  const verdicts = Object.values(audit.choiceVerdicts as Record<string, unknown>);
  return verdicts.length > 0 && verdicts.every((verdict) => typeof verdict === "boolean");
}

function isReadyDictionaryPart(part: DictionaryPart): part is ReadyDictionaryPart {
  return Boolean(
    part.id
    && part.surfaceText
    && part.sourceText
    && part.displayRange
    && Number.isInteger(part.displayRange.start)
    && Number.isInteger(part.displayRange.end),
  );
}

function isReadyDictionaryJoin(join: DictionaryJoin): join is ReadyDictionaryJoin {
  return join.joinType === "none" || join.joinType === "space" || join.joinType === "hyphen";
}

function parseIntroduction(value: unknown): DictionaryIntroduction | null | undefined {
  if (value === null || value === undefined) return value;
  if (typeof value !== "object") return undefined;
  const introduction = value as Record<string, unknown>;
  if (
    typeof introduction.title !== "string"
    || !introduction.title.trim()
    || !Array.isArray(introduction.paragraphs)
    || introduction.paragraphs.length === 0
    || !introduction.paragraphs.every(
      (paragraph) => typeof paragraph === "string" && Boolean(paragraph.trim()),
    )
    || (introduction.examples !== undefined
      && (!Array.isArray(introduction.examples)
        || !introduction.examples.every(isIntroductionExample)))
    || (introduction.teachingCards !== undefined
      && (!Array.isArray(introduction.teachingCards)
        || !introduction.teachingCards.every(isTeachingCard)))
    || (introduction.validChoiceAudit !== undefined
      && (!Array.isArray(introduction.validChoiceAudit)
        || !introduction.validChoiceAudit.every(isChoiceAudit)))
  ) {
    return undefined;
  }
  return {
    title: introduction.title,
    paragraphs: introduction.paragraphs as string[],
    examples: introduction.examples as DictionaryIntroductionExample[] | undefined,
    presentationPolicyVersion: introduction.presentationPolicyVersion as string | undefined,
    teachingCards: introduction.teachingCards as PrefixTeachingCardV1[] | undefined,
    meaningCheckKind: introduction.meaningCheckKind as "meaning" | "prefix_form" | undefined,
    meaningResultsPresentation: introduction.meaningResultsPresentation as "none" | undefined,
    coverClosePolicy: introduction.coverClosePolicy as { kind: "track_ratio"; threshold: 0.8 } | undefined,
    validChoiceAudit: introduction.validChoiceAudit as PrefixChoiceAuditV1[] | undefined,
  };
}

function pedagogyFromIntroduction(
  introduction: DictionaryIntroduction | null | undefined,
  profileKey: string,
  forms: readonly string[],
  choices: DynamicPrefixProfile["prefixChoices"],
  wordNamesByForm: ReadonlyMap<string, readonly string[]>,
): DynamicPrefixPedagogyV1 | null | undefined {
  if (!introduction || introduction.presentationPolicyVersion === undefined) return undefined;
  void profileKey;
  const choiceForms = choices.map((choice) => choice.text);
  const sortedChoiceForms = [...choiceForms].sort();
  if (
    introduction.presentationPolicyVersion !== DYNAMIC_PREFIX_PEDAGOGY_VERSION
    || !introduction.teachingCards
    || introduction.teachingCards.map((card) => card.text).join("|") !== forms.join("|")
    || new Set(introduction.teachingCards.map((card) => card.text)).size !== forms.length
    || !["meaning", "prefix_form"].includes(String(introduction.meaningCheckKind))
    || introduction.meaningResultsPresentation !== "none"
    || introduction.coverClosePolicy?.kind !== "track_ratio"
    || introduction.coverClosePolicy.threshold !== 0.8
    || !introduction.validChoiceAudit
    || introduction.validChoiceAudit.length !== [...wordNamesByForm.values()].flat().length
    || new Set(introduction.validChoiceAudit.map((audit) => audit.word)).size !== introduction.validChoiceAudit.length
    || choices.length < 3
    || new Set(choices.map((choice) => choice.text)).size !== choices.length
    || choices.some((choice) => !choice.text?.trim() || !choice.label?.trim() || !choice.meaning?.trim() || !choice.rules?.length || choice.rules.some((rule) => !rule.trim()) || !choice.reviewedSource?.trim())
  ) return null;
  for (const [form, words] of wordNamesByForm) {
    for (const word of words) {
      const audit = introduction.validChoiceAudit.find((entry) => entry.word === word);
      if (
        !audit
        || Object.keys(audit.choiceVerdicts).sort().join("|") !== sortedChoiceForms.join("|")
        || Object.entries(audit.choiceVerdicts).filter(([, valid]) => valid).map(([choice]) => choice).join("|") !== form
      ) return null;
    }
  }
  return {
    version: DYNAMIC_PREFIX_PEDAGOGY_VERSION,
    teachingCards: introduction.teachingCards,
    validChoiceAudit: introduction.validChoiceAudit.map((audit) => ({ ...audit, choiceVerdicts: { ...audit.choiceVerdicts } })),
    meaningCheckKind: introduction.meaningCheckKind!,
    meaningResultsPresentation: "none",
    coverClosePolicy: introduction.coverClosePolicy,
  };
}

/**
 * Dictionary-first runtime read. The approved D4 package may enrich this
 * table during review/import, but is never an assignment-time content source.
 */
export async function loadDynamicPrefixProfiles(client: SupabaseClient, childId: string, options: { allowStagingProfiles?: boolean; microSkillKeys?: readonly string[]; dictationSeed?: string;
  allowLegacyUn?: boolean;
  /** Publication proves the complete registered pool, including excluded
   * historical members. Never use this option for learner selection. */
  includeLegacyCompilerWitnesses?: boolean;
  candidateMembers?: readonly { microSkillKey: string; canonicalWordId: string; content: Record<string, unknown>; wordMeaning: string; dictionary?: WordDraftPayload }[] } = {}): Promise<{ profiles: DynamicPrefixProfile[]; learningItems: LearningItemFact[] }> {
  const profileKeys = DYNAMIC_PREFIX_PROFILE_KEYS.filter(key => !options.microSkillKeys || options.microSkillKeys.includes(key));
  if (!profileKeys.length) return { profiles: [], learningItems: [] };
  const [{ data: profileRows, error: profilesError }, { data: itemRows, error: itemsError }] = await Promise.all([
    client.from("canonical_teaching_dictionary_prefix_profiles").select("id,import_batch_id,source_row_hash,micro_skill_key,prefix_label,prefix_text,prefix_meaning,meaning_bins,prefix_choices,reflection_prompt_key,reflection_prompt_text,intro_content,production_enabled,row_status,review_status,canonical_teaching_dictionary_prefix_members(id,source_row_hash,source_metadata,canonical_word_id,member_role,base_word,base_meaning,child_friendly_meaning,meaning_bin_key,prefix_variant,teaching_split_parts,teaching_split_joins,assignment_eligible,row_status,review_status,canonical_teaching_dictionary_words!inner(id,source_row_hash,display_word,frequency_band,age_band,complexity_band,row_status,review_status,canonical_teaching_dictionary_dictation_sentences(id,source_row_hash,dictation_sentence,dictation_target_token_index,audio_text,row_status,review_status)))").in("micro_skill_key", profileKeys).eq("row_status", "active").eq("review_status", "approved_for_first_exposure"),
    client.from("adle_learning_items").select("id,child_id,canonical_word_id,micro_skill_key,item_status,source_kind,source_ref,source_attempt_text,reteach_priority,ejected_on,intake_on,row_status").eq("child_id", childId).in("micro_skill_key", profileKeys).eq("row_status", "active"),
  ]);
  if (profilesError || itemsError) throw new Error(`loadDynamicPrefixProfiles: ${profilesError?.message ?? itemsError?.message}`);
  const typedProfileRows = (profileRows ?? []) as unknown as DictionaryProfileRow[];
  const candidateIds = [...new Set((options.candidateMembers ?? []).map((row) => row.canonicalWordId))];
  const candidateWordsResult = candidateIds.length
    ? await client.from("canonical_teaching_dictionary_words").select("id,source_row_hash,display_word,frequency_band,age_band,complexity_band,row_status,review_status,canonical_teaching_dictionary_dictation_sentences(id,source_row_hash,dictation_sentence,dictation_target_token_index,audio_text,row_status,review_status)").in("id", candidateIds)
    : { data: [], error: null };
  if (candidateWordsResult.error) throw new Error(`loadDynamicPrefixProfiles candidate dictionary: ${candidateWordsResult.error.message}`);
  const candidateWords = new Map(((candidateWordsResult.data ?? []) as unknown as DictionaryMember["canonical_teaching_dictionary_words"][])
    .filter((word): word is NonNullable<typeof word> => Boolean(word)).map((word) => [word.id, word]));
  for (const candidate of options.candidateMembers ?? []) {
    const profile = typedProfileRows.find((row) => row.micro_skill_key === candidate.microSkillKey);
    if (!profile) continue;
    const dictionary = candidateWords.get(candidate.canonicalWordId);
    if (dictionary && candidate.dictionary) Object.assign(dictionary, { display_word: candidate.dictionary.displayWord,
      age_band: candidate.dictionary.ageBand, frequency_band: candidate.dictionary.frequencyBand,
      complexity_band: candidate.dictionary.complexityBand, source_row_hash: fingerprintSnapshotValue(candidate.dictionary) });
    if (!dictionary) continue;
    const members = profile.canonical_teaching_dictionary_prefix_members ?? [];
    const existing = members.find((row) => row.canonical_word_id === candidate.canonicalWordId);
    const facts = candidate.content;
    const member: DictionaryMember = {
      id: existing?.id ?? `preflight:${candidate.canonicalWordId}`,
      source_row_hash: existing?.source_row_hash ?? "preflight",
      canonical_word_id: candidate.canonicalWordId,
      member_role: existing?.member_role ?? "authentic_target",
      base_word: String(facts.baseWord ?? ""), base_meaning: String(facts.baseMeaning ?? ""),
      child_friendly_meaning: candidate.wordMeaning,
      meaning_bin_key: String(facts.meaningBinKey ?? ""),
      prefix_variant: String(facts.prefixVariant ?? ""),
      teaching_split_parts: facts.teachingSplitParts as DictionaryPart[],
      teaching_split_joins: facts.teachingSplitJoins as DictionaryJoin[],
      assignment_eligible: true, row_status: "active", review_status: "approved_for_first_exposure",
      canonical_teaching_dictionary_words: dictionary,
    };
    profile.canonical_teaching_dictionary_prefix_members = [
      ...members.filter((row) => row.canonical_word_id !== candidate.canonicalWordId), member,
    ];
    const intro = profile.intro_content && typeof profile.intro_content === "object" && !Array.isArray(profile.intro_content)
      ? profile.intro_content as Record<string, unknown> : {};
    const audit = facts.choiceAudit;
    if (audit && typeof audit === "object" && !Array.isArray(audit)) {
      const previous = Array.isArray(intro.validChoiceAudit) ? intro.validChoiceAudit.filter((row) =>
        row && typeof row === "object" && !Array.isArray(row) && (row as Record<string, unknown>).word !== dictionary.display_word) : [];
      profile.intro_content = { ...intro, validChoiceAudit: [...previous, audit] };
    }
  }
  // Published canonical profiles never need mutable metadata or dictation copies.
  const legacyFactWordIds = [...new Set(typedProfileRows.filter(row =>
    options.includeLegacyCompilerWitnesses || !canonicalPrefixRevalidationEnabled(row.micro_skill_key))
    .flatMap(row => (row.canonical_teaching_dictionary_prefix_members ?? []).map(member => member.canonical_word_id)))];
  const { data: metadataRows, error: metadataError } = legacyFactWordIds.length
    ? await client.from("canonical_teaching_dictionary_word_metadata").select("canonical_word_id,syllables,phoneme_hint,stress_pattern,has_schwa,morphemes,morphology_notes,row_status,review_status").in("canonical_word_id", legacyFactWordIds).eq("row_status", "active").eq("review_status", "approved_for_first_exposure")
    : { data: [], error: null };
  if (metadataError) throw new Error(`loadDynamicPrefixProfiles: ${metadataError.message}`);
  const typedMetadataRows = (metadataRows ?? []) as unknown as DictionaryMetadata[];
  const metadataByCanonicalWordId = new Map(
    typedMetadataRows.map((entry) => [entry.canonical_word_id, entry]),
  );
  for (const candidate of options.candidateMembers ?? []) if (candidate.dictionary) metadataByCanonicalWordId.set(candidate.canonicalWordId, {
    canonical_word_id: candidate.canonicalWordId, ...candidate.dictionary.metadata, row_status: "active", review_status: "approved_for_first_exposure",
  });
  const pool = await loadDictationPool(client, legacyFactWordIds, options.dictationSeed ?? `${childId}:${new Date().toISOString().slice(0,10)}`, options.candidateMembers);
  const profiles: DynamicPrefixProfile[] = [];
  for (const source of typedProfileRows) {
    const mapping = getSharedAffixProfileMapping(source.micro_skill_key);
    const requirements = mapping?.routeId === "dynamic_prefix_word_lab"
      ? mapping.prefixRequirements
      : null;
    if (!mapping || !requirements) continue;
    const introduction = parseIntroduction(source.intro_content);
    const introductionValid =
      source.intro_content === null
      || source.intro_content === undefined
      || introduction !== undefined;
    const requiresProfileIntroduction = requirements.introduction === "required";
    const requiredExampleCount = requirements.introductionExampleCount;
    const usesTeachingCardIntroduction =
      introduction?.presentationPolicyVersion === DYNAMIC_PREFIX_PEDAGOGY_VERSION;
    if (!Array.isArray(source.meaning_bins) || !Array.isArray(source.prefix_choices) || !source.reflection_prompt_key || !source.reflection_prompt_text || !introductionValid || (requiresProfileIntroduction && !introduction) || (!usesTeachingCardIntroduction && requiredExampleCount !== undefined && introduction?.examples?.length !== requiredExampleCount)) continue;
    const strict = ingReviewEnvironment() === "staging" && source.micro_skill_key === "D4_MOR_PREFIXES_UN"
      && process.env.ADLE_UN_DICTIONARY_ONLY === "enabled" && !options.allowLegacyUn;
    const members = source.canonical_teaching_dictionary_prefix_members ?? [];
    const frozen = canonicalPrefixRevalidationEnabled(source.micro_skill_key) && (!options.includeLegacyCompilerWitnesses || source.micro_skill_key === "D4_MOR_PREFIXES_DIA") ? await loadPublishedPrefixRuntimeFacts(client, source.micro_skill_key,
      members.map(member => ({ wordId: member.canonical_word_id, contentVersionId: member.source_metadata?.contentVersionId }))) : null;
    const dictionary = strict ? await loadPublishedAffixFacts(client, source.micro_skill_key, members.flatMap(member => {
      const word = member.canonical_teaching_dictionary_words?.display_word;
      const contentVersionId = member.source_metadata?.contentVersionId;
      return word && contentVersionId ? [{ wordId: member.canonical_word_id, word, contentVersionId }] : [];
    }), "dynamic_prefix_word_lab") : null;
    const words = new Map<string, DynamicPrefixWord>();
    let safe = true;
    for (const member of members) {
      const candidate = options.candidateMembers?.find(c => c.microSkillKey === source.micro_skill_key &&
        c.canonicalWordId === member.canonical_word_id && c.dictionary);
      const publishedFacts = source.micro_skill_key === "D4_MOR_PREFIXES_DIA" && candidate ? undefined : frozen?.get(member.canonical_word_id);
      if (frozen && !candidate && (!publishedFacts || !prefixMemberMatchesPublished(member, publishedFacts.payload, source.micro_skill_key))) continue;
      const facts = publishedFacts ?? dictionary?.get(member.canonical_word_id);
      if (strict && !facts && !candidate) continue;
      const storedWord = member.canonical_teaching_dictionary_words;
      const word = storedWord && publishedFacts ? { ...storedWord, age_band: publishedFacts.payload.ageBand,
        frequency_band: publishedFacts.payload.frequencyBand, complexity_band: publishedFacts.payload.complexityBand } : storedWord;
      const dictation = facts ? {
        id: facts.sense.dictationAuthorityId!, source_row_hash: facts.sense.dictationSourceHash!,
        dictation_sentence: facts.sense.dictationSentence!, audio_text: facts.sense.dictationSentence!,
        dictation_target_token_index: facts.sense.dictationTargetTokenIndex!,
      } : pool.get(member.canonical_word_id) ?? word?.canonical_teaching_dictionary_dictation_sentences?.find((entry) => entry.row_status === "active" && entry.review_status === "approved_for_first_exposure");
      const metadata = publishedFacts ? publishedFacts.payload.metadata : metadataByCanonicalWordId.get(member.canonical_word_id);
      const teachingParts = (facts?.parts ?? member.teaching_split_parts) as DictionaryPart[];
      const teachingJoins = (facts?.joins ?? member.teaching_split_joins) as DictionaryJoin[];
      const readyParts = (Array.isArray(teachingParts) ? teachingParts : []).filter(isReadyDictionaryPart);
      const readyJoins = (Array.isArray(teachingJoins) ? teachingJoins : []).filter(isReadyDictionaryJoin);
      const requiresFullDictionaryReadiness = requirements.dictionaryReadiness === "full";
      const metadataReady = !requiresFullDictionaryReadiness || Boolean(
        word?.frequency_band && word.age_band && word.complexity_band
        && metadata?.syllables && metadata.phoneme_hint && metadata.stress_pattern
        && typeof metadata.has_schwa === "boolean" && metadata.morphemes && metadata.morphology_notes !== null,
      );
      if (!member.assignment_eligible || member.row_status !== "active" || member.review_status !== "approved_for_first_exposure" || word?.row_status !== "active" || word?.review_status !== "approved_for_first_exposure" || !dictation || !dictation.audio_text || dictation.audio_text !== dictation.dictation_sentence || !metadataReady || !member.base_word || !member.base_meaning || !member.child_friendly_meaning || !member.meaning_bin_key || readyParts.length !== (teachingParts?.length ?? -1) || readyJoins.length !== (teachingJoins?.length ?? -1)) { safe = false; break; }
      const prefixPart = readyParts[0];
      const prefixText = publishedFacts?.prefixText ?? member.prefix_variant ?? prefixPart?.surfaceText;
      const boundary = prefixTeachingBoundary(readyParts, readyJoins, word.display_word, prefixText ?? "");
      if (!boundary) { safe = false; break; }
      const { splitPoints: cleaverSplitPoints, teachingBuildText } = boundary;
      const base = facts ? readyParts.find(part => part.kind === "base" || part.kind === "root") : null;
      const meaningBin = prefixRuntimeMeaningBin(source.micro_skill_key, source.meaning_bins, prefixText, publishedFacts?.meaningBin ?? member.meaning_bin_key);
      const origin = candidate?.content.originExplanation ?? publishedFacts?.payload.routeContents.find(route => route.microSkillKey === source.micro_skill_key)?.content.originExplanation;
      if (source.micro_skill_key === "D4_MOR_PREFIXES_DIA" && (typeof origin !== "string" || !origin.trim() || origin.length > 1200 || readyParts.some(part => typeof part.gloss !== "string" || !part.gloss.trim()))) { safe = false; break; }
      words.set(member.canonical_word_id, { canonicalWordId: member.canonical_word_id, displayWord: word.display_word, audioText: dictation.audio_text, ...(source.micro_skill_key === "D4_MOR_PREFIXES_DIA" ? { partsMeaning: { version: "dictionary_parts_v1" as const, components: readyParts.map(part => ({ text: part.surfaceText, role: part.kind as MorphologyPartRole, meaning: part.gloss! })), explanation: origin as string } } : {}), baseWord: publishedFacts?.baseWord ?? base?.sourceText ?? member.base_word, teachingBuildText, baseMeaning: publishedFacts?.baseMeaning ?? base?.gloss ?? member.base_meaning, derivedMeaning: facts?.sense.meaning ?? member.child_friendly_meaning, effect: meaningBin, parts: readyParts.map((part) => ({ id: part.id, text: part.surfaceText, sourceText: part.sourceText, role: part.kind as MorphologyPartRole, gloss: part.gloss || undefined, start: part.displayRange.start, end: part.displayRange.end })), joins: readyJoins.map((join) => ({ afterPartId: join.afterPartId, beforePartId: join.beforePartId, joinType: join.joinType })), splitPoints: cleaverSplitPoints, dictationSentence: dictation.dictation_sentence, dictationTargetTokenIndex: dictation.dictation_target_token_index, prefixText, prefixLabel: `${prefixText}-`, prefixMeaning: prefixPart?.gloss || undefined, approvedTransfer: true, governance: { memberId: member.id, memberSourceRowHash: member.source_row_hash, dictionaryWordSourceRowHash: word.source_row_hash, dictationId: dictation.id, dictationSourceRowHash: dictation.source_row_hash } });
    }
    const loadedForms = [...new Set([...words.values()].map((word) => word.prefixText).filter((form): form is string => Boolean(form)))].sort();
    const declaredForms = [...mapping.forms].sort();
    if (!safe || words.size < 4 || loadedForms.join("\u0000") !== declaredForms.join("\u0000")) continue;
    const wordNamesByForm = new Map<string, string[]>();
    for (const word of words.values()) wordNamesByForm.set(word.prefixText!, [...(wordNamesByForm.get(word.prefixText!) ?? []), word.displayWord]);
    const eligibleNames = new Set([...words.values()].map(word => word.displayWord));
    const unStaging = ingReviewEnvironment() === "staging" && source.micro_skill_key === "D4_MOR_PREFIXES_UN";
    // Re-publishing a word appends its new, validated choice audit to the profile.
    // Use the latest audit for each word still eligible for this lesson.
    const publishedIntroduction = ["D4_MOR_PREFIXES_UN", "D4_MOR_PREFIXES_RE_PRE"].includes(source.micro_skill_key) && frozen !== null && introduction
      ? canonicalPrefixExamples(introduction, [...words.values()]) : introduction;
    const currentIntroduction = (unStaging || frozen !== null) && publishedIntroduction?.validChoiceAudit ? { ...publishedIntroduction,
      validChoiceAudit: [...new Map(publishedIntroduction.validChoiceAudit
        .filter(entry => eligibleNames.has(entry.word)).map(entry => [entry.word, entry])).values()] } : publishedIntroduction;
    // Build-choice feedback can display examples too. Use the same published
    // words as the lesson cards; other-prefix distractors carry no word example.
    const publishedChoices = source.micro_skill_key === "D4_MOR_PREFIXES_RE_PRE" && frozen !== null
      ? canonicalPrefixExamples({ teachingCards: source.prefix_choices }, [...words.values()]).teachingCards
      : source.prefix_choices;
    const pedagogy = pedagogyFromIntroduction(currentIntroduction, source.micro_skill_key, mapping.forms, publishedChoices, wordNamesByForm);
    if (pedagogy === null) continue;
    profiles.push({ microSkillKey: source.micro_skill_key, productionEnabled: source.production_enabled === true || options.allowStagingProfiles === true, prefixLabel: source.prefix_label, prefixText: source.prefix_text, prefixMeaning: source.prefix_meaning, meaningBins: source.meaning_bins, wordsByCanonicalId: words, transferCanonicalWordIds: [...words.keys()], prefixChoices: publishedChoices, reflection: { promptKey: source.reflection_prompt_key, promptText: source.reflection_prompt_text }, introduction: currentIntroduction ? { title: currentIntroduction.title, paragraphs: currentIntroduction.paragraphs, examples: currentIntroduction.examples } : undefined, ...(pedagogy ? { pedagogy } : {}), governance: { profileId: source.id, importBatchId: source.import_batch_id, sourceRowHash: source.source_row_hash } });
  }
  const typedItemRows = (itemRows ?? []) as unknown as LearningItemRow[];
  return {
    profiles,
    learningItems: typedItemRows.map((row) => ({
      learningItemId: row.id,
      childId: row.child_id,
      canonicalWordId: row.canonical_word_id,
      microSkillKey: row.micro_skill_key,
      itemStatus: row.item_status,
      sourceKind: row.source_kind,
      sourceRef: row.source_ref,
      sourceAttemptText: row.source_attempt_text,
      reteachPriority: row.reteach_priority,
      ejectedOn: row.ejected_on,
      intakeOn: row.intake_on,
      rowStatus: row.row_status,
    })),
  };
}

/** Compatibility export for callers/tests written during the released un- slice. */
export async function loadDynamicPrefixUnProfile(client: SupabaseClient, childId: string) {
  const loaded = await loadDynamicPrefixProfiles(client, childId);
  const profile = loaded.profiles.find((candidate) => candidate.microSkillKey === "D4_MOR_PREFIXES_UN");
  return profile ? { profile, learningItems: loaded.learningItems } : null;
}
