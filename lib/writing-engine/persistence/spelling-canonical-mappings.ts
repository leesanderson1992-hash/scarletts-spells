import { suffixRuntimeSkillForNewWork } from "@/lib/adle/morphology/suffix-curriculum";
import "server-only";
import { recoverUnseededResolverSources } from "../../adle/canonical-intake/recover-resolver-sources";

import { createServiceRoleClient } from "../../supabase/service-role";
import { resolveAdleRouteActivationEnvironment, type AdleRouteActivationEnvironment } from "../../adle/route-activation-environment";

type ServiceRoleClient = ReturnType<typeof createServiceRoleClient>;

export type SpellingCanonicalResolverVisibilityStatus =
  | "hidden"
  | "visible"
  | "disabled";

export type ResolverVisibleCanonicalExactPairResolved = {
  status: "resolved";
  source: "resolver_visible_canonical_exact_pair";
  mappingId: string;
  misspellingNormalized: string;
  correctSpellingNormalized: string;
  microSkillKey: string;
  dialectCode: string;
  normalizationVersion: string;
};

export type ResolverVisibleCanonicalExactPairUnresolved = {
  status: "unresolved";
  reason:
    | "missing_pair"
    | "no_visible_mapping"
    | "missing_visibility_enable_event"
    | "inactive_or_non_assignable_micro_skill"
    | "withdrawn_micro_skill_relationship";
};

export type ResolverVisibleCanonicalExactPairBlocked = {
  status: "blocked";
  reason:
    | "conflicting_visible_micro_skills"
    | "conflicting_visible_corrections";
  mappingIds: string[];
};

export type ResolverVisibleCanonicalExactPairResolution =
  | ResolverVisibleCanonicalExactPairResolved
  | ResolverVisibleCanonicalExactPairUnresolved
  | ResolverVisibleCanonicalExactPairBlocked;

type ResolverVisibleCanonicalMappingRow = {
  id: string;
  misspelling_normalized: string;
  correct_spelling_normalized: string;
  micro_skill_key: string;
  mapping_status: string;
  dialect_code: string;
  normalization_version: string;
  resolver_visibility_status: SpellingCanonicalResolverVisibilityStatus;
};

type ResolverVisibleCanonicalMappingEventRow = {
  mapping_id: string;
};

type ResolverVisibleMicroSkillRow = {
  micro_skill_key: string;
};

type RecommendationCanonicalExactPairMappingRow = {
  id: string;
  misspelling_normalized: string;
  correct_spelling_normalized: string;
  micro_skill_key: string;
  mapping_status: string;
  resolver_visibility_status: SpellingCanonicalResolverVisibilityStatus;
};

export type RecommendationCanonicalExactPairMappingSignal = {
  mappingId: string;
  misspellingNormalized: string;
  correctSpellingNormalized: string;
  microSkillKey: string;
  resolverVisibilityStatus: SpellingCanonicalResolverVisibilityStatus;
};

/** Current teaching veto for one canonical word; spelling correction authority is separate. */
export async function findCurrentDeassignedMicroSkillKeysForWord(input: {
  supabase?: ServiceRoleClient;
  correctSpellingNormalized: string | null | undefined;
  dialectCode?: string | null;
  relationshipEnvironment?: AdleRouteActivationEnvironment | null;
}): Promise<ReadonlySet<string>> {
  const correction = normalizeLookupText(input.correctSpellingNormalized);
  const environment = input.relationshipEnvironment ?? resolveAdleRouteActivationEnvironment();
  if (!correction || !environment) return new Set();
  const supabase = input.supabase ?? createServiceRoleClient();
  const { data, error } = await supabase.rpc("find_current_deassigned_micro_skill_keys_for_word", {
    p_correct_spelling_normalized: correction,
    p_dialect_code: normalizeResolverDialect(input.dialectCode),
    p_environment_key: environment,
  });
  if (error) throw new Error(error.message || "Failed to read current teaching pair withdrawals.");
  return new Set(((data ?? []) as Array<{ micro_skill_key?: unknown }>)
    .map((row) => row.micro_skill_key)
    .filter((key): key is string => typeof key === "string")
    .flatMap(key => [key, suffixRuntimeSkillForNewWork(key)]));
}

export type CreateSpellingCanonicalMappingInput = {
  misspellingNormalized: string;
  correctSpellingNormalized: string;
  microSkillKey: string;
  adminUserId: string;
  adminEmail?: string | null;
  sourceCaseId?: string | null;
  sourceDecisionId?: string | null;
  decisionNote?: string | null;
  dialectCode?: string;
  normalizationVersion?: string;
  metadata?: Record<string, unknown>;
  eventMetadata?: Record<string, unknown>;
};

export type SetResolverVisibilityForCanonicalMappingInput = {
  mappingId: string;
  adminUserId: string;
  adminEmail?: string | null;
  note: string;
  metadata?: Record<string, unknown>;
};

export type CanonicalAutomaticDetectionEligibility =
  | "token_safe"
  | "context_required"
  | "disabled";

export type SetCanonicalAutomaticDetectionEligibilityInput = {
  mappingId: string;
  eligibility: CanonicalAutomaticDetectionEligibility;
  adminUserId: string;
  adminEmail?: string | null;
  note: string;
  metadata?: Record<string, unknown>;
};

export type ResolverVisibleTokenSafeCanonicalMapping = {
  mappingId: string;
  misspellingNormalized: string;
  correctSpellingNormalized: string;
  microSkillKey: string;
  /** Null after an exact-pair withdrawal. The mapping still proves the spelling correction. */
  teachingMicroSkillKey?: string | null;
  dialectCode: string;
  normalizationVersion: string;
  authorityReference: string;
};

export type AdoptSpellingCanonicalMappingRecommendationInput = {
  recommendationId: string;
  adminUserId: string;
  adminEmail?: string | null;
  note: string;
  dialectCode?: string;
  normalizationVersion?: string;
  metadata?: Record<string, unknown>;
};

export type AdoptSeedImportRowHiddenCanonicalInput = {
  seedImportRowId: string;
  adminUserId: string;
  adminEmail?: string | null;
  note: string;
  metadata?: Record<string, unknown>;
};

function normalizeLookupText(value: string | null | undefined) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

/** British legacy rows retain their raw dialect and mapping identity. */
function normalizeResolverDialect(value: string | null | undefined) {
  const dialect = normalizeLookupCode(value, "en-GB");
  return dialect === "en_gb" ? "en-GB" : dialect;
}
function exactPairDialectCodes(dialect: string) {
  return dialect === "en-GB" ? ["en-GB", "en_gb"] : [dialect];
}

function normalizeLookupCode(
  value: string | null | undefined,
  fallback: string,
) {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : fallback;
}

function normaliseResolverVisibleCanonicalMappingRow(
  value: unknown,
): ResolverVisibleCanonicalMappingRow | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Partial<ResolverVisibleCanonicalMappingRow>;

  if (
    typeof candidate.id !== "string" ||
    typeof candidate.misspelling_normalized !== "string" ||
    typeof candidate.correct_spelling_normalized !== "string" ||
    typeof candidate.micro_skill_key !== "string" ||
    candidate.mapping_status !== "active" ||
    typeof candidate.dialect_code !== "string" ||
    typeof candidate.normalization_version !== "string" ||
    candidate.resolver_visibility_status !== "visible"
  ) {
    return null;
  }

  return {
    id: candidate.id,
    misspelling_normalized: candidate.misspelling_normalized,
    correct_spelling_normalized: candidate.correct_spelling_normalized,
    micro_skill_key: suffixRuntimeSkillForNewWork(candidate.micro_skill_key),
    mapping_status: candidate.mapping_status,
    dialect_code: candidate.dialect_code,
    normalization_version: candidate.normalization_version,
    resolver_visibility_status: candidate.resolver_visibility_status,
  };
}

function dedupeStrings(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function normaliseRecommendationCanonicalExactPairMappingRow(
  value: unknown,
): RecommendationCanonicalExactPairMappingRow | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Partial<RecommendationCanonicalExactPairMappingRow>;

  if (
    typeof candidate.id !== "string" ||
    typeof candidate.misspelling_normalized !== "string" ||
    typeof candidate.correct_spelling_normalized !== "string" ||
    typeof candidate.micro_skill_key !== "string" ||
    candidate.mapping_status !== "active" ||
    (
      candidate.resolver_visibility_status !== "hidden" &&
      candidate.resolver_visibility_status !== "visible" &&
      candidate.resolver_visibility_status !== "disabled"
    )
  ) {
    return null;
  }

  return {
    id: candidate.id,
    misspelling_normalized: candidate.misspelling_normalized,
    correct_spelling_normalized: candidate.correct_spelling_normalized,
    micro_skill_key: suffixRuntimeSkillForNewWork(candidate.micro_skill_key),
    mapping_status: candidate.mapping_status,
    resolver_visibility_status: candidate.resolver_visibility_status,
  };
}

export async function createSpellingCanonicalMappingAdmin(input: {
  supabase?: ServiceRoleClient;
  mapping: CreateSpellingCanonicalMappingInput;
}) {
  const supabase = input.supabase ?? createServiceRoleClient();
  const { mapping } = input;

  const { data, error } = await supabase.rpc(
    "create_spelling_canonical_mapping_admin",
    {
      p_admin_email: mapping.adminEmail ?? null,
      p_admin_user_id: mapping.adminUserId,
      p_correct_spelling_normalized: mapping.correctSpellingNormalized,
      p_decision_note: mapping.decisionNote ?? null,
      p_dialect_code: mapping.dialectCode ?? "en-GB",
      p_event_metadata: mapping.eventMetadata ?? {},
      p_metadata: {
        ...(mapping.metadata ?? {}),
        resolver_visible: false,
      },
      p_micro_skill_key: mapping.microSkillKey,
      p_misspelling_normalized: mapping.misspellingNormalized,
      p_normalization_version:
        mapping.normalizationVersion ?? "spelling_normalize_v1",
      p_source_case_id: mapping.sourceCaseId ?? null,
      p_source_decision_id: mapping.sourceDecisionId ?? null,
    },
  );

  if (error) {
    throw new Error(error.message || "Failed to create canonical spelling mapping.");
  }

  if (typeof data !== "string") {
    throw new Error("Canonical spelling mapping RPC did not return an id.");
  }

  return data;
}

async function setResolverVisibilityForCanonicalMappingAdmin(input: {
  supabase?: ServiceRoleClient;
  targetStatus: "visible" | "disabled";
  mapping: SetResolverVisibilityForCanonicalMappingInput;
}) {
  const supabase = input.supabase ?? createServiceRoleClient();
  const { mapping } = input;

  const { data, error } = await supabase.rpc(
    "set_spelling_canonical_mapping_resolver_visibility_admin",
    {
      p_admin_email: mapping.adminEmail ?? null,
      p_admin_user_id: mapping.adminUserId,
      p_mapping_id: mapping.mappingId,
      p_metadata: mapping.metadata ?? {},
      p_new_resolver_visibility_status: input.targetStatus,
      p_note: mapping.note,
    },
  );

  if (error) {
    throw new Error(
      error.message || "Failed to update resolver visibility.",
    );
  }

  if (typeof data !== "string") {
    throw new Error("Resolver visibility RPC did not return a mapping id.");
  }

  return data;
}

export async function enableResolverVisibilityForCanonicalMappingAdmin(input: {
  supabase?: ServiceRoleClient;
  mapping: SetResolverVisibilityForCanonicalMappingInput;
}) {
  const mappingId = await setResolverVisibilityForCanonicalMappingAdmin({
    supabase: input.supabase,
    targetStatus: "visible",
    mapping: input.mapping,
  });
  if (process.env.ADLE_RESOLVER_RECONCILIATION_ENABLED === "true") {
    const db = input.supabase ?? createServiceRoleClient();
    const { error } = await db.rpc("adle_process_resolver_changes_v1" as never,
      { p_limit: 20 } as never);
    if (error) console.error("[resolver-reconciliation] queued change requires sweep", error);
  }
  const db = input.supabase ?? createServiceRoleClient();
  if (process.env.ADLE_CANONICAL_INTAKE_ENABLED === "enabled") {
    try {
      const recovery = await recoverUnseededResolverSources({ client: db, mappingId,
        actorUserId: input.mapping.adminUserId, limit: 20 });
      if (recovery.needsReview) console.warn("[resolver-reconciliation] source recovery needs review", recovery);
    } catch { console.error("[resolver-reconciliation] source recovery requires sweep"); }
  }
  const pendingMoves = await db.rpc("adle_reconcile_visible_pending_mapping_moves_v1" as never,
    { p_limit: 20, p_environment_key: process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT || "production" } as never);
  if (pendingMoves.error) console.error("[resolver-reconciliation] pending mapping move requires sweep", pendingMoves.error);
  return mappingId;
}

export async function disableResolverVisibilityForCanonicalMappingAdmin(input: {
  supabase?: ServiceRoleClient;
  mapping: SetResolverVisibilityForCanonicalMappingInput;
}) {
  return setResolverVisibilityForCanonicalMappingAdmin({
    supabase: input.supabase,
    targetStatus: "disabled",
    mapping: input.mapping,
  });
}

export async function setCanonicalAutomaticDetectionEligibilityAdmin(input: {
  supabase?: ServiceRoleClient;
  mapping: SetCanonicalAutomaticDetectionEligibilityInput;
}) {
  const supabase = input.supabase ?? createServiceRoleClient();
  const { mapping } = input;
  const { data, error } = await supabase.rpc(
    "set_spelling_canonical_mapping_auto_detection_admin",
    {
      p_admin_email: mapping.adminEmail ?? null,
      p_admin_user_id: mapping.adminUserId,
      p_mapping_id: mapping.mappingId,
      p_metadata: mapping.metadata ?? {},
      p_new_eligibility: mapping.eligibility,
      p_note: mapping.note,
    },
  );

  if (error) {
    throw new Error(
      error.message || "Failed to update canonical automatic detection eligibility.",
    );
  }

  if (typeof data !== "string") {
    throw new Error(
      "Canonical automatic detection eligibility RPC did not return a mapping id.",
    );
  }

  return data;
}

export async function adoptSpellingCanonicalMappingRecommendationAdmin(input: {
  supabase?: ServiceRoleClient;
  adoption: AdoptSpellingCanonicalMappingRecommendationInput;
}) {
  const supabase = input.supabase ?? createServiceRoleClient();
  const { adoption } = input;

  const { data, error } = await supabase.rpc(
    "adopt_spelling_canonical_mapping_recommendation_admin",
    {
      p_admin_email: adoption.adminEmail ?? null,
      p_admin_user_id: adoption.adminUserId,
      p_dialect_code: adoption.dialectCode ?? "en-GB",
      p_metadata: {
        ...(adoption.metadata ?? {}),
        resolver_visible: false,
        resolver_visibility_status: "hidden",
      },
      p_normalization_version:
        adoption.normalizationVersion ?? "spelling_normalize_v1",
      p_note: adoption.note,
      p_recommendation_id: adoption.recommendationId,
    },
  );

  if (error) {
    throw new Error(
      error.message || "Failed to adopt PCRM recommendation.",
    );
  }

  if (typeof data !== "string") {
    throw new Error("PCRM canonical adoption RPC did not return a mapping id.");
  }

  return data;
}

export async function adoptSeedImportRowHiddenCanonicalAdmin(input: {
  supabase?: ServiceRoleClient;
  adoption: AdoptSeedImportRowHiddenCanonicalInput;
}) {
  const supabase = input.supabase ?? createServiceRoleClient();
  const { adoption } = input;

  const { data, error } = await supabase.rpc(
    "adopt_seed_import_row_hidden_canonical_admin",
    {
      p_admin_email: adoption.adminEmail ?? null,
      p_admin_user_id: adoption.adminUserId,
      p_metadata: {
        ...(adoption.metadata ?? {}),
        resolver_visible: false,
        resolver_visibility_status: "hidden",
      },
      p_note: adoption.note,
      p_seed_import_row_id: adoption.seedImportRowId,
    },
  );

  if (error) {
    throw new Error(
      error.message || "Failed to adopt seed import row into hidden canonical truth.",
    );
  }

  if (typeof data !== "string") {
    throw new Error("Seed import hidden canonical adoption RPC did not return a mapping id.");
  }

  return data;
}

export async function findRecommendationCanonicalExactPairMappings(input: {
  supabase?: ServiceRoleClient;
  misspellingNormalized: string | null | undefined;
  correctSpellingNormalized: string | null | undefined;
  dialectCode?: string | null;
  normalizationVersion?: string | null;
  deassignedMicroSkillKeys?: ReadonlySet<string>;
  preloaded?: { mappingRows: unknown[]; validMicroSkillKeys: ReadonlySet<string> };
}): Promise<RecommendationCanonicalExactPairMappingSignal[]> {
  const misspellingNormalized = normalizeLookupText(input.misspellingNormalized);
  const correctSpellingNormalized = normalizeLookupText(
    input.correctSpellingNormalized,
  );

  if (!misspellingNormalized || !correctSpellingNormalized) {
    return [];
  }

  const dialectCode = normalizeResolverDialect(input.dialectCode);
  const normalizationVersion = normalizeLookupCode(
    input.normalizationVersion,
    "spelling_normalize_v1",
  );
  const supabase = input.supabase ?? createServiceRoleClient();

  const { data: mappingRows, error: mappingError } = input.preloaded
    ? { data: input.preloaded.mappingRows.filter(raw => { const row = raw as RecommendationCanonicalExactPairMappingRow;
        return row.misspelling_normalized === misspellingNormalized && row.correct_spelling_normalized === correctSpellingNormalized; }), error: null }
    : await supabase
    .from("spelling_canonical_mappings")
    .select(
      [
        "id",
        "misspelling_normalized",
        "correct_spelling_normalized",
        "micro_skill_key",
        "mapping_status",
        "resolver_visibility_status",
      ].join(", "),
    )
    .eq("misspelling_normalized", misspellingNormalized)
    .eq("correct_spelling_normalized", correctSpellingNormalized)
    .in("dialect_code", exactPairDialectCodes(dialectCode))
    .eq("normalization_version", normalizationVersion)
    .eq("mapping_status", "active")
    .order("created_at", { ascending: true });

  if (mappingError) {
    throw new Error(
      mappingError.message ||
        "Failed to read recommendation canonical exact-pair mappings.",
    );
  }

  const mappings = ((mappingRows ?? []) as unknown[])
    .map((row) => normaliseRecommendationCanonicalExactPairMappingRow(row))
    .filter(Boolean) as RecommendationCanonicalExactPairMappingRow[];

  if (mappings.length === 0) {
    return [];
  }

  const deassignedKeys = input.deassignedMicroSkillKeys ?? await findCurrentDeassignedMicroSkillKeysForWord({
    supabase,
    correctSpellingNormalized,
    dialectCode,
  });
  const liveMappings = mappings.filter((mapping) => !deassignedKeys.has(mapping.micro_skill_key));
  if (liveMappings.length === 0) return [];

  const candidateMicroSkillKeys = dedupeStrings(
    liveMappings.map((mapping) => mapping.micro_skill_key),
  );

  const { data: microSkillRows, error: microSkillError } = input.preloaded
    ? { data: [...input.preloaded.validMicroSkillKeys].map(micro_skill_key => ({ micro_skill_key })), error: null }
    : await supabase
    .from("micro_skill_catalog")
    .select("micro_skill_key")
    .in("micro_skill_key", candidateMicroSkillKeys)
    .eq("mastery_domain_key", "D4")
    .eq("is_active", true)
    .eq("is_assignable", true);

  if (microSkillError) {
    throw new Error(
      microSkillError.message ||
        "Failed to validate recommendation canonical exact-pair micro-skills.",
    );
  }

  const validMicroSkillKeys = new Set(
    ((microSkillRows ?? []) as unknown[])
      .map((row) => row as Partial<ResolverVisibleMicroSkillRow>)
      .map((row) => row.micro_skill_key)
      .filter((value): value is string => typeof value === "string"),
  );
  const selectedByMicroSkill = new Map<string, RecommendationCanonicalExactPairMappingRow>();

  for (const mapping of liveMappings) {
    if (!validMicroSkillKeys.has(mapping.micro_skill_key)) {
      continue;
    }

    if (!selectedByMicroSkill.has(mapping.micro_skill_key)) {
      selectedByMicroSkill.set(mapping.micro_skill_key, mapping);
    }
  }

  return [...selectedByMicroSkill.values()].map((mapping) => ({
    mappingId: mapping.id,
    misspellingNormalized: mapping.misspelling_normalized,
    correctSpellingNormalized: mapping.correct_spelling_normalized,
    microSkillKey: mapping.micro_skill_key,
    resolverVisibilityStatus: mapping.resolver_visibility_status,
  }));
}

export async function findResolverVisibleExactPairMapping(input: {
  supabase?: ServiceRoleClient;
  misspellingNormalized: string | null | undefined;
  correctSpellingNormalized: string | null | undefined;
  dialectCode?: string | null;
  normalizationVersion?: string | null;
}): Promise<ResolverVisibleCanonicalExactPairResolution> {
  const misspellingNormalized = normalizeLookupText(input.misspellingNormalized);
  const correctSpellingNormalized = normalizeLookupText(
    input.correctSpellingNormalized,
  );

  if (!misspellingNormalized || !correctSpellingNormalized) {
    return {
      status: "unresolved",
      reason: "missing_pair",
    };
  }

  const dialectCode = normalizeResolverDialect(input.dialectCode);
  const normalizationVersion = normalizeLookupCode(
    input.normalizationVersion,
    "spelling_normalize_v1",
  );
  const supabase = input.supabase ?? createServiceRoleClient();

  const { data: mappingRows, error: mappingError } = await supabase
    .from("spelling_canonical_mappings")
    .select(
      [
        "id",
        "misspelling_normalized",
        "correct_spelling_normalized",
        "micro_skill_key",
        "mapping_status",
        "dialect_code",
        "normalization_version",
        "resolver_visibility_status",
      ].join(", "),
    )
    .eq("misspelling_normalized", misspellingNormalized)
    .in("dialect_code", exactPairDialectCodes(dialectCode))
    .eq("normalization_version", normalizationVersion)
    .eq("mapping_status", "active")
    .eq("resolver_visibility_status", "visible")
    .order("created_at", { ascending: true });

  if (mappingError) {
    throw new Error(
      mappingError.message || "Failed to read resolver-visible mappings.",
    );
  }

  const visibleMappings = ((mappingRows ?? []) as unknown[])
    .map((row) => normaliseResolverVisibleCanonicalMappingRow(row))
    .filter(Boolean) as ResolverVisibleCanonicalMappingRow[];

  if (visibleMappings.length === 0) {
    return {
      status: "unresolved",
      reason: "no_visible_mapping",
    };
  }

  const deassignedKeys = await findCurrentDeassignedMicroSkillKeysForWord({
    supabase,
    correctSpellingNormalized,
    dialectCode,
  });
  const liveVisibleMappings = visibleMappings.filter(
    (mapping) => !deassignedKeys.has(mapping.micro_skill_key),
  );
  if (liveVisibleMappings.length === 0) {
    return { status: "unresolved", reason: "withdrawn_micro_skill_relationship" };
  }

  const conflictingCorrectionMappings = liveVisibleMappings.filter(
    (mapping) =>
      mapping.correct_spelling_normalized !== correctSpellingNormalized,
  );

  if (conflictingCorrectionMappings.length > 0) {
    return {
      status: "blocked",
      reason: "conflicting_visible_corrections",
      mappingIds: conflictingCorrectionMappings.map((mapping) => mapping.id),
    };
  }

  const exactPairMappings = liveVisibleMappings.filter(
    (mapping) =>
      mapping.correct_spelling_normalized === correctSpellingNormalized,
  );

  if (exactPairMappings.length === 0) {
    return {
      status: "unresolved",
      reason: "no_visible_mapping",
    };
  }

  const distinctMicroSkillKeys = dedupeStrings(
    exactPairMappings.map((mapping) => mapping.micro_skill_key),
  );

  if (distinctMicroSkillKeys.length !== 1) {
    return {
      status: "blocked",
      reason: "conflicting_visible_micro_skills",
      mappingIds: exactPairMappings.map((mapping) => mapping.id),
    };
  }

  const exactPairMappingIds = exactPairMappings.map((mapping) => mapping.id);
  const { data: eventRows, error: eventError } = await supabase
    .from("spelling_canonical_mapping_events")
    .select("mapping_id")
    .in("mapping_id", exactPairMappingIds)
    .eq("event_type", "resolver_visibility_enabled")
    .eq("new_resolver_visibility_status", "visible");

  if (eventError) {
    throw new Error(
      eventError.message ||
        "Failed to read resolver visibility audit events.",
    );
  }

  const mappingIdsWithEnableEvents = new Set(
    ((eventRows ?? []) as unknown[])
      .map((row) => row as Partial<ResolverVisibleCanonicalMappingEventRow>)
      .map((row) => row.mapping_id)
      .filter((value): value is string => typeof value === "string"),
  );
  const auditedMappings = exactPairMappings.filter((mapping) =>
    mappingIdsWithEnableEvents.has(mapping.id),
  );

  if (auditedMappings.length === 0) {
    return {
      status: "unresolved",
      reason: "missing_visibility_enable_event",
    };
  }

  const selectedMapping = auditedMappings[0];

  if (!selectedMapping) {
    return {
      status: "unresolved",
      reason: "missing_visibility_enable_event",
    };
  }

  const { data: microSkillRow, error: microSkillError } = await supabase
    .from("micro_skill_catalog")
    .select("micro_skill_key")
    .eq("micro_skill_key", selectedMapping.micro_skill_key)
    .eq("mastery_domain_key", "D4")
    .eq("is_active", true)
    .eq("is_assignable", true)
    .maybeSingle();

  if (microSkillError) {
    throw new Error(
      microSkillError.message ||
        "Failed to validate resolver-visible micro-skill.",
    );
  }

  const typedMicroSkillRow =
    microSkillRow as ResolverVisibleMicroSkillRow | null;

  if (!typedMicroSkillRow?.micro_skill_key) {
    return {
      status: "unresolved",
      reason: "inactive_or_non_assignable_micro_skill",
    };
  }

  return {
    status: "resolved",
    source: "resolver_visible_canonical_exact_pair",
    mappingId: selectedMapping.id,
    misspellingNormalized: selectedMapping.misspelling_normalized,
    correctSpellingNormalized: selectedMapping.correct_spelling_normalized,
    microSkillKey: selectedMapping.micro_skill_key,
    dialectCode: selectedMapping.dialect_code,
    normalizationVersion: selectedMapping.normalization_version,
  };
}

export async function findResolverVisibleTokenSafeCanonicalMappings(input: {
  supabase?: ServiceRoleClient;
  observedNormalizedTokens: string[];
  dialectCode?: string | null;
  normalizationVersion?: string | null;
  relationshipEnvironment?: AdleRouteActivationEnvironment | null;
}): Promise<ResolverVisibleTokenSafeCanonicalMapping[]> {
  const observedNormalizedTokens = dedupeStrings(
    input.observedNormalizedTokens
      .map((token) => normalizeLookupText(token))
      .filter((token): token is string => Boolean(token)),
  );

  if (observedNormalizedTokens.length === 0) {
    return [];
  }

  const environment = input.relationshipEnvironment ?? resolveAdleRouteActivationEnvironment();
  const supabase = environment ? createServiceRoleClient() : input.supabase ?? createServiceRoleClient();
  const dialectCode = normalizeLookupCode(input.dialectCode, "en-GB");
  const normalizationVersion = normalizeLookupCode(
    input.normalizationVersion,
    "spelling_normalize_v1",
  );
  const { data, error } = environment
    ? await supabase.rpc("find_resolver_visible_token_safe_canonical_mappings_scoped", {
        p_dialect_code: dialectCode,
        p_normalization_version: normalizationVersion,
        p_observed_normalized_tokens: observedNormalizedTokens,
        p_environment_key: environment,
      })
    : await supabase.rpc("find_resolver_visible_token_safe_canonical_mappings", {
        p_dialect_code: dialectCode,
        p_normalization_version: normalizationVersion,
        p_observed_normalized_tokens: observedNormalizedTokens,
      });

  if (error) {
    throw new Error(
      error.message ||
        "Failed to read resolver-visible token-safe canonical mappings.",
    );
  }

  const mappings: ResolverVisibleTokenSafeCanonicalMapping[] = ((data ?? []) as unknown[]).flatMap((value) => {
    if (!value || typeof value !== "object") {
      return [];
    }

    const row = value as Partial<{
      mapping_id: string;
      misspelling_normalized: string;
      correct_spelling_normalized: string;
      micro_skill_key: string;
      dialect_code: string;
      normalization_version: string;
      authority_reference: string;
      teaching_micro_skill_key: string | null;
    }>;

    if (
      typeof row.mapping_id !== "string" ||
      typeof row.misspelling_normalized !== "string" ||
      typeof row.correct_spelling_normalized !== "string" ||
      typeof row.micro_skill_key !== "string" ||
      typeof row.dialect_code !== "string" ||
      typeof row.normalization_version !== "string" ||
      typeof row.authority_reference !== "string"
    ) {
      return [];
    }

    return [
      {
        mappingId: row.mapping_id,
        misspellingNormalized: row.misspelling_normalized,
        correctSpellingNormalized: row.correct_spelling_normalized,
        microSkillKey: suffixRuntimeSkillForNewWork(row.micro_skill_key),
        teachingMicroSkillKey: environment && typeof row.teaching_micro_skill_key === "string"
          ? suffixRuntimeSkillForNewWork(row.teaching_micro_skill_key) : null,
        dialectCode: row.dialect_code,
        normalizationVersion: row.normalization_version,
        authorityReference: row.authority_reference,
      },
    ];
  });
  return mappings;
}
