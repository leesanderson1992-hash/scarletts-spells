import type {NativePluralLessonV1} from '../plurals/native-lesson';
import {isPluralSnapshotV3,validatePluralSnapshotV3} from '../plurals/snapshot';
import type {IrregularPastLessonV1} from "../irregular-past/contracts";
import {isIrregularPastSnapshotV3,validateIrregularPastSnapshotV3} from "../irregular-past/snapshot";
import { isGreekRootSnapshotV3, validateGreekRootRuntimeSnapshotV3 } from "../morphology/greek-root-runtime-snapshot";
import type { CompiledGreekRootSnapshotV3 } from "../morphology/greek-root-snapshot";
import { isLatinRootSnapshotV3, validateLatinRootSnapshotV3 } from "../morphology/latin-root-snapshot";
import type { LatinRootCanonicalLessonV1 } from "../morphology/latin-root-canonical";
import type {
  LessonRendererKey,
  LessonRouteId,
  LessonRouteResolutionBlockerCode,
  LessonRouteResolutionSource,
  LessonRuntimeAdapterKey,
  PersistedLessonRouteMetadataV1,
  VersionedLessonPayloadReference,
  VersionedLessonRouteReference,
} from "./contracts";
import {
  parsePersistedLessonRouteMetadata,
  validatePersistedRouteMetadataCompatibility,
} from "./persisted-route-metadata";
import {
  getCurriculumRouteDefinition,
  type CurriculumRouteDefinition,
} from "../curriculum-readiness/route-registry";
import {
  type MorphologyLessonPayloadV1,
} from "../morphology/payload";
import {
  dynamicPrefixRuntime,
  resolveDynamicPrefixLessonAuthorityV2,
  resolveDynamicPrefixRuntime,
} from "../morphology/dynamic-prefix-runtime";
import { resolveBaseWordFamilyLessonAuthorityV2 } from "../morphology/resolved-base-word-family-lesson-v2";
import { validateDynamicPrefixWordLabPayload } from "../morphology/dynamic-prefix-word-lab";
import {
  resolveDynamicAffixLessonAuthorityV3,
  resolveDynamicAffixRuntime,
} from "../morphology/dynamic-affix-runtime";
import {
  dynamicAffixExpectedItemCount,
  validateDynamicAffixWordLabPayload,
} from "../morphology/affix-word-lab";
import {
  resolveBaseWordFamilyPilotRuntime,
} from "../morphology/base-word-family-pilot-contract";
import {
  validateBaseWordFamilyLessonSnapshot,
  type BaseWordFamilyLessonSnapshotV1,
} from "../morphology/base-word-family-payload";
import {
  COMPOUND_WORD_LESSON_ITEM_COUNT,
  validateCompoundWordLessonPayloadV2,
  type CompoundWordLessonPayloadV2,
} from "../morphology/compound-word-lesson-v2";
import { resolveCompoundWordFirstImpressionConfig, type ResolvedCompoundWordFirstImpressionV2 } from "../morphology/resolved-compound-word-lesson-v2";
import { isCompoundWordSpecialistSnapshotV3, isDynamicAffixSpecialistSnapshotV3, isDynamicPrefixSpecialistSnapshotV3, isBaseWordSpecialistSnapshotV3, validateCompiledSpecialistSnapshotV3 } from "./specialist-snapshot-v3-validator";
import { isComparativeSnapshotV3, validateComparativeSnapshotV3 } from "../inflection/snapshot";
import type { ComparativeLessonV1 } from "../inflection/contracts";
import { isIngSnapshotV3, validateIngSnapshotV3 } from "../ing/snapshot";
import { isEdSoundsSnapshotV3,validateEdSoundsSnapshotV3 } from "../ed-sounds/snapshot";
import type { EdLessonV1 } from "../ed-sounds/lesson";
import type { IngLessonV1 } from "../ing/contracts";
import { isHomophoneSnapshotV3, validateHomophoneSnapshotV3 } from "../homophone/snapshot";
import type { HomophoneLessonSnapshotV1 } from "../homophone/lesson";
import { validateFrozenConvergenceAssignment, type FrozenConvergenceAssignment } from "../homophone/convergence-assignment";
import { isWeakVowelSnapshotV3, validateWeakVowelSnapshotV3 } from "../weak-vowel/snapshot";
import type { WeakVowelLessonV1 } from "../weak-vowel/lesson";

export interface LessonRouteResolutionItem {
  id: string;
  sourceEntityId?: string;
  position?: number;
  sectionKey: string;
  templateKey: string;
  canonicalWordId: string | null;
  targetWord: string | null;
  promptData: Record<string, unknown>;
  itemMetadata?: Record<string, unknown>;
}

export interface LessonRouteRuntimeContext {
  dynamicPrefixEnabled: boolean;
  dynamicAffixEnabled: boolean;
  baseWordFamilyEnabled: boolean;
}

export const ADLE_IMPLEMENTED_RUNTIME_ADAPTER_KEYS = [
  "generic_composer_v1",
  // Explicitly registered as a gated adapter so persisted route metadata
  // cannot fall through to the generic composer before publication.
  "weak_vowel_v1",
  "latin_root_v1",
  "greek_root_v1",
  "dynamic_prefix_v2",
  "dynamic_affix_v3",
  "compound_word_v2",
  "base_word_family_v1",
  "comparative_superlative_v1",
  "irregular_past_v1",
  "plural_s_v1", "plural_es_v1", "plural_ies_v1", "plural_ves_v1", "irregular_plural_v1",
  "ed_ending_sounds_v1",
  "ing_endings_v1",
  "homophone_v2",
  "homophone_contextual_v1",
] as const satisfies readonly LessonRuntimeAdapterKey[];

export type ResolvedLessonRuntime =
  | { adapterKey: "greek_root_v1"; rendererKey: "greek_root_guided"; payload: CompiledGreekRootSnapshotV3 }
  | { adapterKey: "latin_root_v1"; rendererKey: "latin_root_guided"; payload: LatinRootCanonicalLessonV1 }
  | { adapterKey: "weak_vowel_v1"; rendererKey: "weak_vowel_guided"; payload: WeakVowelLessonV1 }
  | { adapterKey: "comparative_superlative_v1"; rendererKey: "comparative_superlative_guided"; payload: ComparativeLessonV1 }
  | { adapterKey: "irregular_past_v1"; rendererKey: "irregular_past_guided"; payload: IrregularPastLessonV1 }
  | { adapterKey: "plural_s_v1" | "plural_es_v1" | "plural_ies_v1" | "plural_ves_v1" | "irregular_plural_v1"; rendererKey: "plural_s_guided" | "plural_es_guided" | "plural_ies_guided" | "plural_ves_guided" | "irregular_plural_guided"; payload: NativePluralLessonV1 }
  | { adapterKey: "ed_ending_sounds_v1"; rendererKey: "ed_ending_sounds_guided"; payload: EdLessonV1 }
  | { adapterKey: "ing_endings_v1"; rendererKey: "ing_endings_guided"; payload: IngLessonV1 }
  | { adapterKey: "homophone_v2"; rendererKey: "homophone_guided"; payload: HomophoneLessonSnapshotV1 }
  | { adapterKey: "homophone_contextual_v1"; rendererKey: "homophone_contextual_guided"; payload: FrozenConvergenceAssignment }
  | {
      adapterKey: "generic_composer_v1";
      rendererKey: "generic_session";
      payload: null;
    }
  | {
      adapterKey: "dynamic_prefix_v2";
      rendererKey: "morphology_guided";
      payload: MorphologyLessonPayloadV1;
      sourcePayload?: import("../morphology/dynamic-prefix-word-lab").DynamicPrefixLessonPayloadV2;
      resolvedLesson?: import("../morphology/dynamic-prefix-runtime").ResolvedDynamicPrefixLessonV2;
    }
  | {
      adapterKey: "dynamic_affix_v3";
      rendererKey: "morphology_guided";
      payload: MorphologyLessonPayloadV1;
      sourcePayload: import("../morphology/affix-word-lab").DynamicAffixLessonPayloadV3;
      resolvedLesson: import("../morphology/dynamic-affix-runtime").ResolvedDynamicAffixLessonV3;
    }
  | {
      adapterKey: "compound_word_v2";
      rendererKey: "compound_word_guided";
      payload: CompoundWordLessonPayloadV2;
      resolvedLesson: ResolvedCompoundWordFirstImpressionV2;
    }
  | {
      adapterKey: "base_word_family_v1";
      rendererKey: "base_word_family_guided";
      payload: BaseWordFamilyLessonSnapshotV1;
      resolvedLesson: import("../morphology/resolved-base-word-family-lesson-v2").ResolvedBaseWordFamilyLessonV2;
    };

export type LessonRouteResolutionResult =
  | {
      status: "resolved_explicit";
      source: "persisted_metadata";
      route: VersionedLessonRouteReference;
      recipe: PersistedLessonRouteMetadataV1["recipe"];
      payloadRef: VersionedLessonPayloadReference;
      runtime: ResolvedLessonRuntime;
    }
  | {
      status: "resolved_legacy";
      source: "legacy_detection";
      route: VersionedLessonRouteReference;
      recipe: PersistedLessonRouteMetadataV1["recipe"];
      payloadRef: VersionedLessonPayloadReference;
      runtime: ResolvedLessonRuntime;
    }
  | {
      status: "blocked";
      source: LessonRouteResolutionSource;
      blockers: readonly { code: LessonRouteResolutionBlockerCode }[];
    };

type AdapterResult =
  | { ok: true; runtime: ResolvedLessonRuntime }
  | { ok: false; blocker: LessonRouteResolutionBlockerCode };

function blocked(
  source: LessonRouteResolutionSource,
  ...codes: LessonRouteResolutionBlockerCode[]
): LessonRouteResolutionResult {
  return {
    status: "blocked",
    source,
    blockers: [...new Set(codes)].map((code) => ({ code })),
  };
}

function roots(
  items: readonly LessonRouteResolutionItem[],
  field: string,
  value: string,
): LessonRouteResolutionItem[] {
  return items.filter((item) => item.promptData[field] === value);
}

function routeDefinition(
  routeId: LessonRouteId,
  routeVersion: string,
): CurriculumRouteDefinition | null {
  return getCurriculumRouteDefinition(routeId, routeVersion);
}

function refs(route: CurriculumRouteDefinition) {
  const recipe = route.recipes[0];
  return {
    route: {
      routeId: route.routeId as LessonRouteId,
      routeVersion: route.routeVersion,
    },
    recipe,
    payloadRef: {
      kind: route.payloadKind,
      version: route.payloadVersions[0],
    },
  };
}

function validateCompoundWordV2Bindings(
  items: readonly LessonRouteResolutionItem[],
  payload: CompoundWordLessonPayloadV2,
): boolean {
  const expected = [
    { id: "intro-root", section: "lesson_intro", template: "MICRO_READ_ONLY_INTRO", canonicalWordId: null, targetWord: null },
    { id: "intro-words", section: "lesson_intro", template: "LESSON_WORDS_INTRO", canonicalWordId: null, targetWord: null },
    ...payload.words.lesson.flatMap((word) => {
      const canonicalWordId = word.structure.wholeCanonicalWordId;
      const targetWord = word.structure.wholeWord;
      return [
        { id: `jigsaw-${canonicalWordId}`, section: "guided_practice", template: "MOR_COMPOUND_JIGSAW", canonicalWordId, targetWord },
        { id: `meaning-${canonicalWordId}`, section: "guided_practice", template: "MOR_COMPOUND_MEANING_CONNECTION", canonicalWordId, targetWord },
      ];
    }),
    ...payload.words.lesson.map((word) => ({
      id: `controlled-${word.structure.wholeCanonicalWordId}`,
      section: "lesson_production",
      template: "CONTROLLED_SPELLING",
      canonicalWordId: word.structure.wholeCanonicalWordId,
      targetWord: word.structure.wholeWord,
    })),
    ...payload.words.lesson.map((word) => ({
      id: `dictation-${word.structure.wholeCanonicalWordId}`,
      section: "lesson_dictation",
      template: "DICTATION_NO_IMAGE",
      canonicalWordId: word.structure.wholeCanonicalWordId,
      targetWord: word.structure.wholeWord,
    })),
  ];
  if (items.length !== COMPOUND_WORD_LESSON_ITEM_COUNT || expected.length !== items.length) return false;
  const expectedById = new Map(expected.map((entry) => [entry.id, entry]));
  const observed = new Set<string>();
  for (const item of items) {
    const binding = item.promptData.compoundWordActivityId;
    if (typeof binding !== "string" || observed.has(binding)) return false;
    observed.add(binding);
    const spec = expectedById.get(binding);
    if (
      !spec ||
      item.sectionKey !== spec.section ||
      item.templateKey !== spec.template ||
      item.canonicalWordId !== spec.canonicalWordId ||
      item.targetWord !== spec.targetWord
    ) return false;
  }
  return observed.size === expected.length;
}

function runAdapter(
  route: CurriculumRouteDefinition,
  items: readonly LessonRouteResolutionItem[],
  context: LessonRouteRuntimeContext,
): AdapterResult {
  switch (route.runtimeAdapterKey) {
    case "greek_root_v1":
    case "latin_root_v1":
    case "weak_vowel_v1":
      // A new weak-vowel lesson must carry an immutable V3 payload. There is
      // no mutable item fallback for this route.
      return { ok: false, blocker: "persisted_payload_missing" };
    case "comparative_superlative_v1":
    case "irregular_past_v1":
    case "plural_s_v1":
    case "irregular_plural_v1":
    case "plural_ves_v1":
    case "plural_ies_v1":
    case "plural_es_v1":
    case "ed_ending_sounds_v1":
    case "ing_endings_v1":
    case "homophone_v2":
    case "homophone_contextual_v1":
      return { ok: false, blocker: "persisted_payload_missing" };
    case "generic_composer_v1":
      return {
        ok: true,
        runtime: {
          adapterKey: "generic_composer_v1",
          rendererKey: "generic_session",
          payload: null,
        },
      };
    case "dynamic_prefix_v2": {
      const candidates = roots(items, "dynamicPrefixActivityId", "intro-root");
      if (candidates.length === 0) return { ok: false, blocker: "root_item_missing" };
      if (candidates.length > 1) return { ok: false, blocker: "root_item_duplicate" };
      const source = candidates[0].promptData.dynamicPrefixLesson;
      const resolvedLesson = resolveDynamicPrefixLessonAuthorityV2(source);
      if (!validateDynamicPrefixWordLabPayload(source) || !resolvedLesson || !dynamicPrefixRuntime(source)) {
        return { ok: false, blocker: "persisted_payload_malformed" };
      }
      if (!context.dynamicPrefixEnabled) return { ok: false, blocker: "route_unavailable" };
      const payload = resolveDynamicPrefixRuntime(context.dynamicPrefixEnabled, items);
      return payload
        ? {
            ok: true,
            runtime: {
              adapterKey: "dynamic_prefix_v2",
              rendererKey: "morphology_guided",
              payload,
              sourcePayload: resolvedLesson.sourcePayload,
              resolvedLesson,
            },
          }
        : { ok: false, blocker: "assignment_binding_mismatch" };
    }
    case "dynamic_affix_v3": {
      const candidates = roots(items, "dynamicAffixActivityId", "intro-root");
      if (candidates.length === 0) return { ok: false, blocker: "root_item_missing" };
      if (candidates.length > 1) return { ok: false, blocker: "root_item_duplicate" };
      const source = candidates[0].promptData.dynamicAffixLesson;
      const resolvedLesson = validateDynamicAffixWordLabPayload(source)
        ? resolveDynamicAffixLessonAuthorityV3(source)
        : null;
      if (
        !validateDynamicAffixWordLabPayload(source) ||
        !resolvedLesson ||
        items.length !== dynamicAffixExpectedItemCount(source)
      ) {
        return { ok: false, blocker: "persisted_payload_malformed" };
      }
      if (!context.dynamicAffixEnabled) return { ok: false, blocker: "route_unavailable" };
      const payload = resolveDynamicAffixRuntime(context.dynamicAffixEnabled, items);
      return payload
        ? {
            ok: true,
            runtime: {
              adapterKey: "dynamic_affix_v3",
              rendererKey: "morphology_guided",
              payload,
              sourcePayload: resolvedLesson.sourcePayload,
              resolvedLesson,
            },
          }
        : { ok: false, blocker: "assignment_binding_mismatch" };
    }
    case "compound_word_v2": {
      const candidates = roots(items, "compoundWordActivityId", "intro-root");
      if (candidates.length === 0) return { ok: false, blocker: "root_item_missing" };
      if (candidates.length > 1) return { ok: false, blocker: "root_item_duplicate" };
      const source = candidates[0].promptData.compoundWordLesson;
      if (!validateCompoundWordLessonPayloadV2(source)) {
        return { ok: false, blocker: "persisted_payload_malformed" };
      }
      if (!validateCompoundWordV2Bindings(items, source)) {
        return { ok: false, blocker: "assignment_binding_mismatch" };
      }
      const resolvedLesson = resolveCompoundWordFirstImpressionConfig(source);
      if (!resolvedLesson) return { ok: false, blocker: "persisted_payload_malformed" };
      return {
        ok: true,
        runtime: {
          adapterKey: "compound_word_v2",
          rendererKey: "compound_word_guided",
          payload: source,
          resolvedLesson,
        },
      };
    }
    case "base_word_family_v1": {
      const candidates = roots(items, "pilotActivityId", "strategy-intro");
      if (candidates.length === 0) return { ok: false, blocker: "root_item_missing" };
      if (candidates.length > 1) return { ok: false, blocker: "root_item_duplicate" };
      if (!validateBaseWordFamilyLessonSnapshot(candidates[0].promptData.baseWordFamilyLesson)) {
        return { ok: false, blocker: "persisted_payload_malformed" };
      }
      if (!context.baseWordFamilyEnabled) return { ok: false, blocker: "route_unavailable" };
      const payload = resolveBaseWordFamilyPilotRuntime(
        context.baseWordFamilyEnabled,
        items,
      );
      const resolvedLesson = payload ? resolveBaseWordFamilyLessonAuthorityV2(payload) : null;
      return payload && resolvedLesson
        ? {
            ok: true,
            runtime: {
              adapterKey: "base_word_family_v1",
              rendererKey: "base_word_family_guided",
              payload,
              resolvedLesson,
            },
          }
        : { ok: false, blocker: "assignment_binding_mismatch" };
    }
  }
}

function detectedLegacyRouteIds(
  items: readonly LessonRouteResolutionItem[],
): LessonRouteId[] {
  const ids: LessonRouteId[] = [];
  if (roots(items, "pilotActivityId", "strategy-intro").length > 0) {
    ids.push("base_word_lab");
  }
  if (roots(items, "dynamicAffixActivityId", "intro-root").length > 0) {
    ids.push("dynamic_affix_word_lab");
  }
  if (roots(items, "dynamicPrefixActivityId", "intro-root").length > 0) {
    ids.push("dynamic_prefix_word_lab");
  }
  return ids;
}

function detectedBoundRouteIds(
  items: readonly LessonRouteResolutionItem[],
): LessonRouteId[] {
  const ids = detectedLegacyRouteIds(items);
  if (roots(items, "compoundWordActivityId", "intro-root").length > 0) {
    ids.push("compound_word_lab");
  }
  return ids;
}

function reservedItemMetadataPresent(
  items: readonly LessonRouteResolutionItem[],
): boolean {
  return items.some(
    (item) =>
      Object.hasOwn(item.promptData, "lessonRouteMetadata") ||
      (item.itemMetadata !== undefined &&
        Object.hasOwn(item.itemMetadata, "lessonRouteMetadata")),
  );
}

function resolveLegacy(
  items: readonly LessonRouteResolutionItem[],
  context: LessonRouteRuntimeContext,
): LessonRouteResolutionResult {
  const detected = detectedLegacyRouteIds(items);
  if (detected.length > 1) {
    return blocked("legacy_detection", "multiple_legacy_routes");
  }
  const routeId = detected[0] ?? "generic_composer";
  const version =
    routeId === "dynamic_prefix_word_lab"
      ? "v2"
      : routeId === "dynamic_affix_word_lab"
        ? "v3"
        : routeId === "base_word_lab"
          ? "v2"
          : "v1";
  const route = routeDefinition(routeId, version);
  if (!route) return blocked("legacy_detection", "unsupported_legacy_payload");
  const adapter = runAdapter(route, items, context);
  if (!adapter.ok) return blocked("legacy_detection", adapter.blocker);
  return {
    status: "resolved_legacy",
    source: "legacy_detection",
    ...refs(route),
    runtime: adapter.runtime,
  };
}

export function resolvePersistedLessonRoute(input: {
  lessonRouteMetadata: unknown | null;
  items: readonly LessonRouteResolutionItem[];
  runtimeContext: LessonRouteRuntimeContext;
  compiledLessonSnapshot?: unknown | null;
}): LessonRouteResolutionResult {
  const { lessonRouteMetadata, items, runtimeContext } = input;
  if (lessonRouteMetadata === null || lessonRouteMetadata === undefined) {
    if (isGreekRootSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "malformed_metadata");
    return resolveLegacy(items, runtimeContext);
  }
  if (reservedItemMetadataPresent(items)) {
    return blocked("persisted_metadata", "duplicate_metadata_source");
  }
  const parsed = parsePersistedLessonRouteMetadata(lessonRouteMetadata);
  if (!parsed.ok) return blocked("persisted_metadata", parsed.blocker);
  if (isGreekRootSnapshotV3(input.compiledLessonSnapshot) && parsed.metadata.route.routeId !== "greek_root_word_lab") return blocked("persisted_metadata", "explicit_legacy_disagreement");
  const compatibility = validatePersistedRouteMetadataCompatibility(
    parsed.metadata,
  );
  if (!compatibility.ok) {
    return blocked("persisted_metadata", compatibility.blocker);
  }
  const route = routeDefinition(
    parsed.metadata.route.routeId,
    parsed.metadata.route.routeVersion,
  );
  if (!route) return blocked("persisted_metadata", "unknown_route");
  if (route.implementationState !== "registered") {
    return blocked("persisted_metadata", "route_unavailable");
  }
  const detected = detectedBoundRouteIds(items);
  if (
    detected.length > 1 ||
    (detected.length === 1 && detected[0] !== route.routeId)
  ) {
    return blocked("persisted_metadata", "explicit_legacy_disagreement");
  }
  if (
    route.routeId === "generic_composer" &&
    detected.length > 0
  ) {
    return blocked("persisted_metadata", "explicit_legacy_disagreement");
  }
  if (route.routeId === "greek_root_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isGreekRootSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateGreekRootRuntimeSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "greek_root_v1", rendererKey: "greek_root_guided", payload: input.compiledLessonSnapshot } };
  }
  if (route.routeId === "latin_root_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isLatinRootSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateLatinRootSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "latin_root_v1", rendererKey: "latin_root_guided", payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "weak_vowel_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isWeakVowelSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateWeakVowelSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "weak_vowel_v1", rendererKey: "weak_vowel_guided", payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "comparative_superlative_word_lab") {
    // No mutable root fallback and no v1 metadata for this new release-led route.
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isComparativeSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateComparativeSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "comparative_superlative_v1", rendererKey: "comparative_superlative_guided", payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "plural_s_word_lab" || route.routeId === "plural_es_word_lab" || route.routeId === "plural_ies_word_lab" || route.routeId === "plural_ves_word_lab" || route.routeId === "irregular_plural_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isPluralSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validatePluralSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: input.compiledLessonSnapshot.runtime.adapterKey, rendererKey: input.compiledLessonSnapshot.runtime.rendererKey, payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "irregular_past_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isIrregularPastSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateIrregularPastSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "irregular_past_v1", rendererKey: "irregular_past_guided", payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "ed_ending_sounds_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isEdSoundsSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateEdSoundsSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "ed_ending_sounds_v1", rendererKey: "ed_ending_sounds_guided", payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "ing_endings_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isIngSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateIngSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "ing_endings_v1", rendererKey: "ing_endings_guided", payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "homophone_word_lab") {
    if (parsed.metadata.metadataSchemaVersion !== 2 || !isHomophoneSnapshotV3(input.compiledLessonSnapshot)) return blocked("persisted_metadata", "persisted_payload_missing");
    const validation = validateHomophoneSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1", items: items.map(i => ({ sourceEntityId: i.sourceEntityId ?? "", position: i.position ?? 0, sectionKey: i.sectionKey,
        canonicalWordId: i.canonicalWordId, templateKey: i.templateKey, targetWord: i.targetWord, promptData: i.promptData, metadata: i.itemMetadata })) });
    if (!validation.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route, recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "homophone_v2", rendererKey: "homophone_guided", payload: input.compiledLessonSnapshot.payload.resolvedLesson } };
  }
  if (route.routeId === "homophone_contextual_choice") {
    if (parsed.metadata.metadataSchemaVersion !== 2
      || !validateFrozenConvergenceAssignment(input.compiledLessonSnapshot))
      return blocked("persisted_metadata", "persisted_payload_missing");
    const snapshot = input.compiledLessonSnapshot;
    const contextItems = items.filter(item => item.sectionKey === "lesson_context_choice");
    if (contextItems.length !== snapshot.contextCheck.questions.length
      || items.some(item => item.sectionKey !== "lesson_context_choice"
        && !item.sectionKey.startsWith("review_"))
      || contextItems.some((item, index) => item.templateKey !== "HOMOPHONE_CONTEXT_SENTENCE_CHOICE"
        || item.position !== index + 1
        || item.promptData.questionId !== snapshot.contextCheck.questions[index].questionId
        || item.canonicalWordId !== snapshot.contextCheck.questions[index].correctWordId))
      return blocked("persisted_metadata", "assignment_binding_mismatch");
    return { status: "resolved_explicit", source: "persisted_metadata", route: parsed.metadata.route,
      recipe: parsed.metadata.recipe, payloadRef: parsed.metadata.payload,
      runtime: { adapterKey: "homophone_contextual_v1", rendererKey: "homophone_contextual_guided", payload: snapshot } };
  }
  let adapterItems = items;
  let frozenCompoundLesson: ResolvedCompoundWordFirstImpressionV2 | null = null;
  let frozenDynamicAffixLesson: import("../morphology/dynamic-affix-runtime").ResolvedDynamicAffixLessonV3 | null = null;
  let frozenDynamicPrefixLesson: import("../morphology/dynamic-prefix-runtime").ResolvedDynamicPrefixLessonV2 | null = null;
  let frozenBaseWordLesson: import("../morphology/resolved-base-word-family-lesson-v2").ResolvedBaseWordFamilyLessonV2 | null = null;
  if (isCompoundWordSpecialistSnapshotV3(input.compiledLessonSnapshot)) {
    if (route.routeId !== "compound_word_lab") {
      return blocked("persisted_metadata", "persisted_payload_malformed");
    }
    const specialist = validateCompiledSpecialistSnapshotV3(input.compiledLessonSnapshot, {
      lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1",
      items: items.map((item) => ({
        sourceEntityId: item.sourceEntityId ?? "",
        position: item.position ?? 0,
        sectionKey: item.sectionKey,
        canonicalWordId: item.canonicalWordId,
        templateKey: item.templateKey,
        targetWord: item.targetWord,
        promptData: item.promptData,
      })),
    });
    if (!specialist.ok) return blocked("persisted_metadata", "persisted_payload_malformed");
    frozenCompoundLesson = input.compiledLessonSnapshot.payload.resolvedLesson;
    adapterItems = items.map((item) => item.promptData.compoundWordActivityId === "intro-root"
      ? { ...item, promptData: { ...item.promptData, compoundWordLesson: frozenCompoundLesson!.sourcePayload } }
      : item);
  } else if (isDynamicAffixSpecialistSnapshotV3(input.compiledLessonSnapshot)) {
    if (route.routeId !== "dynamic_affix_word_lab") return blocked("persisted_metadata", "persisted_payload_malformed");
    const specialist = validateCompiledSpecialistSnapshotV3(input.compiledLessonSnapshot, {
      lessonRouteMetadata,
      assignmentGenerationSource: "adle_composer_v1",
      items: items.map((item) => ({
        sourceEntityId: item.sourceEntityId ?? "", position: item.position ?? 0, sectionKey: item.sectionKey,
        canonicalWordId: item.canonicalWordId, templateKey: item.templateKey, targetWord: item.targetWord, promptData: item.promptData,
      })),
    });
    if (!specialist.ok || specialist.snapshot.route.routeId !== "dynamic_affix_word_lab") return blocked("persisted_metadata", "persisted_payload_malformed");
    frozenDynamicAffixLesson = input.compiledLessonSnapshot.payload.resolvedLesson;
    adapterItems = items.map((item) => item.promptData.dynamicAffixActivityId === "intro-root"
      ? { ...item, promptData: { ...item.promptData, dynamicAffixLesson: frozenDynamicAffixLesson!.sourcePayload } }
      : item);
  } else if (isDynamicPrefixSpecialistSnapshotV3(input.compiledLessonSnapshot)) {
    if (route.routeId !== "dynamic_prefix_word_lab") return blocked("persisted_metadata", "persisted_payload_malformed");
    const specialist = validateCompiledSpecialistSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata, assignmentGenerationSource: "adle_composer_v1", items: items.map((item) => ({ sourceEntityId: item.sourceEntityId ?? "", position: item.position ?? 0, sectionKey: item.sectionKey, canonicalWordId: item.canonicalWordId, templateKey: item.templateKey, targetWord: item.targetWord, promptData: item.promptData })) });
    if (!specialist.ok || specialist.snapshot.route.routeId !== "dynamic_prefix_word_lab") return blocked("persisted_metadata", "persisted_payload_malformed");
    frozenDynamicPrefixLesson = input.compiledLessonSnapshot.payload.resolvedLesson;
    adapterItems = items.map((item) => item.promptData.dynamicPrefixActivityId === "intro-root" ? { ...item, promptData: { ...item.promptData, dynamicPrefixLesson: frozenDynamicPrefixLesson!.sourcePayload } } : item);
  } else if (isBaseWordSpecialistSnapshotV3(input.compiledLessonSnapshot)) {
    if (route.routeId !== "base_word_lab") return blocked("persisted_metadata", "persisted_payload_malformed");
    const specialist = validateCompiledSpecialistSnapshotV3(input.compiledLessonSnapshot, { lessonRouteMetadata, assignmentGenerationSource: "adle_base_word_family_pilot_v1", items: items.map((item) => ({ sourceEntityId: item.sourceEntityId ?? "", position: item.position ?? 0, sectionKey: item.sectionKey, canonicalWordId: item.canonicalWordId, templateKey: item.templateKey, targetWord: item.targetWord, promptData: item.promptData })) });
    if (!specialist.ok || specialist.snapshot.route.routeId !== "base_word_lab") return blocked("persisted_metadata", "persisted_payload_malformed");
    frozenBaseWordLesson = input.compiledLessonSnapshot.payload.resolvedLesson;
    adapterItems = items.map((item) => item.promptData.pilotActivityId === "strategy-intro" ? { ...item, promptData: { ...item.promptData, baseWordFamilyLesson: frozenBaseWordLesson!.sourcePayload } } : item);
  } else if ((route.routeId === "compound_word_lab" || route.routeId === "dynamic_affix_word_lab" || route.routeId === "dynamic_prefix_word_lab" || route.routeId === "base_word_lab")
    && input.compiledLessonSnapshot !== null
    && input.compiledLessonSnapshot !== undefined) {
    return blocked("persisted_metadata", "persisted_payload_malformed");
  }
  const adapter = runAdapter(route, adapterItems, runtimeContext);
  if (!adapter.ok) return blocked("persisted_metadata", adapter.blocker);
  if (frozenCompoundLesson && adapter.runtime.adapterKey === "compound_word_v2") {
    adapter.runtime.resolvedLesson = frozenCompoundLesson;
  }
  if (frozenDynamicAffixLesson && adapter.runtime.adapterKey === "dynamic_affix_v3") {
    adapter.runtime.payload = frozenDynamicAffixLesson.runtimePayload;
    adapter.runtime.sourcePayload = frozenDynamicAffixLesson.sourcePayload;
    adapter.runtime.resolvedLesson = frozenDynamicAffixLesson;
  }
  if (frozenDynamicPrefixLesson && adapter.runtime.adapterKey === "dynamic_prefix_v2") {
    adapter.runtime.payload = frozenDynamicPrefixLesson.runtimePayload;
    adapter.runtime.sourcePayload = frozenDynamicPrefixLesson.sourcePayload;
    adapter.runtime.resolvedLesson = frozenDynamicPrefixLesson;
  }
  if (frozenBaseWordLesson && adapter.runtime.adapterKey === "base_word_family_v1") {
    adapter.runtime.payload = frozenBaseWordLesson.sourcePayload;
    adapter.runtime.resolvedLesson = frozenBaseWordLesson;
  }
  return {
    status: "resolved_explicit",
    source: "persisted_metadata",
    route: parsed.metadata.route,
    recipe: parsed.metadata.recipe,
    payloadRef: parsed.metadata.payload,
    runtime: adapter.runtime,
  };
}

export function emitLessonRouteResolutionEvent(
  result: LessonRouteResolutionResult,
  assignmentGenerationSource: string | null,
): void {
  const event = {
    event: "adle_lesson_route_resolution",
    status: result.status,
    source: result.source,
    assignmentGenerationSource,
    ...(result.status === "blocked"
      ? { blockerCodes: result.blockers.map((entry) => entry.code) }
      : {
          routeId: result.route.routeId,
          routeVersion: result.route.routeVersion,
          payloadKind: result.payloadRef.kind,
          payloadVersion: result.payloadRef.version,
        }),
  };
  if (result.status === "blocked") {
    console.warn(JSON.stringify(event));
  } else {
    console.info(JSON.stringify(event));
  }
}

export function resolvedRendererKey(
  result: LessonRouteResolutionResult,
): LessonRendererKey | null {
  return result.status === "blocked" ? null : result.runtime.rendererKey;
}

export function resolvedAdapterKey(
  result: LessonRouteResolutionResult,
): LessonRuntimeAdapterKey | null {
  return result.status === "blocked" ? null : result.runtime.adapterKey;
}
