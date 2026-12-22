import "server-only";
import { legacyActivityState } from "./session-activity-completion";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getLondonPracticeDate } from "../practice-date";
import { ensureReviewAssignmentR6 } from "./review-v3/r6-generation";
import { ensureSpecialistStageR6 } from "./review-v3/r6-specialist-stage";
import { adleSessionHref } from "./parent-session-links";
import { ensureParentAdleTodayAssignment } from "./today-assignment-service";
import { readAllRows } from "../supabase/read-all";

export type ParentAdleSession = {
  assignmentId: string;
  assignmentDate: string;
  sessionNumber: number;
  state: "ready" | "completed" | "blocked" | "preparing" | "archived";
  stage: string;
  reviewComplete: boolean;
  reviewStage?: string | null;
  href: string;
  requestId: string | null;
};

export async function loadParentAdleSessions(input: {
  userClient: SupabaseClient;
  serviceClient: SupabaseClient;
  parentUserId: string;
  childIds: string[];
}): Promise<Map<string, ParentAdleSession[]>> {
  const result = new Map<string, ParentAdleSession[]>();
  if (!input.childIds.length) return result;
  const today = getLondonPracticeDate();
  const headers = await readAllRows<{
    id: string;
    child_id: string;
    assignment_date: string;
    session_number: number;
    status: string;
    archived_at: string | null;
    parent_session_request_id: string | null;
  }>(() =>
    input.userClient
      .from("daily_assignments")
      .select(
        "id,child_id,assignment_date,session_number,status,archived_at,parent_session_request_id",
      )
      .eq("parent_user_id", input.parentUserId)
      .in("child_id", input.childIds)
      .in("assignment_generation_source", [
        "adle_composer_v1",
        "adle_base_word_family_pilot_v1",
      ])
      .or(`status.neq.completed,assignment_date.eq.${today}`)
      .order("assignment_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id"),
  );
  if (headers.error) throw new Error("ADLE_SESSION_LIST_UNAVAILABLE");
  const ids = headers.data.map((row) => row.id);
  const orchestration = ids.length
    ? await readAllRows<{
        daily_assignment_id: string;
        major_stage: string;
        review_generation_status: string;
        blocker_code: string | null;
      }>(() =>
        input.serviceClient
          .from("adle_today_session_orchestrations")
          .select(
            "daily_assignment_id,major_stage,review_generation_status,blocker_code",
          )
          .eq("parent_user_id", input.parentUserId)
          .in("daily_assignment_id", ids)
          .order("daily_assignment_id"),
      )
    : { data: [], error: null };
  if (orchestration.error) throw new Error("ADLE_SESSION_STATES_UNAVAILABLE");
  const byId = new Map(
    orchestration.data.map((row) => [row.daily_assignment_id, row]),
  );
  const [activityResult, reviewResult] = ids.length ? await Promise.all([
    readAllRows<{ daily_assignment_id: string; status: string; metadata: { sectionKey?: string } | null }>(() => input.userClient
      .from("assignment_items").select("id,daily_assignment_id,status,metadata")
      .eq("parent_user_id", input.parentUserId).in("child_id", input.childIds).in("daily_assignment_id", ids).order("id")),
    readAllRows<{ daily_assignment_id: string; stage: string }>(() => input.serviceClient
      .from("adle_review_sessions").select("id,daily_assignment_id,stage")
      .eq("parent_user_id", input.parentUserId).in("child_id", input.childIds).in("daily_assignment_id", ids).order("id")),
  ]) : [{ data: [], error: null }, { data: [], error: null }];
  if (activityResult.error || reviewResult.error) throw new Error("ADLE_SESSION_PROGRESS_UNAVAILABLE");
  const reviewByAssignment = new Map(reviewResult.data.map(row => [row.daily_assignment_id, row.stage]));
  for (const h of headers.data) {
    const o = byId.get(h.id);
    const reviewStage = reviewByAssignment.get(h.id) ?? null;
    const legacyCompleted = !o && reviewStage === null && legacyActivityState(activityResult.data
      .filter(row => row.daily_assignment_id === h.id)
      .map(row => ({ status: row.status, sectionKey: row.metadata?.sectionKey ?? "" }))) === "completed";
    const stage = legacyCompleted ? "session_complete" :
      o?.major_stage ??
      (h.status === "completed" ? "session_complete" : "specialist_lesson");
    const state = h.archived_at ? "archived" :
      h.status === "completed" || stage === "session_complete"
        ? "completed"
        : stage === "blocked"
          ? "blocked"
          : stage === "specialist_generation"
            ? "preparing"
            : "ready";
    const group = result.get(h.child_id) ?? [];
    group.push({
      assignmentId: h.id,
      assignmentDate: h.assignment_date,
      sessionNumber: h.session_number,
      state,
      stage,
      reviewComplete: o?.review_generation_status === "completed",
      reviewStage,
      href: adleSessionHref(h.child_id, h.id),
      requestId: h.parent_session_request_id,
    });
    result.set(h.child_id, group);
  }
  return result;
}

export type GenerateParentSessionResult =
  | {
      outcome: "ready";
      assignmentId: string;
      href: string;
      assignmentDate: string;
      sessionNumber: number;
    }
  | { outcome: "blocked"; message: string };

export async function generateParentAdleSession(input: {
  userClient: SupabaseClient;
  serviceClient: SupabaseClient;
  parentUserId: string;
  childId: string;
  requestId: string;
}): Promise<GenerateParentSessionResult> {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input.requestId,
    )
  )
    throw new Error("ADLE_PARENT_REQUEST_INVALID");
  const owned = await input.userClient
    .from("children")
    .select("id")
    .eq("id", input.childId)
    .eq("parent_user_id", input.parentUserId)
    .eq("is_archived", false)
    .maybeSingle();
  if (owned.error || !owned.data)
    throw new Error("ADLE_PARENT_SESSION_NOT_AUTHORISED");
  const rollout = await input.serviceClient
    .from("adle_review_r6_child_rollouts")
    .select("rollout_state")
    .eq("child_id", input.childId)
    .maybeSingle();
  if (rollout.error) throw new Error("ADLE_PARENT_ROLLOUT_UNAVAILABLE");
  // Keep children outside the unified-session rollout on their approved path.
  if (!rollout.data || rollout.data.rollout_state === "inactive") {
    const legacy = await ensureParentAdleTodayAssignment(input);
    if (legacy.outcome !== "ready" && legacy.outcome !== "completed")
      return {
        outcome: "blocked",
        message:
          "No approved lesson is ready yet. Your saved sessions remain available.",
      };
    const header = await input.userClient
      .from("daily_assignments")
      .select("assignment_date,session_number")
      .eq("id", legacy.assignmentId)
      .eq("parent_user_id", input.parentUserId)
      .eq("child_id", input.childId)
      .single();
    if (header.error) throw new Error("ADLE_PARENT_SESSION_UNAVAILABLE");
    return {
      outcome: "ready",
      assignmentId: legacy.assignmentId,
      href: adleSessionHref(input.childId, legacy.assignmentId),
      assignmentDate: header.data.assignment_date,
      sessionNumber: header.data.session_number,
    };
  }
  if (rollout.data.rollout_state !== "active")
    return {
      outcome: "blocked",
      message:
        "New session preparation is paused for a parent check. Your saved sessions remain available.",
    };
  const claim = await input.serviceClient.rpc("claim_parent_adle_session", {
    p_request_id: input.requestId,
    p_parent_user_id: input.parentUserId,
    p_child_id: input.childId,
  });
  if (claim.error || !claim.data)
    throw new Error("ADLE_PARENT_REQUEST_UNAVAILABLE");
  const slot = claim.data as {
    assignmentId: string;
    assignmentDate: string;
    sessionNumber: number;
  };
  let existing = await input.userClient
    .from("daily_assignments")
    .select("id,compiled_lesson_snapshot")
    .eq("id", slot.assignmentId)
    .eq("parent_user_id", input.parentUserId)
    .eq("child_id", input.childId)
    .maybeSingle();
  if (existing.error) throw new Error("ADLE_PARENT_SESSION_UNAVAILABLE");
  if (!existing.data) {
    const review = await ensureReviewAssignmentR6({
      client: input.serviceClient,
      parentUserId: input.parentUserId,
      childId: input.childId,
      assignmentDate: slot.assignmentDate,
      parentRequest: {
        requestId: input.requestId,
        assignmentId: slot.assignmentId,
      },
    });
    if (review.outcome === "blocked")
      return {
        outcome: "blocked",
        message:
          "This session could not be prepared safely. Your saved sessions are still available. Try preparation again.",
      };
    if (review.outcome === "not_due") {
      const created = await input.serviceClient.rpc(
        "create_parent_adle_lesson_session",
        {
          p_request_id: input.requestId,
          p_parent_user_id: input.parentUserId,
          p_child_id: input.childId,
        },
      );
      if (created.error)
        throw new Error("ADLE_PARENT_LESSON_ALLOCATION_FAILED");
    }
    existing = await input.userClient
      .from("daily_assignments")
      .select("id,compiled_lesson_snapshot")
      .eq("id", slot.assignmentId)
      .eq("parent_user_id", input.parentUserId)
      .eq("child_id", input.childId)
      .maybeSingle();
    if (existing.error || !existing.data)
      throw new Error("ADLE_PARENT_SESSION_NOT_CREATED");
  }
  const stage = await input.serviceClient
    .from("adle_today_session_orchestrations")
    .select("major_stage,review_generation_status")
    .eq("daily_assignment_id", slot.assignmentId)
    .eq("parent_user_id", input.parentUserId)
    .eq("child_id", input.childId)
    .single();
  if (stage.error) throw new Error("ADLE_PARENT_STAGE_UNAVAILABLE");
  if (
    stage.data.major_stage === "specialist_generation" ||
    (stage.data.major_stage === "blocked" &&
      ["completed", "not_required"].includes(
        stage.data.review_generation_status,
      ))
  ) {
    const prepared = await ensureSpecialistStageR6({
      userClient: input.userClient,
      serviceClient: input.serviceClient,
      parentUserId: input.parentUserId,
      childId: input.childId,
      assignmentId: slot.assignmentId,
      assignmentDate: slot.assignmentDate,
    });
    if (prepared.outcome === "blocked")
      return {
        outcome: "blocked",
        message:
          "This session needs preparation before it can open. Your other sessions remain available. Retry preparation when ready.",
      };
  } else if (stage.data.major_stage === "blocked")
    return {
      outcome: "blocked",
      message:
        "This session needs a parent check. Your other sessions remain available.",
    };
  return {
    outcome: "ready",
    ...slot,
    href: adleSessionHref(input.childId, slot.assignmentId),
  };
}
