import { suffixRuntimeSkillForNewWork } from "./suffix-curriculum";
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { composeDailyPlan, type ComposedDailyPlan, type SpecialistComposeOptions } from "../daily-assignment-composer";
import type { AdleGenerationTrigger } from "../assignment-persistence";
import { getExistingAdleSessionPlanId, prepareComposedAdleDailyPlanPersistence, findAdleHeader } from "../loaders/daily-plan-surface";
import { compileDynamicAffixSpecialistSnapshotV3 } from "../composable-lesson/specialist-snapshot-v3-compiler";
import { persistSpecialistSnapshotV3, supabaseSpecialistSnapshotV3PersistencePort } from "../composable-lesson/specialist-snapshot-v3-persistence";
import { resolveDynamicAffixLessonAuthorityV3 } from "./dynamic-affix-runtime";
import { loadDailyPlanFacts } from "../loaders/composer-facts-loader";
import {
  buildDynamicAffixAssignmentPlan,
  validateDynamicAffixAssignmentPlanAgainstSharedLesson,
} from "./dynamic-affix-assignment-plan";
import {
  canPersistDynamicAffixCompilerDecision,
  compileDynamicAffixWordLabDecision,
  emitDynamicAffixCompilerDecision,
  type DynamicAffixCompilerDecision,
} from "./dynamic-affix-compiler-rollout";
import type { DynamicAffixLessonPayloadV3, DynamicAffixSelection } from "./affix-word-lab";
import { loadDynamicSuffixProfiles } from "./dynamic-suffix-profile-loader";
import { selectDynamicAffixWordLab } from "./affix-word-lab";
import { auditDerivedItyCandidates } from "./derived-suffix-candidate-loader";

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export type DynamicAffixAssignmentResult = {
  status: "created" | "existing" | "conflict" | "not_ready";
  profileKey: string;
  planDate: string;
  assignmentId: string | null;
  existingProfileKey: string | null;
  itemCount: number | null;
  reason: string | null;
};

export type PreparedDynamicAffixAssignment =
  | {
      status: "ready";
      profileKey: string;
      planDate: string;
      plan: ComposedDailyPlan;
      itemCount: number;
      selection: DynamicAffixSelection;
      payload: DynamicAffixLessonPayloadV3;
      compilerDecision: Extract<DynamicAffixCompilerDecision, { ok: true }>;
    }
  | Exclude<DynamicAffixAssignmentResult, { status: "created" }>;

export type DynamicAffixAssignmentPreview =
  | {
      status: "ready";
      profileKey: string;
      selection: DynamicAffixSelection;
      payload: DynamicAffixLessonPayloadV3;
      compilerDecision: Extract<DynamicAffixCompilerDecision, { ok: true }>;
    }
  | {
      status: "not_ready";
      profileKey: string;
      reason: string;
    };

type PreviewParams = {
  serviceClient: SupabaseClient;
  childId: string;
  requiredProfileKey?: string;
  allowStagingProfiles: boolean;
  purpose: "readiness_preview" | "writer";
  planDate?: string;
};

type WriterParams = Omit<PreviewParams, "purpose"> & {
  userClient: SupabaseClient;
  parentUserId: string;
  planDate: string;
  generationTrigger?: AdleGenerationTrigger;
  r6AppendAssignmentId?: string;
  r6SpecialistComposeOptions?: SpecialistComposeOptions;
};

function emitCandidateReadinessDiagnostics(
  diagnostics: Awaited<ReturnType<typeof loadDynamicSuffixProfiles>>["diagnostics"],
  purpose: PreviewParams["purpose"],
): void {
  if (diagnostics.length === 0) return;
  const counts = diagnostics.reduce<Record<string, number>>((result, diagnostic) => {
    const key = `${diagnostic.profileKey}:${diagnostic.blockerCode}`;
    result[key] = (result[key] ?? 0) + 1;
    return result;
  }, {});
  console.warn(JSON.stringify({
    event: "adle_dynamic_affix_candidate_readiness",
    routeId: "dynamic_affix_word_lab",
    routeVersion: "v3",
    purpose,
    blockerCounts: counts,
    deploymentSha: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
  }));
}

async function existingProfileKey(
  serviceClient: SupabaseClient,
  assignmentId: string,
): Promise<string | null> {
  const { data, error } = await serviceClient
    .from("assignment_items")
    .select("metadata")
    .eq("daily_assignment_id", assignmentId)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`dynamicAffixAssignmentWriter:existingProfile: ${error.message}`);
  const metadata = data?.metadata;
  return metadata && typeof metadata === "object" && typeof metadata.microSkillKey === "string"
    ? metadata.microSkillKey
    : null;
}

export async function previewDynamicAffixAssignment(
  params: PreviewParams,
): Promise<DynamicAffixAssignmentPreview> {
  const requiredProfileKey = params.requiredProfileKey ? suffixRuntimeSkillForNewWork(params.requiredProfileKey) : undefined;
  const loaded = await loadDynamicSuffixProfiles(params.serviceClient, params.childId, {
    dictationSeed: `${params.childId}:${params.planDate ?? new Date().toISOString().slice(0,10)}`,
    allowStagingProfiles: params.allowStagingProfiles,
    microSkillKeys: requiredProfileKey ? [requiredProfileKey] : undefined,
    includeDerivedItyCandidates: process.env.ADLE_ITY_DERIVED_SELECTION_MODE === "enabled",
  });
  if (process.env.ADLE_ITY_DERIVED_SELECTION_MODE === "shadow"
    && (!requiredProfileKey || requiredProfileKey === "D4_MOR_SUFFIXES_ITY")) {
    const profile = loaded.profiles.find((entry) => entry.microSkillKey === "D4_MOR_SUFFIXES_ITY");
    if (profile) {
      const audit = await auditDerivedItyCandidates(params.serviceClient, profile);
      const released = selectDynamicAffixWordLab({ profiles: [profile], learningItems: loaded.learningItems });
      const shadowProfile = { ...profile, wordsByCanonicalId: new Map([
        ...profile.wordsByCanonicalId,
        ...audit.newlyEligible.map((word) => [word.canonicalWordId, word] as const),
      ]) };
      const shadow = selectDynamicAffixWordLab({ profiles: [shadowProfile], learningItems: loaded.learningItems });
      console.info(JSON.stringify({ event: "adle_ity_derived_candidate_shadow",
        scanned: audit.scanned, newlyEligible: audit.newlyEligible.length, excluded: audit.excluded.length,
        releasedWordIds: released ? [...released.authenticTargets.map((item) => item.canonicalWordId),
          ...released.transfers.map((word) => word.canonicalWordId)] : [],
        shadowWordIds: shadow ? [...shadow.authenticTargets.map((item) => item.canonicalWordId),
          ...shadow.transfers.map((word) => word.canonicalWordId)] : [],
      }));
    }
  }
  emitCandidateReadinessDiagnostics(loaded.diagnostics, params.purpose);
  const selectable = requiredProfileKey
    ? {
        profiles: loaded.profiles.filter((profile) => profile.microSkillKey === requiredProfileKey),
        learningItems: loaded.learningItems.filter((item) => item.microSkillKey === requiredProfileKey),
      }
    : loaded;
  const selection = selectDynamicAffixWordLab(selectable);
  const fallbackProfileKey = requiredProfileKey ?? "dynamic_selector";
  if (!selection) {
    return {
      status: "not_ready",
      profileKey: fallbackProfileKey,
      reason: "profile_or_authentic_queue_not_ready",
    };
  }
  const compilerDecision = compileDynamicAffixWordLabDecision(selection, {
    sourceKind: "teaching_dictionary",
    purpose: params.purpose,
  });
  if (!compilerDecision.ok) {
    emitDynamicAffixCompilerDecision(compilerDecision, { purpose: params.purpose });
    return {
      status: "not_ready",
      profileKey: selection.profile.microSkillKey,
      reason: compilerDecision.blockerCode ?? "compiler_blocked",
    };
  }
  return {
    status: "ready",
    profileKey: selection.profile.microSkillKey,
    selection,
    payload: compilerDecision.payload,
    compilerDecision,
  };
}

export async function prepareDynamicAffixAssignment(
  params: WriterParams,
): Promise<PreparedDynamicAffixAssignment> {
  const profileKey = params.requiredProfileKey ? suffixRuntimeSkillForNewWork(params.requiredProfileKey) : "dynamic_selector";
  if (!ISO_DATE_ONLY.test(params.planDate)) {
    return {
      status: "not_ready",
      profileKey,
      planDate: params.planDate,
      assignmentId: null,
      existingProfileKey: null,
      itemCount: null,
      reason: "invalid_plan_date",
    };
  }
  const existingId = await getExistingAdleSessionPlanId({
    userClient: params.userClient,
    parentUserId: params.parentUserId,
    childId: params.childId,
    planDate: params.planDate,
    assignmentId: params.r6AppendAssignmentId,
  });
  if (existingId && existingId !== params.r6AppendAssignmentId) {
    const existingProfile = await existingProfileKey(params.serviceClient, existingId);
    return {
      status: !params.requiredProfileKey || existingProfile !== null && suffixRuntimeSkillForNewWork(existingProfile) === profileKey
        ? "existing"
        : "conflict",
      profileKey,
      planDate: params.planDate,
      assignmentId: existingId,
      existingProfileKey: existingProfile,
      itemCount: null,
      reason: !params.requiredProfileKey || existingProfile !== null && suffixRuntimeSkillForNewWork(existingProfile) === profileKey
        ? null
        : "date_has_another_adle_assignment",
    };
  }
  const preview = await previewDynamicAffixAssignment({ ...params, purpose: "writer" });
  if (preview.status !== "ready") {
    return {
      status: "not_ready",
      profileKey: preview.profileKey,
      planDate: params.planDate,
      assignmentId: null,
      existingProfileKey: null,
      itemCount: null,
      reason: preview.reason,
    };
  }
  const { facts } = await loadDailyPlanFacts(params.serviceClient, {
    childId: params.childId,
    today: params.planDate,
    wordReadMode: "scoped",
  });
  const plan = buildDynamicAffixAssignmentPlan({
    basePlan: composeDailyPlan(facts, params.planDate, params.r6SpecialistComposeOptions),
    selection: preview.selection,
    payload: preview.payload,
  });
  const planValidation = preview.compilerDecision.sharedLesson
    ? validateDynamicAffixAssignmentPlanAgainstSharedLesson({
        plan,
        payload: preview.payload,
        lesson: preview.compilerDecision.sharedLesson,
      })
    : { ok: true as const };
  const planBlockerCode = planValidation.ok ? undefined : planValidation.blockerCode;
  if (!canPersistDynamicAffixCompilerDecision(preview.compilerDecision, planBlockerCode)) {
    emitDynamicAffixCompilerDecision(preview.compilerDecision, {
      purpose: "writer",
      blockerCode: planBlockerCode ?? "assignment_plan_mismatch",
      parity: "mismatched",
    });
    return {
      status: "not_ready",
      profileKey: preview.profileKey,
      planDate: params.planDate,
      assignmentId: null,
      existingProfileKey: null,
      itemCount: null,
      reason: planBlockerCode ?? "assignment_plan_mismatch",
    };
  }
  emitDynamicAffixCompilerDecision(preview.compilerDecision, {
    purpose: "writer",
    ...(planBlockerCode ? { blockerCode: planBlockerCode, parity: "mismatched" as const } : {}),
  });
  return {
    status: "ready",
    profileKey: preview.profileKey,
    planDate: params.planDate,
    plan,
    itemCount: plan.partTwo.sections.flatMap((section) => section.items).length,
    selection: preview.selection,
    payload: preview.payload,
    compilerDecision: preview.compilerDecision,
  };
}

export async function persistPreparedDynamicAffixAssignment(params: WriterParams & {
  prepared: Extract<PreparedDynamicAffixAssignment, { status: "ready" }>;
}): Promise<DynamicAffixAssignmentResult> {
  let assignmentId: string | null;
  const persistence = await prepareComposedAdleDailyPlanPersistence({
    userClient: params.userClient,
    serviceClient: params.serviceClient,
    parentUserId: params.parentUserId,
    childId: params.childId,
    planDate: params.prepared.planDate,
    plan: params.prepared.plan,
    generationTrigger: params.generationTrigger,
  });
  if (persistence.action === "noop") {
    assignmentId = persistence.noopReason === "existing_active_plan"
      ? (await findAdleHeader(params.userClient, params.parentUserId, params.childId, params.prepared.planDate))?.id ?? null
      : null;
  } else {
    if (!persistence.header) throw new Error("persistDynamicAffixAssignment:specialist_snapshot:missing_header");
    const resolvedLesson = resolveDynamicAffixLessonAuthorityV3(params.prepared.payload);
    if (!resolvedLesson) throw new Error("persistDynamicAffixAssignment:specialist_snapshot:resolved_lesson_invalid");
    const snapshot = compileDynamicAffixSpecialistSnapshotV3({
      payload: resolvedLesson,
      selection: params.prepared.selection,
      compilerDecision: params.prepared.compilerDecision,
      header: persistence.header,
      items: persistence.items,
    });
    assignmentId = await persistSpecialistSnapshotV3(
      supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient),
      {
        parentUserId: params.parentUserId,
        childId: params.childId,
        planDate: params.prepared.planDate,
        header: persistence.header,
        items: persistence.items,
        intakes: persistence.learningItemIntakes,
        snapshot,
      },
    );
  }
  if (!assignmentId) {
    return {
      status: "not_ready",
      profileKey: params.prepared.profileKey,
      planDate: params.prepared.planDate,
      assignmentId: null,
      existingProfileKey: null,
      itemCount: null,
      reason: "persistence_returned_no_assignment",
    };
  }
  return {
    status: "created",
    profileKey: params.prepared.profileKey,
    planDate: params.prepared.planDate,
    assignmentId,
    existingProfileKey: null,
    itemCount: params.prepared.itemCount,
    reason: null,
  };
}

export async function createDynamicAffixAssignment(
  params: WriterParams,
): Promise<DynamicAffixAssignmentResult> {
  const prepared = await prepareDynamicAffixAssignment(params);
  if (prepared.status !== "ready") return prepared;
  return persistPreparedDynamicAffixAssignment({ ...params, prepared });
}
