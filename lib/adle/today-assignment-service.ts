import {pluralSkillForRoute} from './plurals/definition';
import {preparePluralAssignment} from "./plurals/readiness-loader";
import {IRREGULAR_PAST_SKILL} from "./irregular-past/contracts";
import {prepareIrregularPastAssignment} from "./irregular-past/readiness-loader";
import {selectWithEdSoundsGroup} from "./ed-sounds/selection";
import {prepareEdSoundsAssignment} from "./ed-sounds/readiness-loader";
import type {EdSoundSkill} from "./ed-sounds/contracts";
import { prepareGreekRootAssignment } from "./loaders/greek-root-assignment-loader";
import { GREEK_ROOT_SKILL } from "./morphology/greek-root-canonical";
import { latinRootRouteSelectedForChild, prepareLatinRootAssignment } from "./loaders/latin-root-assignment-loader";
import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { buildScopedPath } from "@/lib/children";
import { getLondonPracticeDate } from "@/lib/practice-date";

import {
  ADLE_ASSIGNMENT_GENERATION_SOURCE,
  ADLE_DAILY_ASSIGNMENT_TITLE,
  planAssignmentPersistence,
  type ExistingAssignmentHeaderFact,
} from "./assignment-persistence";
import { baseWordFamilyDemandUnavailable, prepareWeakVowelFallbackAfterBaseWordBlock } from "./base-word-weak-vowel-fallback";
import { reconcilePendingContextualHandoffs } from "./contextual-handoff-reconciliation";
import { ADLE_CURRICULUM_ROUTE_REGISTRY } from "./curriculum-readiness/route-registry";
import { composeDailyPlan } from "./daily-assignment-composer";
import { authorCompleteGenericSnapshotV3 } from "./composable-lesson/generic-snapshot-v3-forward-authoring";
import { supabaseGenericSnapshotV3PersistencePort } from "./composable-lesson/generic-snapshot-v3-persistence";
import { compileAndPersistGuardedGenericSnapshotV3 } from "./composable-lesson/generic-snapshot-v3-writer";
import { loadDailyPlanFacts, loadGenericV3DictationForWords } from "./loaders/composer-facts-loader";
import {
  generateGuardedBaseWordFamilyPilot,
} from "./loaders/base-word-family-pilot-loader";
import {
  BASE_WORD_FAMILY_ASSIGNMENT_SOURCE,
  BASE_WORD_FAMILY_ASSIGNMENT_TITLE,
} from "./morphology/base-word-family-pilot-plan";
import { isBaseWordFamilyPilotEnabledForChild } from "./morphology/base-word-family-pilot-access";
import {
  createDynamicAffixAssignment,
} from "./morphology/dynamic-affix-assignment-writer";
import {
  createDynamicPrefixAssignment,
  type DynamicPrefixQaProfileKey,
} from "./morphology/dynamic-prefix-assignment-writer";
import { isDynamicPrefixRouteEnabled } from "./morphology/dynamic-prefix-route-gate";
import { isDynamicSuffixRouteEnabled } from "./morphology/dynamic-suffix-route-gate";
import { generateGuardedCompoundWordAssignment } from "./loaders/compound-word-assignment-loader";
import { COMPOUND_WORD_MICRO_SKILL_KEYS } from "./morphology/compound-word-structure-v2";
import type { IsoDate } from "./review-scheduler";
import { ensureReviewAssignmentR6 } from "./review-v3/r6-generation";
import { adoptSpecialistOnlySessionR6, loadAdleTodaySessionR6 } from "./review-v3/r6-persistence";
import { prepareComparativeAssignment } from "./inflection/readiness-loader";
import type { ComparativeMicroSkill } from "./inflection/contracts";
import { prepareIngAssignment } from "./ing/readiness-loader";
import { homophoneRouteSelectedForChild, prepareHomophoneAssignment } from "./homophone/readiness-loader";
import { contextualHomophoneRouteSelectedForChild, prepareContextualHomophoneAssignment,
  persistContextualHomophoneAssignment } from "./homophone/convergence-readiness-loader";
import { weakVowelRouteSelectedForChild } from "./weak-vowel/readiness-loader";
import { prepareWeakVowelAssignment } from "./weak-vowel/assignment-writer";
import type { IngMicroSkill } from "./ing/contracts";
import { persistSpecialistSnapshotV3, supabaseSpecialistSnapshotV3PersistencePort } from "./composable-lesson/specialist-snapshot-v3-persistence";

type Client = SupabaseClient;

type RecognizedHeader = {
  id: string;
  child_id: string;
  title: string | null;
  assignment_generation_source: string | null;
};

type AssignmentItemStatus = {
  daily_assignment_id: string;
  status: string;
};

export type ParentAdleTodayState = "empty" | "ready" | "completed" | "error";

export type ParentAdleTodayStatus = {
  childId: string;
  practiceDate: string;
  state: ParentAdleTodayState;
  assignmentId: string | null;
  href: string | null;
};

export type EnsureParentAdleTodayResult =
  | { outcome: "ready"; assignmentId: string; href: string; reused: boolean }
  | { outcome: "completed"; assignmentId: string; href: string }
  | { outcome: "no_eligible"; blockerCode: string }
  | { outcome: "rejected" }
  | { outcome: "failed"; blockerCode: string };

export function isRecognizedAdleTodayHeader(row: RecognizedHeader): boolean {
  return (
    row.title === ADLE_DAILY_ASSIGNMENT_TITLE
    && row.assignment_generation_source === ADLE_ASSIGNMENT_GENERATION_SOURCE
  ) || (
    row.title === BASE_WORD_FAMILY_ASSIGNMENT_TITLE
    && row.assignment_generation_source === BASE_WORD_FAMILY_ASSIGNMENT_SOURCE
  );
}

export function resolveParentManualAdleRoute(microSkillKey: string): string | null {
  return ADLE_CURRICULUM_ROUTE_REGISTRY.find((candidate) =>
    candidate.implementationState === "registered"
    && candidate.newAssignmentCapable
    && candidate.routeId !== "generic_composer"
    && candidate.routeId !== "homophone_word_lab" // child-scoped activation selects this route separately
    && candidate.routeId !== "latin_root_word_lab"
    && candidate.routeId !== "greek_root_word_lab"
    && candidate.routeId !== "weak_vowel_word_lab" // child-scoped activation selects this route separately
    && candidate.supportedMicroSkillKeys.includes(microSkillKey),
  )?.routeId ?? null;
}

export function deriveParentAdleTodayState(
  itemStatuses: readonly string[],
): "ready" | "completed" | "error" {
  if (itemStatuses.length === 0) return "error";
  return itemStatuses.every((status) => status === "completed") ? "completed" : "ready";
}

function learnerHref(childId: string): string {
  return buildScopedPath("/learn/week/adle", childId, "child");
}

function emptyStatus(childId: string, practiceDate: string): ParentAdleTodayStatus {
  return {
    childId,
    practiceDate,
    state: "empty",
    assignmentId: null,
    href: null,
  };
}

export async function loadParentAdleTodayStatuses(params: {
  userClient: Client;
  parentUserId: string;
  childIds: readonly string[];
  now?: Date;
}): Promise<ParentAdleTodayStatus[]> {
  const practiceDate = getLondonPracticeDate(params.now);
  const uniqueChildIds = [...new Set(params.childIds)];
  if (uniqueChildIds.length === 0) return [];

  const { data: headerData, error: headerError } = await params.userClient
    .from("daily_assignments")
    .select("id, child_id, title, assignment_generation_source")
    .eq("parent_user_id", params.parentUserId)
    .eq("assignment_date", practiceDate)
    .in("child_id", uniqueChildIds);
  if (headerError) {
    throw new Error(`loadParentAdleTodayStatuses:headers: ${headerError.message}`);
  }

  const recognized = ((headerData ?? []) as RecognizedHeader[]).filter(isRecognizedAdleTodayHeader);
  const headersByChild = new Map<string, RecognizedHeader[]>();
  for (const header of recognized) {
    const rows = headersByChild.get(header.child_id) ?? [];
    rows.push(header);
    headersByChild.set(header.child_id, rows);
  }

  const assignmentIds = recognized.map((row) => row.id);
  const itemsByAssignment = new Map<string, AssignmentItemStatus[]>();
  if (assignmentIds.length > 0) {
    const { data: itemData, error: itemError } = await params.userClient
      .from("assignment_items")
      .select("daily_assignment_id, status")
      .eq("parent_user_id", params.parentUserId)
      .in("daily_assignment_id", assignmentIds);
    if (itemError) {
      throw new Error(`loadParentAdleTodayStatuses:items: ${itemError.message}`);
    }
    for (const item of (itemData ?? []) as AssignmentItemStatus[]) {
      const rows = itemsByAssignment.get(item.daily_assignment_id) ?? [];
      rows.push(item);
      itemsByAssignment.set(item.daily_assignment_id, rows);
    }
  }

  return uniqueChildIds.map((childId) => {
    const headers = headersByChild.get(childId) ?? [];
    if (headers.length === 0) return emptyStatus(childId, practiceDate);
    if (headers.length > 1) {
      return {
        childId,
        practiceDate,
        state: "error",
        assignmentId: null,
        href: null,
      };
    }
    const assignmentId = headers[0].id;
    const items = itemsByAssignment.get(assignmentId) ?? [];
    if (items.length === 0) {
      return {
        childId,
        practiceDate,
        state: "error",
        assignmentId,
        href: learnerHref(childId),
      };
    }
    return {
      childId,
      practiceDate,
      state: deriveParentAdleTodayState(items.map((item) => item.status)),
      assignmentId,
      href: learnerHref(childId),
    };
  });
}

async function loadOneStatus(params: {
  userClient: Client;
  parentUserId: string;
  childId: string;
  now?: Date;
}): Promise<ParentAdleTodayStatus> {
  const [status] = await loadParentAdleTodayStatuses({
    ...params,
    childIds: [params.childId],
  });
  return status;
}

type ExistingAdleTodayResult = Extract<
  EnsureParentAdleTodayResult,
  { outcome: "ready" | "completed" }
>;

function statusResult(
  status: ParentAdleTodayStatus,
  reused: boolean,
): ExistingAdleTodayResult | null {
  if (!status.assignmentId || !status.href) return null;
  if (status.state === "completed") {
    return { outcome: "completed", assignmentId: status.assignmentId, href: status.href };
  }
  if (status.state === "ready") {
    return {
      outcome: "ready",
      assignmentId: status.assignmentId,
      href: status.href,
      reused,
    };
  }
  return null;
}

function emitGenerationEvent(params: {
  parentUserId: string;
  childId: string;
  practiceDate: string;
  outcome: EnsureParentAdleTodayResult["outcome"];
  routeId?: string;
  blockerCode?: string;
  snapshotSchemaVersion?: number;
  sourceFingerprint?: string;
}): void {
  console.info(JSON.stringify({
    event: "adle_parent_manual_generation",
    subjectRef: createHash("sha256").update(`${params.parentUserId}:${params.childId}`).digest("hex").slice(0, 16),
    practiceDate: params.practiceDate,
    outcome: params.outcome,
    routeId: params.routeId ?? null,
    blockerCode: params.blockerCode ?? null,
    snapshotSchemaVersion: params.snapshotSchemaVersion ?? null,
    sourceFingerprint: params.sourceFingerprint?.slice(0, 16) ?? null,
    deploymentSha: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null,
    environment: process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT
      ?? process.env.VERCEL_ENV
      ?? process.env.NODE_ENV
      ?? "unknown",
  }));
}

export async function ensureParentAdleTodayAssignment(params: {
  userClient: Client;
  serviceClient: Client;
  parentUserId: string;
  childId: string;
  now?: Date;
}): Promise<EnsureParentAdleTodayResult> {
  const practiceDate = getLondonPracticeDate(params.now);
  const { data: child, error: childError } = await params.userClient
    .from("children")
    .select("id")
    .eq("id", params.childId)
    .eq("parent_user_id", params.parentUserId)
    .eq("is_archived", false)
    .maybeSingle();
  if (childError || !child) {
    emitGenerationEvent({
      parentUserId: params.parentUserId,
      childId: params.childId,
      practiceDate,
      outcome: "rejected",
      blockerCode: childError ? "ownership_read_failed" : "child_not_owned_or_inactive",
    });
    return { outcome: "rejected" };
  }

  // Resume an older Review-first session through its specialist stage before
  // considering a new Review. A completed Review can still have an unfinished
  // lesson, so checking only adle_review_sessions.completed_at misses it.
  try {
    const unfinished = await loadAdleTodaySessionR6({
      client: params.serviceClient,
      parentUserId: params.parentUserId,
      childId: params.childId,
      assignmentDate: practiceDate,
    });
    if (unfinished && unfinished.majorStage !== "session_complete") {
      if (!unfinished.assignmentId) {
        const blockerCode = unfinished.blockerCode ?? "adle_unfinished_session_conflict";
        emitGenerationEvent({ parentUserId: params.parentUserId, childId: params.childId,
          practiceDate, outcome: "failed", blockerCode });
        return { outcome: "failed", blockerCode };
      }
      const result = { outcome: "ready" as const, assignmentId: unfinished.assignmentId,
        href: learnerHref(params.childId), reused: true };
      emitGenerationEvent({ parentUserId: params.parentUserId, childId: params.childId,
        practiceDate, outcome: "ready", routeId: "existing_r6_session" });
      return result;
    }
  } catch (error) {
    const blockerCode = error instanceof Error ? error.message.slice(0, 240)
      : "adle_unfinished_session_read_failed";
    emitGenerationEvent({ parentUserId: params.parentUserId, childId: params.childId,
      practiceDate, outcome: "failed", blockerCode });
    return { outcome: "failed", blockerCode };
  }

  // R6 precedence is deliberately ahead of the same-day specialist header
  // lookup. An older incomplete Review must resume before a new/unstarted
  // lesson, and a Review-only day must not depend on specialist eligibility.
  try {
    const review = await ensureReviewAssignmentR6({
      client: params.serviceClient,
      parentUserId: params.parentUserId,
      childId: params.childId,
      assignmentDate: practiceDate,
    });
    if (review.outcome === "created" || review.outcome === "reused_incomplete") {
      const result = {
        outcome: "ready" as const,
        assignmentId: review.assignmentId,
        href: learnerHref(params.childId),
        reused: review.outcome === "reused_incomplete",
      };
      emitGenerationEvent({
        parentUserId: params.parentUserId,
        childId: params.childId,
        practiceDate,
        outcome: result.outcome,
        routeId: "review_writing_challenge_v3",
      });
      return result;
    }
    if (review.outcome === "blocked") {
      emitGenerationEvent({
        parentUserId: params.parentUserId,
        childId: params.childId,
        practiceDate,
        outcome: "failed",
        routeId: "review_writing_challenge_v3",
        blockerCode: review.blockerCode,
      });
      return { outcome: "failed", blockerCode: review.blockerCode };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "review_r6_generation_failed";
    // A pre-R6 schema is a compatibility state, not an activation request.
    // All other active-scope Review failures fail closed instead of silently
    // skipping due Review and generating a specialist lesson.
    if (!message.includes("adle_review_r6_child_rollouts")) {
      return { outcome: "failed", blockerCode: message.slice(0, 240) };
    }
  }

  const existing = statusResult(await loadOneStatus({
    userClient: params.userClient,
    parentUserId: params.parentUserId,
    childId: params.childId,
    now: params.now,
  }), true);
  if (existing) {
    await adoptSpecialistOnlySessionR6({
      client: params.serviceClient,
      assignmentId: existing.assignmentId,
    });
    emitGenerationEvent({
      parentUserId: params.parentUserId,
      childId: params.childId,
      practiceDate,
      outcome: existing.outcome,
    });
    return existing;
  }

  let routeId: string | undefined;
  try {
    const handoffs = await reconcilePendingContextualHandoffs({
      serviceClient: params.serviceClient,
      childId: params.childId,
      limit: 999,
    });
    if (handoffs.hasMore) {
      throw new Error("contextual_handoff_child_sweep_incomplete");
    }
    const { facts, wordStates } = await loadDailyPlanFacts(params.serviceClient, {
      childId: params.childId,
      today: practiceDate as IsoDate,
      wordReadMode: "scoped",
    });
    const selectionFacts = {
      learningItems: facts.learningItems.filter((item) => item.childId === params.childId),
      skillFamilyKeyBySkill: facts.skillFamilyKeyBySkill,
      prerequisiteKeysBySkill: facts.prerequisiteKeysBySkill,
      notYetSecureSkillKeys: facts.notYetSecureSkillKeys,
      frequencyBandByWordId: facts.frequencyBandByWordId,
      previousLessonFamilyKey: facts.previousLessonFamilyKey,
      homophoneThresholdMetSkillKeys: facts.homophoneThresholdMetSkillKeys,
    };
    const selection = selectWithEdSoundsGroup(selectionFacts);
    if (!selection.microSkillKey) {
      const result = {
        outcome: "no_eligible" as const,
        blockerCode: selection.skipReason ?? "no_selected_micro_skill",
      };
      emitGenerationEvent({
        parentUserId: params.parentUserId,
        childId: params.childId,
        practiceDate,
        outcome: result.outcome,
        blockerCode: result.blockerCode,
      });
      return result;
    }

    const environmentKey = process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT === "staging" ? "staging"
      : process.env.NODE_ENV === "production" ? "production" : "local";
    // Reserve the selected Greek demand for its native admission boundary.
    // An inactive or unready pilot must not become the old generic lesson.
    routeId = selection.sharedRouteId ?? (selection.microSkillKey === GREEK_ROOT_SKILL ? "greek_root_word_lab"
      : await latinRootRouteSelectedForChild({ client: params.serviceClient, childId: params.childId, microSkillKey: selection.microSkillKey, environmentKey }) ? "latin_root_word_lab"
      : await contextualHomophoneRouteSelectedForChild({ client: params.serviceClient, childId: params.childId,
      microSkillKey: selection.microSkillKey, environmentKey }) ? "homophone_contextual_choice"
      : await weakVowelRouteSelectedForChild({ client: params.serviceClient, childId: params.childId,
      microSkillKey: selection.microSkillKey, environmentKey }) ? "weak_vowel_word_lab"
      : await homophoneRouteSelectedForChild({ client: params.serviceClient, childId: params.childId,
        microSkillKey: selection.microSkillKey, environmentKey }) ? "homophone_word_lab"
        : resolveParentManualAdleRoute(selection.microSkillKey) ?? undefined);
    if (!routeId) {
      const composed = composeDailyPlan(facts, practiceDate as IsoDate);
      const genericFacts = {
        ...facts,
        genericV3Dictation: await loadGenericV3DictationForWords(
          params.serviceClient,
          composed.partTwo.lessonWords.map((word) => word.canonicalWordId),
        ),
      };
      const authored = authorCompleteGenericSnapshotV3(
        genericFacts,
        composed,
      );
      if (!authored.ok) {
        const result = { outcome: "no_eligible" as const, blockerCode: authored.blockerCode };
        emitGenerationEvent({
          parentUserId: params.parentUserId,
          childId: params.childId,
          practiceDate,
          outcome: result.outcome,
          routeId: "generic_composer",
          blockerCode: result.blockerCode,
        });
        return result;
      }
      const { data: existingHeadersData, error: existingHeadersError } = await params.userClient
        .from("daily_assignments")
        .select("child_id, assignment_date, title, status")
        .eq("parent_user_id", params.parentUserId)
        .eq("child_id", params.childId)
        .eq("assignment_date", practiceDate);
      if (existingHeadersError) throw new Error(`generic_v3_existing_headers:${existingHeadersError.message}`);
      const existingHeaders = ((existingHeadersData ?? []) as Array<{
        child_id: string; assignment_date: IsoDate; title: string; status: string;
      }>).map((row): ExistingAssignmentHeaderFact => ({
        childId: row.child_id,
        assignmentDate: row.assignment_date,
        title: row.title,
        status: row.status,
      }));
      const persistence = planAssignmentPersistence(authored.plan, {
        parentUserId: params.parentUserId,
        existingHeaders,
        generationTrigger: "parent_manual",
      });
      if (persistence.action !== "insert" || !persistence.header) {
        const result = { outcome: "no_eligible" as const, blockerCode: `generic_v3_${persistence.noopReason ?? "no_persistence_plan"}` };
        emitGenerationEvent({
          parentUserId: params.parentUserId, childId: params.childId, practiceDate,
          outcome: result.outcome, routeId: "generic_composer", blockerCode: result.blockerCode,
        });
        return result;
      }
      const persistedV3 = await compileAndPersistGuardedGenericSnapshotV3({
        compiler: {
          facts: genericFacts,
          plan: authored.plan,
          persistence: persistence as typeof persistence & { action: "insert"; header: NonNullable<typeof persistence.header> },
        },
        port: supabaseGenericSnapshotV3PersistencePort(params.serviceClient),
      });
      const status = statusResult(await loadOneStatus({
        userClient: params.userClient,
        parentUserId: params.parentUserId,
        childId: params.childId,
        now: params.now,
      }), false);
      if (status) {
        await adoptSpecialistOnlySessionR6({
          client: params.serviceClient,
          assignmentId: status.assignmentId,
        });
        emitGenerationEvent({
          parentUserId: params.parentUserId, childId: params.childId, practiceDate,
          outcome: status.outcome, routeId: "generic_composer",
          snapshotSchemaVersion: 3,
          sourceFingerprint: persistedV3.sourceFingerprint,
        });
        return status;
      }
      const result = { outcome: "failed" as const, blockerCode: "generic_v3_persisted_assignment_not_readable" };
      emitGenerationEvent({
        parentUserId: params.parentUserId,
        childId: params.childId,
        practiceDate,
        outcome: result.outcome,
        routeId: "generic_composer",
        blockerCode: result.blockerCode,
      });
      return result;
    }

    const allowStagingProfiles =
      process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT === "staging";
    let generatedAssignmentId: string | null = null;
    let blockerCode: string | null = null;
    if (routeId === "homophone_contextual_choice") {
      const prepared = await prepareContextualHomophoneAssignment({ client: params.serviceClient,
        childId: params.childId, parentUserId: params.parentUserId, date: practiceDate,
        microSkillKey: selection.microSkillKey, learningItems: facts.learningItems,
        wordStates, environmentKey });
      if (prepared.status !== "ready") blockerCode = prepared.reason;
      else generatedAssignmentId = await persistContextualHomophoneAssignment({ client: params.serviceClient,
        parentUserId: params.parentUserId, childId: params.childId, date: practiceDate, prepared });
    } else if (routeId === "greek_root_word_lab") {
      const prepared = await prepareGreekRootAssignment({ client: params.serviceClient,
        childId: params.childId, parentUserId: params.parentUserId, date: practiceDate,
        microSkillKey: selection.microSkillKey, learningItems: facts.learningItems, environmentKey });
      if (prepared.status !== "ready") blockerCode = prepared.reason;
      else generatedAssignmentId = await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient), {
        parentUserId: params.parentUserId, childId: params.childId, planDate: practiceDate,
        header: prepared.header, items: prepared.items, snapshot: prepared.snapshot, intakes: [] });
    } else if (routeId === "latin_root_word_lab") {
      const prepared = await prepareLatinRootAssignment({ client: params.serviceClient,
        childId: params.childId, parentUserId: params.parentUserId, date: practiceDate,
        microSkillKey: selection.microSkillKey, learningItems: facts.learningItems, environmentKey });
      if (prepared.status !== "ready") blockerCode = prepared.reason;
      else generatedAssignmentId = await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient), {
        parentUserId: params.parentUserId, childId: params.childId, planDate: practiceDate,
        header: prepared.header, items: prepared.items, snapshot: prepared.snapshot, intakes: [] });
    } else if (routeId === "weak_vowel_word_lab") {
      const prepared = await prepareWeakVowelAssignment({ client: params.serviceClient,
        childId: params.childId, parentUserId: params.parentUserId, date: practiceDate,
        microSkillKey: selection.microSkillKey, facts, environmentKey });
      if (prepared.status !== "ready") blockerCode = prepared.reason;
      else generatedAssignmentId = await persistSpecialistSnapshotV3(
        supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient), {
          parentUserId: params.parentUserId, childId: params.childId, planDate: practiceDate,
          header: prepared.header, items: prepared.items, snapshot: prepared.snapshot, intakes: [],
        });
    } else if (routeId === "homophone_word_lab") {
      const prepared = await prepareHomophoneAssignment({ client: params.serviceClient, childId: params.childId, parentUserId: params.parentUserId,
        date: practiceDate, microSkillKey: selection.microSkillKey, learningItems: facts.learningItems,
        environmentKey: allowStagingProfiles ? "staging" : process.env.NODE_ENV === "production" ? "production" : "local" });
      if (prepared.status !== "ready") blockerCode = prepared.reason;
      else generatedAssignmentId = await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient), {
        parentUserId: params.parentUserId, childId: params.childId, planDate: practiceDate,
        header: prepared.header, items: prepared.items, snapshot: prepared.snapshot, intakes: [] });
    } else if (pluralSkillForRoute(routeId)) {
      const prepared=await preparePluralAssignment({client:params.serviceClient,childId:params.childId,parentUserId:params.parentUserId,date:practiceDate,microSkillKey:pluralSkillForRoute(routeId)!,learningItems:facts.learningItems,environmentKey,allowOneWordBackup:true});
      if(prepared.status!=="ready")blockerCode=prepared.reason;
      else generatedAssignmentId=await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient),{parentUserId:params.parentUserId,childId:params.childId,planDate:practiceDate,header:prepared.header,items:prepared.items,snapshot:prepared.snapshot,intakes:[]});
    } else if (routeId === "irregular_past_word_lab") {
      const prepared=await prepareIrregularPastAssignment({client:params.serviceClient,childId:params.childId,parentUserId:params.parentUserId,date:practiceDate,microSkillKey:IRREGULAR_PAST_SKILL,learningItems:facts.learningItems,environmentKey,allowOneWordBackup:true});
      if(prepared.status!=="ready")blockerCode=prepared.reason;
      else generatedAssignmentId=await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient),{parentUserId:params.parentUserId,childId:params.childId,planDate:practiceDate,header:prepared.header,items:prepared.items,snapshot:prepared.snapshot,intakes:[]});
    } else if (routeId === "ed_ending_sounds_word_lab") {
      const prepared=await prepareEdSoundsAssignment({client:params.serviceClient,childId:params.childId,parentUserId:params.parentUserId,date:practiceDate,microSkillKey:selection.microSkillKey as EdSoundSkill,learningItems:facts.learningItems,environmentKey,allowOneWordBackup:selection.sharedWordBackup});
      if(prepared.status!=="ready")blockerCode=prepared.reason;
      else generatedAssignmentId=await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient),{parentUserId:params.parentUserId,childId:params.childId,planDate:practiceDate,header:prepared.header,items:prepared.items,snapshot:prepared.snapshot,intakes:[]});
    } else if (routeId === "ing_endings_word_lab") {
      const prepared = await prepareIngAssignment({ client: params.serviceClient, childId: params.childId, parentUserId: params.parentUserId, date: practiceDate,
        microSkillKey: selection.microSkillKey as IngMicroSkill, learningItems: facts.learningItems,
        environmentKey: allowStagingProfiles ? "staging" : process.env.NODE_ENV === "production" ? "production" : "local" });
      if (prepared.status !== "ready") blockerCode = prepared.reason;
      else generatedAssignmentId = await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient), { parentUserId: params.parentUserId, childId: params.childId, planDate: practiceDate,
        header: prepared.header, items: prepared.items, snapshot: prepared.snapshot, intakes: [] });
    } else if (routeId === "comparative_superlative_word_lab") {
      const prepared = await prepareComparativeAssignment({ client: params.serviceClient, childId: params.childId, parentUserId: params.parentUserId, date: practiceDate,
        microSkillKey: selection.microSkillKey as ComparativeMicroSkill, learningItems: facts.learningItems,
        environmentKey: allowStagingProfiles ? "staging" : process.env.NODE_ENV === "production" ? "production" : "local" });
      if (prepared.status !== "ready") blockerCode = prepared.reason;
      else generatedAssignmentId = await persistSpecialistSnapshotV3(supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient), { parentUserId: params.parentUserId, childId: params.childId, planDate: practiceDate,
        header: prepared.header, items: prepared.items, snapshot: prepared.snapshot, intakes: [] });
    } else if (routeId === "dynamic_prefix_word_lab") {
      if (!isDynamicPrefixRouteEnabled()) blockerCode = "route_disabled";
      else {
        const result = await createDynamicPrefixAssignment({
          userClient: params.userClient,
          serviceClient: params.serviceClient,
          parentUserId: params.parentUserId,
          childId: params.childId,
          planDate: practiceDate,
          requiredProfileKey: selection.microSkillKey as DynamicPrefixQaProfileKey,
          allowStagingProfiles,
          generationTrigger: "parent_manual",
        });
        generatedAssignmentId = result.assignmentId;
        blockerCode = result.status === "not_ready" || result.status === "conflict"
          ? result.reason ?? result.status
          : null;
      }
    } else if (routeId === "dynamic_affix_word_lab") {
      if (!isDynamicSuffixRouteEnabled()) blockerCode = "route_disabled";
      else {
        const result = await createDynamicAffixAssignment({
          userClient: params.userClient,
          serviceClient: params.serviceClient,
          parentUserId: params.parentUserId,
          childId: params.childId,
          planDate: practiceDate,
          requiredProfileKey: selection.microSkillKey,
          allowStagingProfiles,
          generationTrigger: "parent_manual",
        });
        generatedAssignmentId = result.assignmentId;
        blockerCode = result.status === "not_ready" || result.status === "conflict"
          ? result.reason ?? result.status
          : null;
      }
    } else if (routeId === "base_word_lab") {
      if (!isBaseWordFamilyPilotEnabledForChild(params.childId)) blockerCode = "route_disabled";
      else {
        const result = await generateGuardedBaseWordFamilyPilot({
          client: params.serviceClient,
          parentUserId: params.parentUserId,
          childId: params.childId,
          planDate: practiceDate,
          requiredMicroSkillKey: selection.microSkillKey,
          generationTrigger: "parent_manual",
        });
        generatedAssignmentId = result.assignmentId;
        blockerCode = result.readinessReason;
        if (!generatedAssignmentId && baseWordFamilyDemandUnavailable(blockerCode)) {
          const fallback = await prepareWeakVowelFallbackAfterBaseWordBlock({
            client: params.serviceClient, childId: params.childId, parentUserId: params.parentUserId,
            date: practiceDate as IsoDate, blockedMicroSkillKey: selection.microSkillKey,
            selectionFacts, facts, environmentKey,
          });
          if (fallback) {
            generatedAssignmentId = await persistSpecialistSnapshotV3(
              supabaseSpecialistSnapshotV3PersistencePort(params.serviceClient), {
                parentUserId: params.parentUserId, childId: params.childId, planDate: practiceDate,
                header: fallback.header, items: fallback.items, snapshot: fallback.snapshot, intakes: [],
              });
            routeId = "weak_vowel_word_lab";
            blockerCode = null;
          }
        }
      }
    } else if (routeId === "compound_word_lab") {
      if (!COMPOUND_WORD_MICRO_SKILL_KEYS.includes(
        selection.microSkillKey as (typeof COMPOUND_WORD_MICRO_SKILL_KEYS)[number],
      )) blockerCode = "unsupported_compound_word_micro_skill";
      else {
        const result = await generateGuardedCompoundWordAssignment({
          userClient: params.userClient,
          serviceClient: params.serviceClient,
          parentUserId: params.parentUserId,
          childId: params.childId,
          planDate: practiceDate,
          microSkillKey: selection.microSkillKey as (typeof COMPOUND_WORD_MICRO_SKILL_KEYS)[number],
          generationTrigger: "parent_manual",
        });
        generatedAssignmentId = result.assignmentId;
        blockerCode = result.readinessReason;
      }
    } else {
      blockerCode = "route_not_supported_by_parent_generator";
    }

    const status = statusResult(await loadOneStatus({
      userClient: params.userClient,
      parentUserId: params.parentUserId,
      childId: params.childId,
      now: params.now,
    }), generatedAssignmentId === null);
    if (status) {
      await adoptSpecialistOnlySessionR6({
        client: params.serviceClient,
        assignmentId: status.assignmentId,
      });
      emitGenerationEvent({
        parentUserId: params.parentUserId,
        childId: params.childId,
        practiceDate,
        outcome: status.outcome,
        routeId,
      });
      return status;
    }
    const result = {
      outcome: "no_eligible" as const,
      blockerCode: blockerCode ?? "route_returned_no_assignment",
    };
    emitGenerationEvent({
      parentUserId: params.parentUserId,
      childId: params.childId,
      practiceDate,
      outcome: result.outcome,
      routeId,
      blockerCode: result.blockerCode,
    });
    return result;
  } catch (error) {
    // A concurrent request may have won the database uniqueness race.
    try {
      const winner = statusResult(await loadOneStatus({
        userClient: params.userClient,
        parentUserId: params.parentUserId,
        childId: params.childId,
        now: params.now,
      }), true);
      if (winner) {
        await adoptSpecialistOnlySessionR6({
          client: params.serviceClient,
          assignmentId: winner.assignmentId,
        });
        emitGenerationEvent({
          parentUserId: params.parentUserId,
          childId: params.childId,
          practiceDate,
          outcome: winner.outcome,
          routeId,
        });
        return winner;
      }
    } catch {
      // The original operational failure remains the useful signal.
    }
    const blockerCode = error instanceof Error && error.message
      ? error.message.slice(0, 240)
      : "unknown_generation_failure";
    emitGenerationEvent({
      parentUserId: params.parentUserId,
      childId: params.childId,
      practiceDate,
      outcome: "failed",
      routeId,
      blockerCode,
    });
    return { outcome: "failed", blockerCode };
  }
}

/** R6 public orchestration boundary. The historical export remains available
 * for compatibility, while new callers use the session-level name. */
export const ensureTodayAdleSession = ensureParentAdleTodayAssignment;
