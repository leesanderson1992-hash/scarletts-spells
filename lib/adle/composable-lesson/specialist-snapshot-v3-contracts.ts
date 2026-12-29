import type {NativePluralLessonV1} from '../plurals/native-lesson';
import type {IrregularPastLessonV1} from "../irregular-past/contracts";
import type { CompiledGreekRootSnapshotV3 } from "../morphology/greek-root-snapshot";
import type { AssignmentHeaderDraft, AssignmentItemDraft } from "../assignment-persistence";
import type { ActivatedCompoundWordReleaseV2 } from "../morphology/compound-word-release-loader";
import type { DynamicAffixCompilerDecision } from "../morphology/dynamic-affix-compiler-rollout";
import type { DynamicAffixSelection } from "../morphology/affix-word-lab";
import type { ResolvedDynamicAffixLessonV3 } from "../morphology/dynamic-affix-runtime";
import type { ResolvedCompoundWordFirstImpressionV2 } from "../morphology/resolved-compound-word-lesson-v2";
import type { DynamicPrefixCompilerDecision } from "../morphology/dynamic-prefix-compiler-rollout";
import type { DynamicPrefixSelection } from "../morphology/dynamic-prefix-word-lab";
import type { ResolvedDynamicPrefixLessonV2 } from "../morphology/dynamic-prefix-runtime";
import type { ResolvedBaseWordFamilyLessonV2 } from "../morphology/resolved-base-word-family-lesson-v2";
import type { ActivatedBaseWordReleaseAuthority } from "../curriculum-release-activation";
import type { CompiledLessonSnapshotV3 } from "./generic-snapshot-v3-contracts";
import type { ComparativeLessonV1 } from "../inflection/contracts";
import type { EdLessonV1 } from "../ed-sounds/lesson";
import type { IngLessonV1 } from "../ing/contracts";
import type { HomophoneLessonSnapshotV1 } from "../homophone/lesson";
import type { LatinRootCanonicalLessonV1 } from "../morphology/latin-root-canonical";
import type { WeakVowelLessonV1 } from "../weak-vowel/lesson";

export const SPECIALIST_SNAPSHOT_V3_COMPILER_VERSION =
  "adle_specialist_snapshot_compiler_v3" as const;
export const SPECIALIST_SNAPSHOT_V3_VALIDATOR_VERSION =
  "adle_specialist_snapshot_validator_v3" as const;
export const SPECIALIST_SNAPSHOT_V3_REGISTRY_VERSION =
  "adle_specialist_canonical_contracts_v1" as const;

export type SpecialistSnapshotItemBindingV3 = {
  sourceEntityId: string;
  position: number;
  inputSource: "assignment_items.prompt_data";
};

export type SpecialistCanonicalActivitySnapshotV3 = {
  contractVersion: 3;
  activityId: string;
  label: string;
  order: number;
  sectionKey: "lesson_intro" | "guided_practice" | "lesson_production" | "lesson_dictation" | "lesson_reflection";
  canonical: { concept: string; mode: string; contractVersion: 1 };
  payload: Record<string, unknown>;
  itemBindings: readonly SpecialistSnapshotItemBindingV3[];
  wordSnapshotIds: readonly string[];
  ownership: "assignment_items" | "route_owned";
};

export type SpecialistSnapshotAuthorityV3 = {
  authorityType:
    | "release_manifest"
    | "activation_revision"
    | "dependency_set"
    | "compound_structure"
    | "adjective_degree_families"
    | "irregular_past_word_members"
    | "plural_s_word_members" | "plural_es_word_members" | "plural_ies_word_members"
    | "irregular_plural_word_members"
    | "ed_sound_word_members"
    | "ing_word_members"
    | "teaching_content"
    | "teaching_dictionary_closure"
    | "affix_profile_content"
    | "affix_member_content"
    | "reviewed_morphology"
    | "teaching_dictionary_word"
    | "dictation_content"
    | "suffix_resolver_mapping"
    | "shared_affix_source"
    | "shared_affix_lesson"
    | "public_payload"
    | "recipe_content";
  authorityId: string;
  version: string;
  sourceHash: string;
};

/**
 * Additive Snapshot-v3 specialist branch. The established generic v3 type and
 * validator remain untouched and continue to require `generic_composer`.
 */
export type CompiledCompoundWordSpecialistSnapshotV3 = {
  snapshotSchemaVersion: 3;
  compilerVersion: typeof SPECIALIST_SNAPSHOT_V3_COMPILER_VERSION;
  validatorVersion: typeof SPECIALIST_SNAPSHOT_V3_VALIDATOR_VERSION;
  canonicalContractRegistryVersion: typeof SPECIALIST_SNAPSHOT_V3_REGISTRY_VERSION;
  route: { routeId: "compound_word_lab"; routeVersion: "v2" };
  recipe: { recipeKey: "compound_word_lab"; recipeVersion: "v2" };
  payload: {
    kind: "compound_word_lesson_v2";
    version: 2;
    resolvedLesson: ResolvedCompoundWordFirstImpressionV2;
  };
  runtime: { adapterKey: "compound_word_v2"; rendererKey: "compound_word_guided" };
  assignment: { generationSource: "adle_composer_v1"; itemCount: 18 };
  taxonomy: { microSkillKey: string };
  words: readonly {
    wordSnapshotId: string;
    order: number;
    canonicalWordId: string;
    displayWord: string;
    learningItemId: string | null;
    lineageKind: "learner_target" | "generated_transfer";
  }[];
  activities: readonly SpecialistCanonicalActivitySnapshotV3[];
  segments: readonly [{ segmentId: "lesson"; wordSnapshotIds: readonly string[]; activityIds: readonly string[] }];
  contentVersions: readonly SpecialistSnapshotAuthorityV3[];
  provenance: {
    sourceKind: "compiled_specialist_assignment";
    fingerprintAlgorithm: "sha256";
    fingerprintVersion: 1;
    sourceFingerprint: string;
  };
};

export type CompiledDynamicAffixSpecialistSnapshotV3 = {
  snapshotSchemaVersion: 3;
  compilerVersion: typeof SPECIALIST_SNAPSHOT_V3_COMPILER_VERSION;
  validatorVersion: typeof SPECIALIST_SNAPSHOT_V3_VALIDATOR_VERSION;
  canonicalContractRegistryVersion: typeof SPECIALIST_SNAPSHOT_V3_REGISTRY_VERSION;
  route: { routeId: "dynamic_affix_word_lab"; routeVersion: "v3" };
  recipe: { recipeKey: "dynamic_affix_word_lab"; recipeVersion: "v3" };
  payload: {
    kind: "dynamic_affix_lesson_v3";
    version: 3;
    resolvedLesson: ResolvedDynamicAffixLessonV3;
  };
  runtime: { adapterKey: "dynamic_affix_v3"; rendererKey: "morphology_guided" };
  assignment: { generationSource: "adle_composer_v1"; itemCount: 16 | 18 };
  taxonomy: { microSkillKey: string };
  words: readonly {
    wordSnapshotId: string;
    order: number;
    canonicalWordId: string;
    displayWord: string;
    learningItemId: string | null;
    lineageKind: "authentic_target" | "transfer";
  }[];
  activities: readonly SpecialistCanonicalActivitySnapshotV3[];
  segments: readonly [{ segmentId: "lesson"; wordSnapshotIds: readonly string[]; activityIds: readonly string[] }];
  contentVersions: readonly SpecialistSnapshotAuthorityV3[];
  provenance: {
    sourceKind: "compiled_specialist_assignment";
    fingerprintAlgorithm: "sha256";
    fingerprintVersion: 1;
    sourceFingerprint: string;
  };
};

export type CompiledDynamicPrefixSpecialistSnapshotV3 = Omit<CompiledDynamicAffixSpecialistSnapshotV3,
  "route" | "recipe" | "payload" | "runtime" | "assignment"> & {
  route: { routeId: "dynamic_prefix_word_lab"; routeVersion: "v2" };
  recipe: { recipeKey: "dynamic_prefix_word_lab"; recipeVersion: "v2" };
  payload: { kind: "dynamic_prefix_lesson_v2"; version: 2; resolvedLesson: ResolvedDynamicPrefixLessonV2 };
  runtime: { adapterKey: "dynamic_prefix_v2"; rendererKey: "morphology_guided" };
  assignment: { generationSource: "adle_composer_v1"; itemCount: 16 | 18 | 19 | 20 };
};

export type CompiledBaseWordSpecialistSnapshotV3 = Omit<CompiledDynamicAffixSpecialistSnapshotV3,
  "route" | "recipe" | "payload" | "runtime" | "assignment"> & {
  route: { routeId: "base_word_lab"; routeVersion: "v2" };
  recipe: { recipeKey: "base_word_family"; recipeVersion: "v1" };
  payload: { kind: "base_word_family_snapshot_v1"; version: 1; resolvedLesson: ResolvedBaseWordFamilyLessonV2 };
  runtime: { adapterKey: "base_word_family_v1"; rendererKey: "base_word_family_guided" };
  assignment: { generationSource: "adle_base_word_family_pilot_v1"; itemCount: 18 };
};

export type CompiledSpecialistSnapshotV3 =
  | CompiledCompoundWordSpecialistSnapshotV3
  | CompiledDynamicAffixSpecialistSnapshotV3
  | CompiledDynamicPrefixSpecialistSnapshotV3
  | CompiledBaseWordSpecialistSnapshotV3
  | CompiledComparativeSpecialistSnapshotV3
  | CompiledIrregularPastSpecialistSnapshotV3
  | CompiledPluralSpecialistSnapshotV3
  | CompiledEdSoundsSpecialistSnapshotV3
  | CompiledIngSpecialistSnapshotV3
  | CompiledHomophoneSpecialistSnapshotV3
  | CompiledWeakVowelSpecialistSnapshotV3
  | CompiledLatinRootSpecialistSnapshotV3
  | CompiledGreekRootSnapshotV3;

export type CompiledWeakVowelSpecialistSnapshotV3 = Omit<CompiledDynamicAffixSpecialistSnapshotV3,
  "route" | "recipe" | "payload" | "runtime" | "assignment"> & {
  route: { routeId: "weak_vowel_word_lab"; routeVersion: "v1" };
  recipe: { recipeKey: "weak_vowel_word_lab"; recipeVersion: "v1" };
  payload: { kind: "weak_vowel_lesson_v1"; version: 1; resolvedLesson: WeakVowelLessonV1 };
  runtime: { adapterKey: "weak_vowel_v1"; rendererKey: "weak_vowel_guided" };
  assignment: { generationSource: "adle_composer_v1"; itemCount: number };
};

export type CompiledLatinRootSpecialistSnapshotV3 = Omit<CompiledWeakVowelSpecialistSnapshotV3,
  "route" | "recipe" | "payload" | "runtime"> & {
  route: { routeId: "latin_root_word_lab"; routeVersion: "v1" };
  recipe: { recipeKey: "latin_root_word_lab"; recipeVersion: "v1" };
  payload: { kind: "latin_root_lesson_v1"; version: 1; resolvedLesson: LatinRootCanonicalLessonV1 };
  runtime: { adapterKey: "latin_root_v1"; rendererKey: "latin_root_guided" };
};

export type CompiledHomophoneSpecialistSnapshotV3 = Omit<CompiledDynamicAffixSpecialistSnapshotV3,
  "route" | "recipe" | "payload" | "runtime" | "assignment"> & {
  route: { routeId: "homophone_word_lab"; routeVersion: "v2" };
  recipe: { recipeKey: "homophone_word_lab"; recipeVersion: "v2" };
  payload: { kind: "homophone_lesson_v2"; version: 2; resolvedLesson: HomophoneLessonSnapshotV1 };
  runtime: { adapterKey: "homophone_v2"; rendererKey: "homophone_guided" };
  assignment: { generationSource: "adle_composer_v1"; itemCount: number };
};

export type CompiledIngSpecialistSnapshotV3 = Omit<CompiledDynamicAffixSpecialistSnapshotV3,
  "route" | "recipe" | "payload" | "runtime" | "assignment"> & {
  route: { routeId: "ing_endings_word_lab"; routeVersion: "v1" };
  recipe: { recipeKey: "ing_endings_word_lab"; recipeVersion: "v1" };
  payload: { kind: "ing_endings_lesson_v1"; version: 1; resolvedLesson: IngLessonV1 };
  runtime: { adapterKey: "ing_endings_v1"; rendererKey: "ing_endings_guided" };
  assignment: { generationSource: "adle_composer_v1"; itemCount: number };
};

export type CompiledComparativeSpecialistSnapshotV3 = Omit<CompiledDynamicAffixSpecialistSnapshotV3,
  "route" | "recipe" | "payload" | "runtime" | "assignment"> & {
  route: { routeId: "comparative_superlative_word_lab"; routeVersion: "v1" };
  recipe: { recipeKey: "comparative_superlative_word_lab"; recipeVersion: "v1" };
  payload: { kind: "comparative_superlative_lesson_v1"; version: 1; resolvedLesson: ComparativeLessonV1 };
  runtime: { adapterKey: "comparative_superlative_v1"; rendererKey: "comparative_superlative_guided" };
  assignment: { generationSource: "adle_composer_v1"; itemCount: 22 | 23 | 24 };
};

/** Route is the v3 discriminator; each branch retains its own exact validator. */
export type CompiledAdleLessonSnapshotV3 =
  | CompiledLessonSnapshotV3
  | CompiledSpecialistSnapshotV3;

export type SpecialistSnapshotV3ValidationItem = Pick<
  AssignmentItemDraft,
  "sourceEntityId" | "position" | "templateKey" | "targetWord"
> & {
  sectionKey: string;
  canonicalWordId: string | null;
  promptData: Record<string, unknown>;
  metadata?: Record<string, unknown>;
};

export type CompileCompoundWordSpecialistSnapshotV3Input = {
  payload: ResolvedCompoundWordFirstImpressionV2;
  releaseAuthority: ActivatedCompoundWordReleaseV2;
  header: AssignmentHeaderDraft;
  items: readonly AssignmentItemDraft[];
};

export type CompileDynamicAffixSpecialistSnapshotV3Input = {
  payload: ResolvedDynamicAffixLessonV3;
  selection: DynamicAffixSelection;
  compilerDecision: Extract<DynamicAffixCompilerDecision, { ok: true }>;
  header: AssignmentHeaderDraft;
  items: readonly AssignmentItemDraft[];
};

export type CompileDynamicPrefixSpecialistSnapshotV3Input = {
  payload: ResolvedDynamicPrefixLessonV2;
  selection: DynamicPrefixSelection;
  compilerDecision: Extract<DynamicPrefixCompilerDecision, { ok: true }>;
  header: AssignmentHeaderDraft;
  items: readonly AssignmentItemDraft[];
};

export type CompileBaseWordSpecialistSnapshotV3Input = {
  payload: ResolvedBaseWordFamilyLessonV2;
  releaseAuthority: ActivatedBaseWordReleaseAuthority;
  header: AssignmentHeaderDraft;
  items: readonly AssignmentItemDraft[];
};

export const SPECIALIST_SNAPSHOT_V3_BLOCKER_CODES = [
  "malformed_specialist_snapshot_v3",
  "specialist_version_mismatch",
  "specialist_route_mismatch",
  "specialist_payload_mismatch",
  "specialist_runtime_mismatch",
  "specialist_assignment_mismatch",
  "specialist_content_provenance_malformed",
  "specialist_unsupported_canonical_contract",
  "specialist_canonical_payload_malformed",
  "specialist_duplicate_item_binding",
  "specialist_unbound_assignment_item",
  "specialist_item_binding_mismatch",
  "specialist_resolved_lesson_mismatch",
  "specialist_fingerprint_mismatch",
] as const;

export type SpecialistSnapshotV3BlockerCode = typeof SPECIALIST_SNAPSHOT_V3_BLOCKER_CODES[number];
export type SpecialistSnapshotV3ValidationResult =
  | { ok: true; snapshot: CompiledSpecialistSnapshotV3 }
  | { ok: false; blockers: readonly { code: SpecialistSnapshotV3BlockerCode; detail?: string }[] };

export type CompiledEdSoundsSpecialistSnapshotV3 = Omit<CompiledIngSpecialistSnapshotV3,"route"|"recipe"|"payload"|"runtime"> & {
 route:{routeId:"ed_ending_sounds_word_lab";routeVersion:"v1"};recipe:{recipeKey:"ed_ending_sounds_word_lab";recipeVersion:"v1"};
 payload:{kind:"ed_ending_sounds_lesson_v1";version:1;resolvedLesson:EdLessonV1};runtime:{adapterKey:"ed_ending_sounds_v1";rendererKey:"ed_ending_sounds_guided"};
};

export type CompiledIrregularPastSpecialistSnapshotV3 = Omit<CompiledIngSpecialistSnapshotV3,"route"|"recipe"|"payload"|"runtime"> & {
 route:{routeId:"irregular_past_word_lab";routeVersion:"v1"};recipe:{recipeKey:"irregular_past_word_lab";recipeVersion:"v1"};
 payload:{kind:"irregular_past_lesson_v1";version:1;resolvedLesson:IrregularPastLessonV1};runtime:{adapterKey:"irregular_past_v1";rendererKey:"irregular_past_guided"};
};

export type CompiledPluralSpecialistSnapshotV3 = Omit<CompiledIngSpecialistSnapshotV3,"route"|"recipe"|"payload"|"runtime"> & {
 route:{routeId:"plural_s_word_lab" | "plural_es_word_lab" | "plural_ies_word_lab" | "plural_ves_word_lab" | "irregular_plural_word_lab";routeVersion:"v1"};recipe:{recipeKey:"plural_s_word_lab" | "plural_es_word_lab" | "plural_ies_word_lab" | "plural_ves_word_lab" | "irregular_plural_word_lab";recipeVersion:"v1"};
 payload:{kind:"plural_s_lesson_v1" | "plural_es_lesson_v1" | "plural_ies_lesson_v1" | "plural_ves_lesson_v1" | "irregular_plural_lesson_v1";version:1;resolvedLesson:NativePluralLessonV1};runtime:{adapterKey:"plural_s_v1" | "plural_es_v1" | "plural_ies_v1" | "plural_ves_v1" | "irregular_plural_v1";rendererKey:"plural_s_guided" | "plural_es_guided" | "plural_ies_guided" | "plural_ves_guided" | "irregular_plural_guided"};
};
