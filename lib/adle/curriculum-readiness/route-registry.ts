import {pluralDefinition} from '../plurals/definition';
import { DYNAMIC_SUFFIX_PROFILE_KEYS } from "@/lib/adle/morphology/dynamic-suffix-profile-keys";
import type {
  LessonActivityKind,
  LessonPayloadKind,
  LessonRecipeReference,
  LessonRendererKey,
  LessonRuntimeAdapterKey,
} from "../composable-lesson/contracts";
import { COMPARATIVE_MICRO_SKILLS } from "../inflection/contracts";
import { ENDING_MICRO_SKILLS } from "../ing/contracts";
import { HOMOPHONE_LESSONS } from "../homophone/lesson";
import approvedContextualLessons from "@/data/adle/homophone/convergence-v1/approved-lesson-content.json";
import functionWordLessons from "@/data/adle/homophone/convergence-v1/function-word-dictionary-content.json";
import { WEAK_VOWEL_MICRO_SKILLS } from "../word-lab/weak-vowel-dinner";

/**
 * Declarative implementation inventory for the central curriculum-readiness
 * reader. This is not an activation switch: observed activation facts are
 * supplied separately. New assignment writers must not consume this file as
 * permission to write.
 */

export type CurriculumRouteImplementationState =
  | "registered"
  | "legacy_render_only";

export type CurriculumActivationAuthority =
  | "generic_composer_policy"
  | "environment_and_profile_gates"
  | "environment_profile_and_child_gates"
  | "database_route_activation";

export type CurriculumPayloadKind = LessonPayloadKind;

export type CurriculumCompatibilityScope =
  | { kind: "declared_micro_skills" }
  | { kind: "generic_composer_fallback" };

export type CurriculumRouteOwnershipScope =
  | { kind: "declared_micro_skills"; microSkillKeys?: readonly string[] }
  | { kind: "skill_clusters"; skillClusterKeys: readonly string[] }
  | { kind: "recipe_contract_only" }
  | { kind: "generic_composer_fallback" };

export interface CurriculumRouteDefinition {
  routeId: string;
  routeVersion: string;
  /** Recipe/compiler support, not route ownership. A cluster-owned route can
   * own additional micro-skills while keeping them fail-closed until their
   * governed curriculum and recipe are ready. */
  supportedMicroSkillKeys: readonly string[];
  routeOwnership: CurriculumRouteOwnershipScope;
  implementationState: CurriculumRouteImplementationState;
  /** Route code can compile new assignments only after observed gates allow it. */
  newAssignmentCapable: boolean;
  requiresAuthenticSelectableItem: boolean;
  payloadKind: CurriculumPayloadKind;
  payloadVersions: readonly number[];
  activationAuthority: CurriculumActivationAuthority;
  /** Defaults to canonical_word_support. Specialist routes may instead prove
   * word/skill authority inside their exact immutable route content. */
  wordSupportAuthority?: "canonical_word_support" | "route_content";
  /** Defaults to the mutable canonical dictionary projection. A release-bound
   * route can instead provide the exact target semantics in route content. */
  canonicalContentAuthority?: "canonical_dictionary" | "route_content";
  compatibilityScope: CurriculumCompatibilityScope;
  recipes: readonly LessonRecipeReference[];
  runtimeAdapterKey: LessonRuntimeAdapterKey;
  rendererKey: LessonRendererKey;
  legacyDetectionRules: readonly string[];
  requiredActivities: readonly LessonActivityKind[];
  intentionalItemCounts: readonly number[];
  wordCounts: {
    lesson: readonly [min: number, max: number];
    authentic: readonly [min: number, max: number];
    transfer: readonly [min: number, max: number];
  };
  coverageRequirements: readonly (
    | "none"
    | "distinct_forms"
    | "meaning_groups"
    | "family_sections"
    | "unique_dictation_sentences"
  )[];
}

const pluralRoute:CurriculumRouteDefinition={
 routeId:"plural_s_word_lab",routeVersion:"v1",supportedMicroSkillKeys:["D4_INF_PLURALS_S"],routeOwnership:{kind:"declared_micro_skills"},
 implementationState:"registered",newAssignmentCapable:true,requiresAuthenticSelectableItem:true,payloadKind:"plural_s_lesson_v1",payloadVersions:[1],
 activationAuthority:"database_route_activation",wordSupportAuthority:"route_content",canonicalContentAuthority:"route_content",compatibilityScope:{kind:"declared_micro_skills"},
 recipes:[{recipeKey:"plural_s_word_lab",recipeVersion:"v1"}],runtimeAdapterKey:"plural_s_v1",rendererKey:"plural_s_guided",legacyDetectionRules:[],
 requiredActivities:["introduction","meaning_sort","meaning_match","word_build","cover_check","dictation","reflection"],intentionalItemCounts:[23],
 wordCounts:{lesson:[6,6],authentic:[1,6],transfer:[0,5]},coverageRequirements:["unique_dictation_sentences"],
};

const es=pluralDefinition('D4_INF_PLURALS_ES');
const pluralEsRoute:CurriculumRouteDefinition={...pluralRoute,routeId:es.route,supportedMicroSkillKeys:[es.skill],payloadKind:es.payload,recipes:[{recipeKey:es.route,recipeVersion:'v1'}],runtimeAdapterKey:es.adapter,rendererKey:es.renderer};

const ies=pluralDefinition('D4_INF_PLURALS_IES');
const pluralIesRoute:CurriculumRouteDefinition={...pluralEsRoute,routeId:ies.route,supportedMicroSkillKeys:[ies.skill],payloadKind:ies.payload,recipes:[{recipeKey:ies.route,recipeVersion:'v1'}],runtimeAdapterKey:ies.adapter,rendererKey:ies.renderer,intentionalItemCounts:[26,27,28,29]};

const ves=pluralDefinition('D4_INF_PLURALS_VES');
const pluralVesRoute:CurriculumRouteDefinition={...pluralIesRoute,routeId:ves.route,supportedMicroSkillKeys:[ves.skill],payloadKind:ves.payload,recipes:[{recipeKey:ves.route,recipeVersion:'v1'}],runtimeAdapterKey:ves.adapter,rendererKey:ves.renderer};

const irregularPlural=pluralDefinition('D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS');
const irregularPluralRoute:CurriculumRouteDefinition={...pluralVesRoute,routeId:irregularPlural.route,supportedMicroSkillKeys:[irregularPlural.skill],payloadKind:irregularPlural.payload,recipes:[{recipeKey:irregularPlural.route,recipeVersion:'v1'}],runtimeAdapterKey:irregularPlural.adapter,rendererKey:irregularPlural.renderer};

export const ADLE_CURRICULUM_ROUTE_REGISTRY: readonly CurriculumRouteDefinition[] = [
  ...(((process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')==='https://qkpjbajicacbrphthibk.supabase.co'&&process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT==='staging')||(process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')==='https://wwohrqtunajrbwxyssjf.supabase.co'&&process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT==='production'))&&process.env.ADLE_IRREGULAR_PLURAL_NATIVE_WORKBOOK==='enabled'?[irregularPluralRoute]:[]),
  ...(((process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')==='https://qkpjbajicacbrphthibk.supabase.co'&&process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT==='staging')||
    (process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')==='https://wwohrqtunajrbwxyssjf.supabase.co'&&process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT==='production'))&&process.env.ADLE_PLURAL_VES_NATIVE_WORKBOOK==='enabled'?[pluralVesRoute]:[]),
  ...(["https://qkpjbajicacbrphthibk.supabase.co","https://wwohrqtunajrbwxyssjf.supabase.co"].includes(process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')??'')?[pluralIesRoute]:[]),
  // Registration describes capability; current release authority and the
  // environment-bound loader still control admission and activation.
  ...(["https://qkpjbajicacbrphthibk.supabase.co","https://wwohrqtunajrbwxyssjf.supabase.co"].includes(process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')??'')?[pluralEsRoute]:[]),
  ...(["https://qkpjbajicacbrphthibk.supabase.co","https://wwohrqtunajrbwxyssjf.supabase.co"].includes(process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")??"")?[pluralRoute]:[]),
  {
    routeId:"irregular_past_word_lab",routeVersion:"v1",supportedMicroSkillKeys:["D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST"],
    routeOwnership:{kind:"declared_micro_skills"},implementationState:"registered",newAssignmentCapable:true,requiresAuthenticSelectableItem:true,
    payloadKind:"irregular_past_lesson_v1",payloadVersions:[1],activationAuthority:"database_route_activation",wordSupportAuthority:"route_content",canonicalContentAuthority:"route_content",
    compatibilityScope:{kind:"declared_micro_skills"},recipes:[{recipeKey:"irregular_past_word_lab",recipeVersion:"v1"}],runtimeAdapterKey:"irregular_past_v1",rendererKey:"irregular_past_guided",legacyDetectionRules:[],
    requiredActivities:["introduction","meaning_match","meaning_sort","word_build","cover_check","dictation","reflection"],intentionalItemCounts:[28,29,30],wordCounts:{lesson:[6,6],authentic:[1,6],transfer:[0,5]},coverageRequirements:["unique_dictation_sentences"],
  },
  {
    routeId:"ed_ending_sounds_word_lab",routeVersion:"v1",supportedMicroSkillKeys:["D4_INF_PAST_TENSE_ED_T_SOUND","D4_INF_PAST_TENSE_ED_D_SOUND","D4_INF_PAST_TENSE_ED_ID_SOUND"],
    routeOwnership:{kind:"skill_clusters",skillClusterKeys:["D4_INF_ED_ENDING_SOUNDS"]},implementationState:"registered",newAssignmentCapable:true,requiresAuthenticSelectableItem:true,
    payloadKind:"ed_ending_sounds_lesson_v1",payloadVersions:[1],activationAuthority:"database_route_activation",wordSupportAuthority:"route_content",canonicalContentAuthority:"route_content",
    compatibilityScope:{kind:"declared_micro_skills"},recipes:[{recipeKey:"ed_ending_sounds_word_lab",recipeVersion:"v1"}],runtimeAdapterKey:"ed_ending_sounds_v1",rendererKey:"ed_ending_sounds_guided",legacyDetectionRules:[],
    requiredActivities:["introduction","cleaver","word_build","cover_check","dictation","reflection"],intentionalItemCounts:[20,21,22,23,24],wordCounts:{lesson:[4,4],authentic:[1,4],transfer:[0,3]},coverageRequirements:["unique_dictation_sentences"],
  },
  {
    routeId: "greek_root_word_lab", routeVersion: "v1", supportedMicroSkillKeys: ["D4_MOR_ROOTS_COMMON_GREEK_ROOTS"],
    routeOwnership: { kind: "declared_micro_skills" }, implementationState: "registered", newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true, payloadKind: "greek_root_lesson_v1", payloadVersions: [1],
    activationAuthority: "database_route_activation", wordSupportAuthority: "route_content", canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" }, recipes: [{ recipeKey: "greek_root_word_lab", recipeVersion: "v1" }],
    runtimeAdapterKey: "greek_root_v1", rendererKey: "greek_root_guided", legacyDetectionRules: [],
    requiredActivities: ["introduction", "family_reveal", "word_build", "cleaver", "meaning_match", "guided_prompt", "cover_check", "dictation", "reflection"],
    intentionalItemCounts: [36], wordCounts: { lesson: [5, 5], authentic: [2, 5], transfer: [0, 3] },
    coverageRequirements: ["family_sections", "unique_dictation_sentences"],
  },
  {
    routeId: "latin_root_word_lab", routeVersion: "v1", supportedMicroSkillKeys: ["D4_MOR_ROOTS_COMMON_GREEK_ROOTS","D4_MOR_ROOTS_COMMON_LATIN_ROOTS"],
    // Retain Greek recipe compatibility for saved shared-engine lessons.
    routeOwnership: { kind: "declared_micro_skills", microSkillKeys: ["D4_MOR_ROOTS_COMMON_LATIN_ROOTS"] }, implementationState: "registered", newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true, payloadKind: "latin_root_lesson_v1", payloadVersions: [1],
    activationAuthority: "database_route_activation", wordSupportAuthority: "route_content", canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" }, recipes: [{ recipeKey: "latin_root_word_lab", recipeVersion: "v1" }],
    runtimeAdapterKey: "latin_root_v1", rendererKey: "latin_root_guided", legacyDetectionRules: [],
    requiredActivities: ["introduction", "family_reveal", "word_build", "cover_check", "dictation", "reflection"],
    intentionalItemCounts: [17, 20], wordCounts: { lesson: [5, 6], authentic: [1, 6], transfer: [0, 5] },
    coverageRequirements: ["family_sections", "unique_dictation_sentences"],
  },
  {
    routeId: "weak_vowel_word_lab", routeVersion: "v1", supportedMicroSkillKeys: [...WEAK_VOWEL_MICRO_SKILLS].sort(),
    routeOwnership: { kind: "declared_micro_skills" }, implementationState: "registered", newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true, payloadKind: "weak_vowel_lesson_v1", payloadVersions: [1],
    activationAuthority: "database_route_activation", wordSupportAuthority: "route_content", canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" }, recipes: [{ recipeKey: "weak_vowel_word_lab", recipeVersion: "v1" }],
    runtimeAdapterKey: "weak_vowel_v1", rendererKey: "weak_vowel_guided", legacyDetectionRules: [],
    requiredActivities: ["introduction", "call_it_to_dinner", "vowel_detective", "cover_check", "dictation", "reflection"],
    // One introduction plus four items per selected word.
    intentionalItemCounts: [17, 21, 25], wordCounts: { lesson: [4, 6], authentic: [1, 6], transfer: [0, 5] },
    coverageRequirements: ["unique_dictation_sentences"],
  },
  {
    routeId: "homophone_word_lab", routeVersion: "v2", supportedMicroSkillKeys: HOMOPHONE_LESSONS.map(lesson => lesson.microSkillKey).sort(),
    routeOwnership: { kind: "declared_micro_skills" }, implementationState: "registered", newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true, payloadKind: "homophone_lesson_v2", payloadVersions: [2],
    activationAuthority: "database_route_activation", wordSupportAuthority: "route_content", canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" }, recipes: [{ recipeKey: "homophone_word_lab", recipeVersion: "v2" }],
    runtimeAdapterKey: "homophone_v2", rendererKey: "homophone_guided", legacyDetectionRules: [],
    requiredActivities: ["introduction", "meaning_sort", "cover_check", "dictation", "reflection"],
    intentionalItemCounts: [14, 15, 16], wordCounts: { lesson: [2, 4], authentic: [1, 4], transfer: [0, 3] },
    coverageRequirements: ["distinct_forms", "unique_dictation_sentences"],
  },
  {
    routeId: "homophone_contextual_choice", routeVersion: "v1",
    supportedMicroSkillKeys: [...approvedContextualLessons.lessons, ...functionWordLessons.lessons].map(lesson => lesson.microSkillKey).sort(),
    // Shared keys retain their spelling-intake owner. The contextual route is
    // selected explicitly through its child-scoped activation for sentence
    // evidence; supporting that route must not create a second default owner.
    routeOwnership: { kind: "declared_micro_skills", microSkillKeys:
      [...approvedContextualLessons.lessons, ...functionWordLessons.lessons]
        .map(lesson => lesson.microSkillKey)
        .filter(key => !HOMOPHONE_LESSONS.some(lesson => lesson.microSkillKey === key)).sort() }, implementationState: "registered", newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true, payloadKind: "homophone_contextual_lesson_v1", payloadVersions: [1],
    activationAuthority: "database_route_activation", wordSupportAuthority: "route_content", canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" },
    recipes: [{ recipeKey: "homophone_contextual_choice", recipeVersion: "v1" }],
    runtimeAdapterKey: "homophone_contextual_v1", rendererKey: "homophone_contextual_guided", legacyDetectionRules: [],
    requiredActivities: ["introduction", "meaning_sort", "cover_check", "dictation", "reflection"],
    intentionalItemCounts: [2, 3, 4, 5, 6, 7, 8, 9],
    wordCounts: { lesson: [2, 9], authentic: [1, 9], transfer: [0, 8] },
    coverageRequirements: ["distinct_forms", "unique_dictation_sentences"],
  },
  {
    routeId: "ing_endings_word_lab", routeVersion: "v1", supportedMicroSkillKeys: [...ENDING_MICRO_SKILLS].sort(),
    routeOwnership: { kind: "declared_micro_skills" }, implementationState: "registered", newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true, payloadKind: "ing_endings_lesson_v1", payloadVersions: [1],
    activationAuthority: "database_route_activation", wordSupportAuthority: "route_content", canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" }, recipes: [{ recipeKey: "ing_endings_word_lab", recipeVersion: "v1" }],
    runtimeAdapterKey: "ing_endings_v1", rendererKey: "ing_endings_guided", legacyDetectionRules: [],
    requiredActivities: ["introduction", "meaning_match", "word_build", "cleaver", "cover_check", "dictation", "reflection"],
    intentionalItemCounts: [20, 21, 22, 23, 24, 25], wordCounts: { lesson: [6, 6], authentic: [1, 6], transfer: [0, 5] },
    coverageRequirements: ["distinct_forms", "unique_dictation_sentences"],
  },
  {
    routeId: "comparative_superlative_word_lab", routeVersion: "v1", supportedMicroSkillKeys: [...COMPARATIVE_MICRO_SKILLS].sort(),
    routeOwnership: { kind: "declared_micro_skills" }, implementationState: "registered", newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true, payloadKind: "comparative_superlative_lesson_v1", payloadVersions: [1],
    activationAuthority: "database_route_activation", wordSupportAuthority: "route_content", canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" }, recipes: [{ recipeKey: "comparative_superlative_word_lab", recipeVersion: "v1" }],
    runtimeAdapterKey: "comparative_superlative_v1", rendererKey: "comparative_superlative_guided", legacyDetectionRules: [],
    requiredActivities: ["introduction", "word_build", "meaning_sort", "cleaver", "cover_check", "dictation", "reflection"],
    intentionalItemCounts: [22, 23, 24], wordCounts: { lesson: [6, 6], authentic: [2, 4], transfer: [2, 4] },
    coverageRequirements: ["family_sections", "distinct_forms", "unique_dictation_sentences"],
  },
  {
    routeId: "generic_composer",
    routeVersion: "v1",
    supportedMicroSkillKeys: [],
    routeOwnership: { kind: "generic_composer_fallback" },
    implementationState: "registered",
    newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true,
    payloadKind: "composed_daily_plan",
    payloadVersions: [1],
    activationAuthority: "generic_composer_policy",
    compatibilityScope: { kind: "generic_composer_fallback" },
    recipes: [{ recipeKey: "generic_first_exposure", recipeVersion: "v1" }],
    runtimeAdapterKey: "generic_composer_v1",
    rendererKey: "generic_session",
    legacyDetectionRules: ["no recognised rich-lesson root payload"],
    requiredActivities: [
      "introduction",
      "guided_prompt",
      "cover_check",
      "dictation",
    ],
    intentionalItemCounts: [],
    wordCounts: { lesson: [1, 8], authentic: [1, 8], transfer: [0, 8] },
    coverageRequirements: ["none"],
  },
  {
    routeId: "base_word_lab",
    routeVersion: "v2",
    supportedMicroSkillKeys: [
      "D4_MOR_BASE_WORDS_IDENTIFY_BASE",
    ],
    routeOwnership: {
      kind: "skill_clusters",
      skillClusterKeys: ["D4_MOR_BASE_WORDS"],
    },
    implementationState: "registered",
    newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true,
    payloadKind: "base_word_family_snapshot_v1",
    payloadVersions: [1],
    activationAuthority: "database_route_activation",
    wordSupportAuthority: "route_content",
    canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" },
    recipes: [{ recipeKey: "base_word_family", recipeVersion: "v1" }],
    runtimeAdapterKey: "base_word_family_v1",
    rendererKey: "base_word_family_guided",
    legacyDetectionRules: ["prompt_data.pilotActivityId=strategy-intro"],
    requiredActivities: [
      "introduction",
      "family_reveal",
      "cleaver",
      "word_build",
      "cover_check",
      "dictation",
      "reflection",
    ],
    intentionalItemCounts: [18],
    wordCounts: { lesson: [6, 6], authentic: [2, 2], transfer: [4, 4] },
    coverageRequirements: ["family_sections", "unique_dictation_sentences"],
  },
  {
    routeId: "dynamic_prefix_word_lab",
    routeVersion: "v2",
    supportedMicroSkillKeys: [
      "D4_MOR_PREFIXES_DIA",
      "D4_MOR_PREFIXES_DIS_MIS",
      "D4_MOR_PREFIXES_IN_IM_IL_IR",
      "D4_MOR_PREFIXES_RE_PRE",
      "D4_MOR_PREFIXES_SUB_INTER_SUPER",
      "D4_MOR_PREFIXES_UN",
    ],
    routeOwnership: { kind: "declared_micro_skills" },
    implementationState: "registered",
    newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true,
    payloadKind: "dynamic_prefix_lesson_v2",
    payloadVersions: [2],
    activationAuthority: "environment_and_profile_gates",
    compatibilityScope: { kind: "declared_micro_skills" },
    recipes: [{ recipeKey: "dynamic_prefix_word_lab", recipeVersion: "v2" }],
    runtimeAdapterKey: "dynamic_prefix_v2",
    rendererKey: "morphology_guided",
    legacyDetectionRules: ["prompt_data.dynamicPrefixActivityId=intro-root"],
    requiredActivities: [
      "introduction",
      "discovery",
      "cleaver",
      "meaning_sort",
      "word_build",
      "cover_check",
      "dictation",
      "reflection",
    ],
    intentionalItemCounts: [16, 18, 20],
    wordCounts: { lesson: [4, 4], authentic: [1, 4], transfer: [0, 3] },
    coverageRequirements: ["distinct_forms", "meaning_groups", "unique_dictation_sentences"],
  },
  {
    routeId: "dynamic_affix_word_lab",
    routeVersion: "v3",
    supportedMicroSkillKeys: [...DYNAMIC_SUFFIX_PROFILE_KEYS].sort(),
    routeOwnership: { kind: "declared_micro_skills" },
    implementationState: "registered",
    newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true,
    payloadKind: "dynamic_affix_lesson_v3",
    payloadVersions: [3],
    activationAuthority: "environment_and_profile_gates",
    compatibilityScope: { kind: "declared_micro_skills" },
    recipes: [{ recipeKey: "dynamic_affix_word_lab", recipeVersion: "v3" }],
    runtimeAdapterKey: "dynamic_affix_v3",
    rendererKey: "morphology_guided",
    legacyDetectionRules: ["prompt_data.dynamicAffixActivityId=intro-root"],
    requiredActivities: [
      "introduction",
      "discovery",
      "cleaver",
      "word_build",
      "cover_check",
      "dictation",
      "reflection",
    ],
    intentionalItemCounts: [16, 18],
    wordCounts: { lesson: [4, 4], authentic: [1, 4], transfer: [0, 3] },
    coverageRequirements: ["distinct_forms", "meaning_groups", "unique_dictation_sentences"],
  },
  {
    routeId: "compound_word_lab",
    routeVersion: "v2",
    supportedMicroSkillKeys: [
      "D4_MOR_COMPOUND_WORDS_CLOSED_COMPOUNDS",
      "D4_MOR_COMPOUND_WORDS_SEPARATED_HYPHENATED",
    ],
    routeOwnership: {
      kind: "skill_clusters",
      skillClusterKeys: ["D4_MOR_COMPOUND_WORDS"],
    },
    implementationState: "registered",
    newAssignmentCapable: true,
    requiresAuthenticSelectableItem: true,
    payloadKind: "compound_word_lesson_v2",
    payloadVersions: [2],
    activationAuthority: "database_route_activation",
    wordSupportAuthority: "route_content",
    canonicalContentAuthority: "route_content",
    compatibilityScope: { kind: "declared_micro_skills" },
    recipes: [{ recipeKey: "compound_word_lab", recipeVersion: "v2" }],
    runtimeAdapterKey: "compound_word_v2",
    rendererKey: "compound_word_guided",
    legacyDetectionRules: [],
    requiredActivities: [
      "introduction",
      "compound_jigsaw",
      "meaning_match",
      "cover_check",
      "dictation",
      "reflection",
    ],
    intentionalItemCounts: [18],
    wordCounts: { lesson: [4, 4], authentic: [1, 4], transfer: [0, 3] },
    coverageRequirements: ["unique_dictation_sentences"],
  },
] as const;

export function validateCurriculumRouteRegistry(
  routes: readonly CurriculumRouteDefinition[],
): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const route of routes) {
    const key = `${route.routeId}\u0000${route.routeVersion}`;
    if (!route.routeId || !route.routeVersion || seen.has(key)) {
      errors.push(`invalid_or_duplicate_route:${key}`);
    }
    seen.add(key);
    if (
      route.supportedMicroSkillKeys.length === 0 &&
      route.compatibilityScope.kind !== "generic_composer_fallback"
    ) {
      errors.push(`route_without_supported_skills:${key}`);
    }
    if (
      route.routeOwnership.kind === "skill_clusters" &&
      (route.routeOwnership.skillClusterKeys.length === 0 ||
        [...route.routeOwnership.skillClusterKeys].some(
          (cluster, index, clusters) =>
            !cluster || (index > 0 && clusters[index - 1] >= cluster),
        ))
    ) {
      errors.push(`invalid_route_owned_clusters:${key}`);
    }
    if (
      [...route.supportedMicroSkillKeys].some(
        (skill, index, skills) => !skill || (index > 0 && skills[index - 1] >= skill),
      )
    ) {
      errors.push(`route_skills_not_strictly_sorted:${key}`);
    }
    if (
      !["registered", "legacy_render_only"].includes(
        route.implementationState,
      )
    ) {
      errors.push(`unknown_route_implementation_state:${key}`);
    }
    if (route.payloadVersions.length === 0) {
      errors.push(`route_without_payload_versions:${key}`);
    }
    if (route.recipes.length === 0) {
      errors.push(`route_without_recipes:${key}`);
    }
    if (!route.runtimeAdapterKey || !route.rendererKey) {
      errors.push(`route_without_runtime_binding:${key}`);
    }
    if (new Set(route.requiredActivities).size !== route.requiredActivities.length) {
      errors.push(`duplicate_route_activity:${key}`);
    }
    if (
      route.wordCounts.lesson[0] > route.wordCounts.lesson[1] ||
      route.wordCounts.authentic[0] > route.wordCounts.authentic[1] ||
      route.wordCounts.transfer[0] > route.wordCounts.transfer[1]
    ) {
      errors.push(`invalid_route_word_counts:${key}`);
    }
  }
  return errors.sort();
}

export function getCurriculumRouteDefinition(
  routeId: string,
  routeVersion: string,
): CurriculumRouteDefinition | null {
  return (
    ADLE_CURRICULUM_ROUTE_REGISTRY.find(
      (route) =>
        route.routeId === routeId && route.routeVersion === routeVersion,
    ) ?? null
  );
}

/**
 * Resolves instructional route ownership from canonical taxonomy facts.
 * This deliberately does not assert release, activation, or recipe readiness.
 */
/** Ownership controls new work; supported keys also include saved-lesson compatibility. */
export function getCurriculumRouteOwnedMicroSkills(route: CurriculumRouteDefinition): readonly string[] {
  return route.routeOwnership.kind === "declared_micro_skills"
    ? route.routeOwnership.microSkillKeys ?? route.supportedMicroSkillKeys
    : route.supportedMicroSkillKeys;
}

export function getCurriculumRouteOwnerForTaxonomy(input: {
  microSkillKey: string;
  skillClusterKey: string | null;
}): CurriculumRouteDefinition | null {
  const matches = ADLE_CURRICULUM_ROUTE_REGISTRY.filter((route) => {
    if (
      route.implementationState !== "registered" ||
      route.routeOwnership.kind === "recipe_contract_only" ||
      route.routeOwnership.kind === "generic_composer_fallback"
    ) {
      return false;
    }
    if (route.routeOwnership.kind === "skill_clusters") {
      return Boolean(
        input.skillClusterKey &&
          route.routeOwnership.skillClusterKeys.includes(input.skillClusterKey),
      );
    }
    return getCurriculumRouteOwnedMicroSkills(route).includes(input.microSkillKey);
  });
  if (matches.length > 1) {
    throw new Error(
      `ambiguous curriculum route owner for ${input.microSkillKey}`,
    );
  }
  return matches[0] ?? null;
}

/**
 * Returns the single registered route whose current recipe/compiler may
 * create new assignments for a micro-skill. This is deliberately narrower
 * than route ownership for cluster-owned routes.
 */
export function getNewAssignmentCurriculumRouteForMicroSkill(
  microSkillKey: string,
): CurriculumRouteDefinition | null {
  const matches = ADLE_CURRICULUM_ROUTE_REGISTRY.filter(
    (route) =>
      route.implementationState === "registered" &&
      route.newAssignmentCapable &&
      route.compatibilityScope.kind !== "generic_composer_fallback" &&
      getCurriculumRouteOwnedMicroSkills(route).includes(microSkillKey) &&
      route.supportedMicroSkillKeys.includes(microSkillKey),
  );
  if (matches.length > 1) {
    throw new Error(
      `ambiguous new-assignment curriculum route for ${microSkillKey}`,
    );
  }
  return matches[0] ?? null;
}
