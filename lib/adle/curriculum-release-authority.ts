import { fingerprintSnapshotValue } from "./composable-lesson/canonical-fingerprint";
import { getCurriculumRouteDefinition } from "./curriculum-readiness/route-registry";
import { BASE_WORD_ROUTE_COMPATIBILITY_PROJECTION } from "./lesson-route-registry";

export const ADLE_CURRICULUM_RELEASE_MANIFEST_SCHEMA_VERSION = 2 as const;
export const ADLE_DEPENDENCY_AUTHORITY_SCHEMA_VERSION = 1 as const;
export const ADLE_FAMILY_MEMBERSHIP_AUTHORITY_SCHEMA_VERSIONS = [1, 2] as const;
export const ADLE_TEACHING_DICTIONARY_CLOSURE_AUTHORITY_SCHEMA_VERSIONS = [1, 2] as const;

export const ADLE_CURRICULUM_DEPENDENCY_TYPES = [
  "family_membership",
  "compound_structure",
  "adjective_degree_families",
  "irregular_past_word_members",
  "plural_s_word_members", "plural_es_word_members", "plural_ies_word_members", "plural_ves_word_members", "irregular_plural_word_members",
  "ed_sound_word_members",
  "ing_word_members",
  "teaching_content",
  "teaching_dictionary_closure",
  "homophone_lesson_content",
  "weak_vowel_lesson_content",
] as const;

export type AdleCurriculumDependencyType =
  (typeof ADLE_CURRICULUM_DEPENDENCY_TYPES)[number];

export type AdleCurriculumDependencyReference = {
  authorityKey: string;
  authorityType: AdleCurriculumDependencyType;
  authoritySchemaVersion: 1 | 2;
  semanticFingerprint: string;
};

export type AdleCurriculumReleaseManifestV2 = {
  schemaVersion: 2;
  releaseKey: string;
  route: {
    routeId: string;
    routeVersion: string;
    activationRouteKey: string;
    payloadVersion: number;
  };
  approvalRefs: string[];
  microSkills: Array<{
    microSkillKey: string;
    dependencies: AdleCurriculumDependencyReference[];
  }>;
};

export type AdleTeachingDictionaryClosureManifestV1 = {
  schemaVersion: 1;
  authorityKey: string;
  approvalRefs: string[];
  capabilities: [
    "canonical_word_identity_display",
    "canonical_dictation",
  ];
  words: Array<{
    wordKey: string;
    normalisedWord: string;
    displayWord: string;
    dialectCode: string;
    dictationSentence: string;
    dictationTargetTokenIndex: number;
    audioText: string;
  }>;
};

export type AdleTeachingDictionaryClosureManifestV2 = {
  schemaVersion: 2;
  authorityKey: string;
  approvalRefs: string[];
  capabilities: [
    "canonical_word_identity_display",
    "canonical_dictation_target_span",
  ];
  words: Array<{
    wordKey: string;
    normalisedWord: string;
    displayWord: string;
    dialectCode: string;
    dictation: null | {
      sentence: string;
      targetStart: number;
      targetEndExclusive: number;
      exactGovernedAnswer: string;
      audioText: string;
    };
  }>;
};

export type AdleCurriculumReleaseValidation = {
  valid: boolean;
  errors: string[];
};

const SHA256 = /^[a-f0-9]{64}$/;
const DEPENDENCY_ORDER = new Map(
  ADLE_CURRICULUM_DEPENDENCY_TYPES.map((value, index) => [value, index]),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key)) && Object.keys(value).length === keys.length;
}

function uniqueSorted(values: readonly string[]): boolean {
  return values.every(
    (value, index) => nonEmpty(value) && (index === 0 || values[index - 1] < value),
  );
}

export function validateAdleCurriculumReleaseManifestV2(
  input: unknown,
): AdleCurriculumReleaseValidation {
  const errors: string[] = [];
  if (!isRecord(input)) return { valid: false, errors: ["manifest_not_object"] };
  if (!hasOnlyKeys(input, ["schemaVersion", "releaseKey", "route", "approvalRefs", "microSkills"])) {
    errors.push("invalid_manifest_shape");
  }
  if (input.schemaVersion !== ADLE_CURRICULUM_RELEASE_MANIFEST_SCHEMA_VERSION) {
    errors.push("unsupported_schema_version");
  }
  if (!nonEmpty(input.releaseKey)) errors.push("missing_release_key");
  if (!isRecord(input.route)) {
    errors.push("missing_route");
  } else {
    if (!hasOnlyKeys(input.route, ["routeId", "routeVersion", "activationRouteKey", "payloadVersion"])) {
      errors.push("invalid_route_shape");
    }
    if (!nonEmpty(input.route.routeId)) errors.push("missing_route_id");
    if (!nonEmpty(input.route.routeVersion)) errors.push("missing_route_version");
    if (!nonEmpty(input.route.activationRouteKey)) errors.push("missing_activation_route_key");
    if (!Number.isInteger(input.route.payloadVersion) || Number(input.route.payloadVersion) <= 0) {
      errors.push("invalid_payload_version");
    }
    const route = nonEmpty(input.route.routeId) && nonEmpty(input.route.routeVersion)
      ? getCurriculumRouteDefinition(input.route.routeId, input.route.routeVersion)
      : null;
    if (!route || route.activationAuthority !== "database_route_activation") {
      errors.push("route_not_release_authority_capable");
    } else if (!route.payloadVersions.includes(Number(input.route.payloadVersion))) {
      errors.push("route_activation_compatibility_mismatch");
    } else {
      const compatible = route.routeId === BASE_WORD_ROUTE_COMPATIBILITY_PROJECTION.canonicalRouteId
        ? route.routeVersion === BASE_WORD_ROUTE_COMPATIBILITY_PROJECTION.canonicalRouteVersion &&
          input.route.activationRouteKey === BASE_WORD_ROUTE_COMPATIBILITY_PROJECTION.lessonRouteKey &&
          Number(input.route.payloadVersion) === 1
        : route.routeId === "comparative_superlative_word_lab"
          ? route.routeVersion === "v1" && input.route.activationRouteKey === "comparative_superlative_word_lab:v1" && Number(input.route.payloadVersion) === 1
          : (route.routeId === "plural_s_word_lab" || route.routeId === "plural_es_word_lab" || route.routeId === "plural_ies_word_lab" || route.routeId === "plural_ves_word_lab" || route.routeId === "irregular_plural_word_lab")
            ? route.routeVersion === "v1" && input.route.activationRouteKey === `${route.routeId}:v1` && Number(input.route.payloadVersion) === 1
          : route.routeId === "irregular_past_word_lab"
            ? route.routeVersion === "v1" && input.route.activationRouteKey === "irregular_past_word_lab:v1" && Number(input.route.payloadVersion) === 1
          : route.routeId === "ed_ending_sounds_word_lab"
            ? route.routeVersion === "v1" && input.route.activationRouteKey === "ed_ending_sounds_word_lab:v1" && Number(input.route.payloadVersion) === 1
          : route.routeId === "ing_endings_word_lab"
            ? route.routeVersion === "v1" && input.route.activationRouteKey === "ing_endings_word_lab:v1" && Number(input.route.payloadVersion) === 1
          : route.routeId === "homophone_word_lab"
            ? route.routeVersion === "v2" && input.route.activationRouteKey === "homophone_word_lab:v2" && Number(input.route.payloadVersion) === 2
          : route.routeId === "greek_root_word_lab"
            ? route.routeVersion === "v1" && input.route.activationRouteKey === "greek_root_word_lab:v1" && Number(input.route.payloadVersion) === 1
          : route.routeId === "latin_root_word_lab"
            ? route.routeVersion === "v1" && input.route.activationRouteKey === "latin_root_word_lab:v1" && Number(input.route.payloadVersion) === 1
          : route.routeId === "weak_vowel_word_lab"
            ? route.routeVersion === "v1" && input.route.activationRouteKey === "weak_vowel_word_lab:v1" && Number(input.route.payloadVersion) === 1
          : route.routeId === "compound_word_lab" &&
          route.routeVersion === "v2" &&
          input.route.activationRouteKey === "compound_word_lab:v2" &&
          Number(input.route.payloadVersion) === 2;
      if (!compatible) errors.push("route_activation_compatibility_mismatch");
    }
  }
  if (!Array.isArray(input.approvalRefs) || !uniqueSorted(input.approvalRefs as string[])) {
    errors.push("approval_refs_not_unique_sorted");
  }
  if (!Array.isArray(input.microSkills) || input.microSkills.length === 0) {
    errors.push("missing_micro_skills");
  } else {
    const skillKeys: string[] = [];
    for (const entry of input.microSkills) {
      if (!isRecord(entry) || !nonEmpty(entry.microSkillKey)) {
        errors.push("invalid_micro_skill");
        continue;
      }
      if (!hasOnlyKeys(entry, ["microSkillKey", "dependencies"])) {
        errors.push(`invalid_micro_skill_shape:${entry.microSkillKey}`);
      }
      skillKeys.push(entry.microSkillKey);
      const route = isRecord(input.route) && nonEmpty(input.route.routeId) && nonEmpty(input.route.routeVersion)
        ? getCurriculumRouteDefinition(input.route.routeId, input.route.routeVersion)
        : null;
      // A release may only be published once the route's current recipe and
      // compiler support the skill. Route ownership alone is insufficient.
      if (!route?.supportedMicroSkillKeys.includes(entry.microSkillKey)) {
        errors.push(`micro_skill_not_supported:${entry.microSkillKey}`);
      }
      if (!Array.isArray(entry.dependencies)) {
        errors.push(`missing_dependencies:${entry.microSkillKey}`);
        continue;
      }
      const seen = new Set<string>();
      let priorOrder = -1;
      for (const dependency of entry.dependencies) {
        if (!isRecord(dependency)) {
          errors.push(`invalid_dependency:${entry.microSkillKey}`);
          continue;
        }
        if (!hasOnlyKeys(dependency, ["authorityKey", "authorityType", "authoritySchemaVersion", "semanticFingerprint"])) {
          errors.push(`invalid_dependency_shape:${entry.microSkillKey}`);
        }
        const type = dependency.authorityType;
        if (!(ADLE_CURRICULUM_DEPENDENCY_TYPES as readonly unknown[]).includes(type)) {
          errors.push(`invalid_dependency_type:${entry.microSkillKey}`);
          continue;
        }
        const dependencyType = type as AdleCurriculumDependencyType;
        const order = DEPENDENCY_ORDER.get(dependencyType) ?? -1;
        if (seen.has(dependencyType)) errors.push(`duplicate_dependency:${entry.microSkillKey}:${dependencyType}`);
        if (order <= priorOrder) errors.push(`dependencies_not_canonical:${entry.microSkillKey}`);
        seen.add(dependencyType);
        priorOrder = order;
        if (!nonEmpty(dependency.authorityKey)) errors.push(`missing_authority_key:${entry.microSkillKey}:${dependencyType}`);
        const supportedAuthoritySchema = dependencyType === "family_membership"
          ? (ADLE_FAMILY_MEMBERSHIP_AUTHORITY_SCHEMA_VERSIONS as readonly unknown[]).includes(dependency.authoritySchemaVersion)
          : dependencyType === "teaching_dictionary_closure"
            ? (ADLE_TEACHING_DICTIONARY_CLOSURE_AUTHORITY_SCHEMA_VERSIONS as readonly unknown[]).includes(dependency.authoritySchemaVersion)
            : dependency.authoritySchemaVersion === ADLE_DEPENDENCY_AUTHORITY_SCHEMA_VERSION;
        if (!supportedAuthoritySchema) {
          errors.push(`unsupported_authority_schema:${entry.microSkillKey}:${dependencyType}`);
        }
        if (typeof dependency.semanticFingerprint !== "string" || !SHA256.test(dependency.semanticFingerprint)) {
          errors.push(`invalid_semantic_fingerprint:${entry.microSkillKey}:${dependencyType}`);
        }
      }
      const requiredTypes: readonly AdleCurriculumDependencyType[] =
        isRecord(input.route) && input.route.routeId === "comparative_superlative_word_lab"
          ? ["adjective_degree_families", "teaching_content", "teaching_dictionary_closure"]
        : isRecord(input.route) && input.route.routeId === "ing_endings_word_lab"
          ? ["ing_word_members", "teaching_content", "teaching_dictionary_closure"]
        : isRecord(input.route) && (input.route.routeId === "plural_s_word_lab" || input.route.routeId === "plural_es_word_lab" || input.route.routeId === "plural_ies_word_lab" || input.route.routeId === "plural_ves_word_lab" || input.route.routeId === "irregular_plural_word_lab")
          ? [input.route.routeId === "irregular_plural_word_lab" ? "irregular_plural_word_members" : input.route.routeId === "plural_ves_word_lab" ? "plural_ves_word_members" : input.route.routeId === "plural_ies_word_lab" ? "plural_ies_word_members" : input.route.routeId === "plural_es_word_lab" ? "plural_es_word_members" : "plural_s_word_members", "teaching_content", "teaching_dictionary_closure"]
        : isRecord(input.route) && input.route.routeId === "irregular_past_word_lab"
          ? ["irregular_past_word_members", "teaching_content", "teaching_dictionary_closure"]
        : isRecord(input.route) && input.route.routeId === "ed_ending_sounds_word_lab"
          ? ["ed_sound_word_members", "teaching_content", "teaching_dictionary_closure"]
        : isRecord(input.route) && input.route.routeId === "homophone_word_lab"
          ? ["homophone_lesson_content"]
        : isRecord(input.route) && input.route.routeId === "weak_vowel_word_lab"
          ? ["weak_vowel_lesson_content"]
          : isRecord(input.route) && input.route.routeId === "compound_word_lab"
          ? ["compound_structure", "teaching_content", "teaching_dictionary_closure"]
          : ["family_membership", "teaching_content", "teaching_dictionary_closure"];
      for (const required of requiredTypes) {
        if (!seen.has(required)) errors.push(`missing_dependency:${entry.microSkillKey}:${required}`);
      }
      for (const unexpected of [...seen].filter((type) => !requiredTypes.includes(type as AdleCurriculumDependencyType))) {
        errors.push(`unexpected_dependency:${entry.microSkillKey}:${unexpected}`);
      }
    }
    if (!uniqueSorted(skillKeys)) errors.push("micro_skills_not_unique_sorted");
  }
  return { valid: errors.length === 0, errors };
}

export function dependencyProjectionForRelease(
  manifest: AdleCurriculumReleaseManifestV2,
): unknown {
  return manifest.microSkills.map(({ microSkillKey, dependencies }) => ({
    microSkillKey,
    dependencies,
  }));
}

export function fingerprintAdleCurriculumReleaseManifest(
  manifest: AdleCurriculumReleaseManifestV2,
): { releaseManifestSha256: string; dependencyFingerprint: string } {
  const validation = validateAdleCurriculumReleaseManifestV2(manifest);
  if (!validation.valid) {
    throw new Error(`invalid_adle_curriculum_release_manifest:${validation.errors.join(",")}`);
  }
  return {
    releaseManifestSha256: fingerprintSnapshotValue(manifest),
    dependencyFingerprint: fingerprintSnapshotValue(dependencyProjectionForRelease(manifest)),
  };
}

export function teachingDictionaryClosureSemanticProjection(
  manifest: AdleTeachingDictionaryClosureManifestV1,
): unknown {
  return {
    schemaVersion: manifest.schemaVersion,
    capabilities: manifest.capabilities,
    words: manifest.words,
  };
}

export function validateAdleTeachingDictionaryClosureManifestV1(
  input: unknown,
): AdleCurriculumReleaseValidation {
  const errors: string[] = [];
  if (!isRecord(input)) return { valid: false, errors: ["closure_not_object"] };
  if (!hasOnlyKeys(input, ["schemaVersion", "authorityKey", "approvalRefs", "capabilities", "words"])) {
    errors.push("invalid_closure_shape");
  }
  if (input.schemaVersion !== 1) errors.push("unsupported_schema_version");
  if (!nonEmpty(input.authorityKey)) errors.push("missing_authority_key");
  if (!Array.isArray(input.approvalRefs) || !uniqueSorted(input.approvalRefs as string[])) {
    errors.push("approval_refs_not_unique_sorted");
  }
  if (
    !Array.isArray(input.capabilities) ||
    input.capabilities.length !== 2 ||
    input.capabilities[0] !== "canonical_word_identity_display" ||
    input.capabilities[1] !== "canonical_dictation"
  ) {
    errors.push("unsupported_closure_capabilities");
  }
  if (!Array.isArray(input.words) || input.words.length === 0) {
    errors.push("missing_words");
  } else {
    const keys: string[] = [];
    for (const value of input.words) {
      if (!isRecord(value) || !nonEmpty(value.wordKey)) {
        errors.push("invalid_word");
        continue;
      }
      if (!hasOnlyKeys(value, [
        "wordKey", "normalisedWord", "displayWord", "dialectCode",
        "dictationSentence", "dictationTargetTokenIndex", "audioText",
      ])) errors.push(`invalid_word_shape:${value.wordKey}`);
      keys.push(value.wordKey);
      for (const field of ["normalisedWord", "displayWord", "dialectCode", "dictationSentence", "audioText"] as const) {
        if (!nonEmpty(value[field])) errors.push(`invalid_${field}:${value.wordKey}`);
      }
      if (typeof value.normalisedWord === "string" && value.normalisedWord !== value.normalisedWord.toLowerCase()) {
        errors.push(`normalised_word_not_lowercase:${value.wordKey}`);
      }
      if (!Number.isInteger(value.dictationTargetTokenIndex) || Number(value.dictationTargetTokenIndex) < 0) {
        errors.push(`invalid_dictation_target_token_index:${value.wordKey}`);
      }
    }
    if (!uniqueSorted(keys)) errors.push("words_not_unique_sorted");
  }
  return { valid: errors.length === 0, errors };
}

export function teachingDictionaryClosureV2SemanticProjection(
  manifest: AdleTeachingDictionaryClosureManifestV2,
): unknown {
  return { schemaVersion: manifest.schemaVersion, capabilities: manifest.capabilities, words: manifest.words };
}

export function validateAdleTeachingDictionaryClosureManifestV2(
  input: unknown,
): AdleCurriculumReleaseValidation {
  const errors: string[] = [];
  if (!isRecord(input)) return { valid: false, errors: ["closure_not_object"] };
  if (!hasOnlyKeys(input, ["schemaVersion", "authorityKey", "approvalRefs", "capabilities", "words"])) errors.push("invalid_closure_shape");
  if (input.schemaVersion !== 2) errors.push("unsupported_schema_version");
  if (!nonEmpty(input.authorityKey)) errors.push("missing_authority_key");
  if (!Array.isArray(input.approvalRefs) || !uniqueSorted(input.approvalRefs as string[])) errors.push("approval_refs_not_unique_sorted");
  if (!Array.isArray(input.capabilities) || input.capabilities.length !== 2 || input.capabilities[0] !== "canonical_word_identity_display" || input.capabilities[1] !== "canonical_dictation_target_span") errors.push("unsupported_closure_capabilities");
  if (!Array.isArray(input.words) || input.words.length === 0) {
    errors.push("missing_words");
  } else {
    const keys: string[] = [];
    for (const value of input.words) {
      if (!isRecord(value) || !nonEmpty(value.wordKey)) { errors.push("invalid_word"); continue; }
      if (!hasOnlyKeys(value, ["wordKey", "normalisedWord", "displayWord", "dialectCode", "dictation"])) errors.push(`invalid_word_shape:${value.wordKey}`);
      keys.push(value.wordKey);
      if (![value.normalisedWord, value.displayWord, value.dialectCode].every(nonEmpty)) errors.push(`missing_word_value:${value.wordKey}`);
      if (typeof value.normalisedWord === "string" && value.normalisedWord !== value.normalisedWord.toLowerCase()) errors.push(`normalised_word_not_lowercase:${value.wordKey}`);
      if (value.dictation !== null) {
        if (!isRecord(value.dictation) || !hasOnlyKeys(value.dictation, ["sentence", "targetStart", "targetEndExclusive", "exactGovernedAnswer", "audioText"])) {
          errors.push(`invalid_dictation_shape:${value.wordKey}`);
        } else if (![value.dictation.sentence, value.dictation.exactGovernedAnswer, value.dictation.audioText].every(nonEmpty) ||
          !Number.isInteger(value.dictation.targetStart) || !Number.isInteger(value.dictation.targetEndExclusive) ||
          Number(value.dictation.targetStart) < 0 || Number(value.dictation.targetEndExclusive) <= Number(value.dictation.targetStart)) {
          errors.push(`invalid_dictation_span:${value.wordKey}`);
        }
      }
    }
    if (!uniqueSorted(keys)) errors.push("words_not_unique_sorted");
  }
  return { valid: errors.length === 0, errors };
}
