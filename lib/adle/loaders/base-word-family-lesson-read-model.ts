import { hasReviewedBaseExtension, hasReviewedFamilyVariation } from "../spelling-family-connection";
import { dictationVariantBlockers, selectDictationVariant } from "@/lib/teaching-dictionary-manager/authoring";
import { resolveTransformationType, reviewedTransformation, type Transformation } from "@/lib/teaching-dictionary-manager/transformations";
import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  BaseWordFamilyAuthenticTarget,
  BaseWordFamilyIndependentSlot,
  BaseWordFamilyLessonReadModel,
  BaseWordFamilySnapshotSection,
  BaseWordFamilySnapshotWord,
} from "../morphology/base-word-family-payload";
import type { ActivatedBaseWordReleaseAuthority } from "../curriculum-release-activation";
import { BASE_WORD_PRACTICE_FAMILY_POLICY } from "../base-word-family-policy";
import {
  baseWordFamilyAuthorityAppliesToMicroSkill,
  baseWordFamilyMemberAppliesToMicroSkill,
} from "../curriculum-release-activation";
import { baseWordMemberSelectable } from "../base-word-regularity";

type Client = SupabaseClient;

export interface BaseWordFamilyReadModelRequest {
  familySelectionPolicyVersion?: typeof BASE_WORD_PRACTICE_FAMILY_POLICY;
  dictationSeed?: string;
  microSkillKey: string;
  contentVersion: string;
  /** Required by the assignment path. When present, every lesson fact is
   * read from the frozen release dependencies rather than mutable sources. */
  releaseAuthority?: ActivatedBaseWordReleaseAuthority;
  /** The immutable family-data batch selected by the active route manifest.
   * Omitted only by the read-only curriculum inventory, which never assigns. */
  importBatchId?: string;
  authenticTargets: BaseWordFamilyAuthenticTarget[];
  sections: Array<{ baseFamilyKey: string; authenticTargetWordIds: string[]; guidedWordIds: string[] }>;
  independentSlots: BaseWordFamilyIndependentSlot[];
  pilotLessonNumber: number;
}

type FamilyRow = { id: string; base_family_key: string; base_meaning: string; etymology_route: Record<string, unknown> | null };
type MemberRow = {
  base_word_family_id: string; canonical_word_id: string; member_role: string; word_sum: string;
  morphology_parts: unknown[]; morphology_joins: unknown[]; morphology_transformations: unknown[]; transformation_notes: string | null; child_friendly_meaning: string | null;
};
type WordRow = { id: string; display_word: string };
type DictationSentenceRow = {
  canonical_word_id: string; dictation_sentence: string; dictation_target_token_index: number; audio_text: string;
};

/** The lexical authority preserves its reviewed source notation. Snapshot v1
 * needs stable part IDs and explicit joins for the cleaver. Keep the source
 * authority immutable and translate only its presentation shape here. */
export function projectReleasedBaseWordMorphology(
  displayWord: string,
  rawParts: unknown[],
  rawJoins: unknown[],
  rawTransformations: unknown[],
  regularity: "regular" | "irregular" | "needs_review" | undefined,
): Pick<BaseWordFamilySnapshotWord, "parts" | "joins" | "transformations"> | null {
  if (regularity === undefined) return {
    parts: rawParts, joins: rawJoins,
    transformations: rawTransformations as BaseWordFamilySnapshotWord["transformations"],
  };
  if (regularity !== "regular" || rawParts.length === 0 ||
      rawParts.some((part) => !part || typeof part !== "object" || Array.isArray(part))) return null;
  const parts: Record<string, unknown>[] = rawParts.map((raw, index) => {
    const part = raw as Record<string, unknown>;
    return { ...part, id: typeof part.id === "string" && part.id.trim() ? part.id : `part_${index + 1}` };
  });
  if (new Set(parts.map((part) => part.id)).size !== parts.length ||
      parts.some((part) => typeof part.kind !== "string" || typeof part.sourceText !== "string" || typeof part.surfaceText !== "string")) return null;
  const implicitContiguousJoins = rawJoins.length === 0 && parts.length > 1 &&
    parts.map(part => part.surfaceText).join("").toLocaleLowerCase("en-GB") === displayWord.toLocaleLowerCase("en-GB");
  const explicitJoins = rawJoins.length === parts.length - 1 && rawJoins.every((join) => join && typeof join === "object" && !Array.isArray(join) &&
    typeof (join as Record<string, unknown>).afterPartId === "string" &&
    typeof (join as Record<string, unknown>).beforePartId === "string" &&
    ["none", "space", "hyphen"].includes(String((join as Record<string, unknown>).joinType)));
  if (!explicitJoins && !implicitContiguousJoins && (rawJoins.length !== parts.length - 1 || rawJoins.some((join) => join !== "plus"))) return null;
  const joins = explicitJoins ? rawJoins : parts.slice(1).map((part, index) => ({
    afterPartId: parts[index].id, beforePartId: part.id, joinType: "none",
  }));
  if (joins.length !== parts.length - 1) return null;
  const spelling = parts.map((part, index) => {
    const join = index ? joins[index - 1] as { joinType: string } : null;
    return (join?.joinType === 'hyphen' ? '-' : join?.joinType === 'space' ? ' ' : '') + part.surfaceText;
  }).join('');
  if (spelling.toLocaleLowerCase('en-GB') !== displayWord.toLocaleLowerCase('en-GB')) return null;
  const transformations: BaseWordFamilySnapshotWord["transformations"] = [];
  for (const raw of rawTransformations) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    let transformation = raw as Record<string, unknown>;
    // Compatibility labels describe an already approved source/surface change.
    // Translate that exact decision; never suggest or approve a missing change.
    if (typeof transformation.type === 'string' && typeof transformation.sourceText === 'string' &&
        typeof transformation.surfaceText === 'string') {
      const type = resolveTransformationType(transformation.type, transformation.sourceText, transformation.surfaceText);
      if (type && type !== transformation.type) {
        if (!parts.some(part => part.id === transformation.sourcePartId && part.sourceText === transformation.sourceText &&
          part.surfaceText === transformation.surfaceText)) return null;
        try { transformation = reviewedTransformation(transformation as Transformation); }
        catch { return null; }
      }
    }
    if (transformation.type === "change_final_y_to_i" && transformation.transformationKey === "change_final_y_to_i") {
      transformations.push(transformation as unknown as BaseWordFamilySnapshotWord["transformations"][number]);
    } else if (hasReviewedBaseExtension(parts, rawTransformations) && transformation.type === "other_reviewed_change") {
      transformations.push({ ...transformation, type: "reviewed_base_extension", transformationKey: "reviewed_base_extension" } as unknown as BaseWordFamilySnapshotWord["transformations"][number]);
    } else if (hasReviewedFamilyVariation(parts, rawTransformations) && transformation.type === "other_reviewed_change") {
      transformations.push({ ...transformation, type: "reviewed_family_variation", transformationKey: "reviewed_family_variation" } as unknown as BaseWordFamilySnapshotWord["transformations"][number]);
    } else if (["change_final_y_to_i", "change_final_ie_to_y", "drop_final_e", "double_final_consonant", "change_final_f_to_v", "change_final_fe_to_v"].includes(String(transformation.type)) &&
        typeof transformation.sourcePartId === "string" && typeof transformation.sourceText === "string" &&
        typeof transformation.surfaceText === "string" && typeof transformation.explanation === "string") {
      transformations.push({ ...transformation, transformationKey: transformation.type } as unknown as BaseWordFamilySnapshotWord["transformations"][number]);
    } else if (!(["drop_final_e", "double_final_consonant", "editorial_alignment_candidate"].includes(String(transformation.kind)) &&
        typeof transformation.kind === "string")) return null;
  }
  if (implicitContiguousJoins && parts.some(part => part.sourceText !== part.surfaceText &&
      !transformations.some(change => change.sourcePartId === part.id &&
        change.sourceText === part.sourceText && change.surfaceText === part.surfaceText))) return null;
  // Other reviewed spelling changes are already represented by each part's
  // sourceText/surfaceText. Their full decision remains in the frozen release.
  return { parts, joins, transformations };
}

async function readRows<T>(
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
  context: string,
): Promise<T[] | null> {
  const { data, error } = await query;
  if (error) throw new Error(`${context}: ${error.message}`);
  return Array.isArray(data) ? data as T[] : null;
}

function approvedWord(member: MemberRow, word: WordRow | undefined, sentence: DictationSentenceRow | undefined): BaseWordFamilySnapshotWord | null {
  if (!word || !sentence || !member.word_sum.trim() || !Array.isArray(member.morphology_parts) || member.morphology_parts.length === 0 || !Array.isArray(member.morphology_joins) || !Array.isArray(member.morphology_transformations) || !member.child_friendly_meaning?.trim() || !sentence.dictation_sentence.trim() || sentence.dictation_target_token_index < 0 || !sentence.audio_text.trim()) return null;
  return {
    canonicalWordId: member.canonical_word_id,
    displayWord: word.display_word,
    wordSum: member.word_sum,
    parts: member.morphology_parts,
    joins: member.morphology_joins,
    transformations: member.morphology_transformations as BaseWordFamilySnapshotWord["transformations"],
    transformationNotes: member.transformation_notes ?? "",
    childFriendlyMeaning: member.child_friendly_meaning,
    dictationSentence: sentence.dictation_sentence,
    dictationTargetTokenIndex: sentence.dictation_target_token_index,
    audioText: sentence.audio_text,
  };
}

/**
 * Service-role-only repository boundary. A missing, unapproved, or incomplete
 * record returns null so callers can use their safe fallback. It does not
 * select lessons, create assignments, or write any state.
 */
export async function loadBaseWordFamilyLessonReadModel(
  client: Client,
  request: BaseWordFamilyReadModelRequest,
): Promise<BaseWordFamilyLessonReadModel | null> {
  if (request.authenticTargets.length !== (request.familySelectionPolicyVersion === BASE_WORD_PRACTICE_FAMILY_POLICY ? 1 : 2) || request.sections.length < 1 || request.sections.length > 2 || request.independentSlots.length !== 6) return null;
  const familyKeys = request.sections.map((section) => section.baseFamilyKey);
  if (new Set(familyKeys).size !== familyKeys.length) return null;
  if (request.releaseAuthority) {
    const authority = request.releaseAuthority;
    if (authority.microSkillKey !== request.microSkillKey ||
        !baseWordFamilyAuthorityAppliesToMicroSkill(authority.family, request.microSkillKey) ||
        authority.teachingContent.microSkillKey !== request.microSkillKey ||
        authority.teachingContent.contentVersion !== request.contentVersion) return null;
    const familyByKey = new Map(authority.family.families.map((family) => [family.baseFamilyKey, family]));
    const closureById = new Map(authority.dictionaryWords.map((word) => [word.canonicalWordId, word]));
    const sections: BaseWordFamilySnapshotSection[] = [];
    for (const requested of request.sections) {
      const family = familyByKey.get(requested.baseFamilyKey);
      if (!family) return null;
      const word = (canonicalWordId: string): BaseWordFamilySnapshotWord | null => {
        const member = family.members.find((candidate) => candidate.canonicalWordId === canonicalWordId);
        const closure = closureById.get(canonicalWordId);
        if (!member || !closure || !baseWordMemberSelectable(authority.family, member) ||
            !baseWordFamilyMemberAppliesToMicroSkill(authority.family, member, request.microSkillKey) || !member.wordSum.trim() ||
            member.morphologyParts.length === 0 || !member.childFriendlyMeaning.trim()) return null;
        const canonicalDictation = member.dictionaryDictation;
        const variant=!canonicalDictation && closure.dictationVariants ? selectDictationVariant(closure.dictationVariants, `${request.dictationSeed ?? "preflight"}:${canonicalWordId}:${closure.dictationSetFingerprint}`) : null;
        if(!canonicalDictation && closure.dictationVariants && dictationVariantBlockers(closure.displayWord,closure.dictationVariants).length)return null;
        const morphology = projectReleasedBaseWordMorphology(closure.displayWord, member.morphologyParts,
          member.morphologyJoins, member.morphologyTransformations, member.lessonRegularity?.status);
        if (!morphology) return null;
        return {
          ...(variant ? {dictationVariant:{id:variant.id,authorityFingerprint:closure.dictationSetFingerprint!}} : {}),
          canonicalWordId,
          displayWord: closure.displayWord,
          wordSum: member.wordSum,
          ...(member.teachingBasePartId ? { teachingBasePartId: member.teachingBasePartId } : {}),
          ...morphology,
          transformationNotes: member.transformationNotes,
          childFriendlyMeaning: member.childFriendlyMeaning,
          dictationSentence: canonicalDictation?.sentence ?? variant?.sentence ?? closure.dictationSentence,
          dictationTargetTokenIndex: canonicalDictation?.targetTokenIndex ?? variant?.targetTokenIndex ?? closure.dictationTargetTokenIndex,
          audioText: canonicalDictation?.audioText ?? variant?.audioText ?? closure.audioText,
        };
      };
      const baseWord = word(family.baseWordId);
      const guidedWords = requested.guidedWordIds.map(word);
      if (!baseWord || guidedWords.some((entry) => entry === null) ||
          !requested.guidedWordIds.includes(baseWord.canonicalWordId)) return null;
      sections.push({
        baseFamilyKey: family.baseFamilyKey,
        baseWord,
        baseMeaning: family.baseMeaning,
        etymologyRoute: family.etymologyRoute,
        authenticTargetWordIds: requested.authenticTargetWordIds,
        guidedWords: guidedWords as BaseWordFamilySnapshotWord[],
      });
    }
    return {
      ...(request.familySelectionPolicyVersion ? { familySelectionPolicyVersion: request.familySelectionPolicyVersion } : {}),
      microSkillKey: request.microSkillKey,
      contentVersion: request.contentVersion,
      authenticTargets: request.authenticTargets,
      familySections: sections,
      independentSlots: request.independentSlots,
      pilotLessonNumber: request.pilotLessonNumber,
    };
  }
  let familyQuery = client.from("canonical_teaching_dictionary_base_word_families")
      .select("id, base_family_key, base_meaning, etymology_route")
      .eq("micro_skill_key", request.microSkillKey)
      .eq("row_status", "active")
      .eq("review_status", "approved_for_first_exposure")
      .in("base_family_key", familyKeys);
  if (request.importBatchId) familyQuery = familyQuery.eq("import_batch_id", request.importBatchId);
  const families = await readRows<FamilyRow>(
    familyQuery,
    "loadBaseWordFamilyLessonReadModel:families",
  );
  if (!families || families.length !== familyKeys.length || families.some((family) => family.etymology_route === null)) return null;
  const familyIds = families.map((family) => family.id);
  const members = await readRows<MemberRow>(
    client.from("teaching_dictionary_spelling_legacy_members")
      .select("base_word_family_id, canonical_word_id, member_role, word_sum, morphology_parts, morphology_joins, morphology_transformations, transformation_notes, child_friendly_meaning")
      .eq("row_status", "active")
      .eq("review_status", "approved_for_first_exposure")
      .eq("assignment_eligible", true)
      .in("base_word_family_id", familyIds),
    "loadBaseWordFamilyLessonReadModel:members",
  );
  if (!members) return null;
  const memberIds = [...new Set(members.map((member) => member.canonical_word_id))];
  const words = await readRows<WordRow>(
    client.from("canonical_teaching_dictionary_words")
      .select("id, display_word")
      .eq("row_status", "active")
      .eq("review_status", "approved_for_first_exposure")
      .in("id", memberIds),
    "loadBaseWordFamilyLessonReadModel:words",
  );
  if (!words) return null;
  const dictationSentences = await readRows<DictationSentenceRow>(
    client.from("canonical_teaching_dictionary_dictation_sentences")
      .select("canonical_word_id, dictation_sentence, dictation_target_token_index, audio_text")
      .eq("row_status", "active")
      .eq("review_status", "approved_for_first_exposure")
      .in("canonical_word_id", memberIds),
    "loadBaseWordFamilyLessonReadModel:dictationSentences",
  );
  if (!dictationSentences) return null;
  const wordById = new Map(words.map((word) => [word.id, word]));
  const dictationSentenceByWordId = new Map(dictationSentences.map((sentence) => [sentence.canonical_word_id, sentence]));
  const membersByFamily = new Map<string, MemberRow[]>();
  for (const member of members) membersByFamily.set(member.base_word_family_id, [...(membersByFamily.get(member.base_word_family_id) ?? []), member]);
  const familyByKey = new Map(families.map((family) => [family.base_family_key, family]));
  const sections: BaseWordFamilySnapshotSection[] = [];
  for (const requested of request.sections) {
    const family = familyByKey.get(requested.baseFamilyKey);
    if (!family) return null;
    const familyMembers = membersByFamily.get(family.id) ?? [];
    const baseMember = familyMembers.find((member) => member.member_role === "base");
    const baseWord = baseMember ? approvedWord(baseMember, wordById.get(baseMember.canonical_word_id), dictationSentenceByWordId.get(baseMember.canonical_word_id)) : null;
    const guidedWords = requested.guidedWordIds.map((id) => {
      const member = familyMembers.find((candidate) => candidate.canonical_word_id === id);
      return member ? approvedWord(member, wordById.get(id), dictationSentenceByWordId.get(id)) : null;
    });
    if (!baseWord || guidedWords.some((word) => word === null) || !requested.guidedWordIds.includes(baseWord.canonicalWordId)) return null;
    sections.push({ baseFamilyKey: family.base_family_key, baseWord, baseMeaning: family.base_meaning, etymologyRoute: family.etymology_route!, authenticTargetWordIds: requested.authenticTargetWordIds, guidedWords: guidedWords as BaseWordFamilySnapshotWord[] });
  }
  return { microSkillKey: request.microSkillKey, contentVersion: request.contentVersion, authenticTargets: request.authenticTargets, familySections: sections, independentSlots: request.independentSlots, pilotLessonNumber: request.pilotLessonNumber };
}
