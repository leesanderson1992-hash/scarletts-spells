"use server";
import {isPluralSnapshotV3,validatePluralSnapshotV3} from "@/lib/adle/plurals/snapshot";
import {nativePluralActivityLesson} from "@/lib/adle/plurals/native-lesson";
import {pluralProgressTransitionValid} from "@/lib/adle/plurals/progress";
import {pluralDefinition} from "@/lib/adle/plurals/definition";
import {isIrregularPastSnapshotV3,validateIrregularPastSnapshotV3} from "@/lib/adle/irregular-past/snapshot";
import {pastProgressTransitionValid} from "@/lib/adle/irregular-past/progress";

import { persistSpecialistCheckpoint } from "@/lib/adle/review-v3/specialist-checkpoint-persistence";

import { isLatinRootSnapshotV3, validateLatinRootSnapshotV3 } from "@/lib/adle/morphology/latin-root-snapshot";
import { latinRootProgressTransitionValid } from "@/lib/adle/morphology/latin-root-progress";

import { revalidatePath, updateTag } from "next/cache";
import { adleReviewWorkCacheTag } from "@/lib/adle/review-work/cache-tag";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { validateCompiledReviewSnapshotV3 } from "@/lib/adle/review-v3/snapshot-validator";
import { after } from "next/server";
import { recoverAdleReviewContextJobs } from "@/lib/writing-engine/whole-writing/adle-review-context-worker";
import {
  answerReviewR31AttemptQuestionDurably,
  confirmReviewR31SuggestionDurably,
  confirmReviewR31WritingSpanDurably,
  hydrateReviewR3Session,
  submitReviewR3AudioCheckDurably,
  submitReviewR3WritingDurably,
} from "@/lib/adle/review-v3/r3-persistence";
import {
  beginReviewRepairDurably,
  hydrateReviewR4Session,
  moveReviewRepairToCoverDurably,
  moveReviewRepairToTrickyPartDurably,
  moveReviewRepairToTryAgainDurably,
  saveReviewRepairMemoryCueDurably,
  saveReviewRepairTrickySpanDurably,
  submitReviewRepairRetryDurably,
} from "@/lib/adle/review-v3/r4-persistence";
import {
  finalizeReviewStageR6,
  loadReviewR6WritingSession,
  transitionReviewR6Writing,
} from "@/lib/adle/review-v3/r6-persistence";
import type { CompiledReviewSnapshotV3, ReviewChallengeType } from "@/lib/adle/review-v3/contracts";
import { ensureSpecialistStageR6 } from "@/lib/adle/review-v3/r6-specialist-stage";
import { isComparativeSnapshotV3, validateComparativeSnapshotV3 } from "@/lib/adle/inflection/snapshot";
import { comparativeProgressTransitionValid, comparativeCheckpointReplayVersion } from "@/lib/adle/inflection/resume";
import { isEdSoundsSnapshotV3,validateEdSoundsSnapshotV3 } from "@/lib/adle/ed-sounds/snapshot";
import {edProgressTransitionValid} from "@/lib/adle/ed-sounds/progress";
import { isIngSnapshotV3, validateIngSnapshotV3 } from "@/lib/adle/ing/snapshot";
import { ingProgressTransitionValid, ingCheckpointReplayVersion } from "@/lib/adle/ing/progress";
import { isHomophoneSnapshotV3, validateHomophoneSnapshotV3 } from "@/lib/adle/homophone/snapshot";
import { homophoneProgressTransitionValid, homophoneCheckpointReplayVersion } from "@/lib/adle/homophone/progress";
import { validateFrozenConvergenceAssignment } from "@/lib/adle/homophone/convergence-assignment";
import { contextualProgressTransitionValid } from "@/lib/adle/homophone/contextual-progress";
import { isWeakVowelSnapshotV3, validateWeakVowelSnapshotV3 } from "@/lib/adle/weak-vowel/snapshot";
import { weakVowelProgressTransitionValid, weakVowelCheckpointReplayVersion } from "@/lib/adle/weak-vowel/progress";

type ReviewActionEnvelope = {
  assignmentId: string;
  reviewSessionId: string;
  snapshotFingerprint: string;
};

async function authorizedReview(input: ReviewActionEnvelope): Promise<{
  serviceClient: ReturnType<typeof createServiceRoleClient>;
  userClient: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  userEmail: string;
  childId: string;
  assignmentDate: string;
  snapshot: CompiledReviewSnapshotV3;
}> {
  const userClient = await createClient();
  const { data: { user } } = await userClient.auth.getUser();
  if (!user?.email) throw new Error("review_r6_not_authenticated");
  const header = await userClient.from("daily_assignments")
    .select("id,child_id,assignment_date,compiled_review_snapshot,archived_at")
    .eq("id", input.assignmentId)
    .eq("parent_user_id", user.id)
    .maybeSingle();
  if (header.error || !header.data) throw new Error("review_r6_assignment_not_owned");
  if (header.data.archived_at) throw new Error("ADLE_SESSION_ARCHIVED");
  const validated = validateCompiledReviewSnapshotV3(header.data.compiled_review_snapshot);
  if (!validated.ok || validated.snapshot.provenance.sourceFingerprint !== input.snapshotFingerprint) {
    throw new Error("review_r6_snapshot_invalid");
  }
  const serviceClient = createServiceRoleClient();
  const session = await serviceClient.from("adle_review_sessions")
    .select("id,daily_assignment_id,parent_user_id")
    .eq("id", input.reviewSessionId)
    .eq("daily_assignment_id", input.assignmentId)
    .eq("parent_user_id", user.id)
    .maybeSingle();
  if (session.error || !session.data) throw new Error("review_r6_session_not_owned");
  return {
    serviceClient,
    userClient,
    userId: user.id,
    userEmail: user.email,
    childId: header.data.child_id as string,
    assignmentDate: header.data.assignment_date as string,
    snapshot: validated.snapshot,
  };
}

export type ReviewR6GatewayRequest = ReviewActionEnvelope & (
  | { action: "hydrate_r3" }
  | { action: "submit_writing"; finalWriting: string; idempotencyKey: string }
  | { action: "submit_audio"; encounterId: string; response: string; idempotencyKey: string }
  | { action: "confirm_suggestion" | "answer_attempt"; encounterId: string; decision: "yes" | "no"; idempotencyKey: string }
  | { action: "confirm_span"; encounterId: string; startOffset: number; endOffset: number; idempotencyKey: string }
  | { action: "hydrate_r4" }
  | { action: "begin_repair" | "move_tricky" | "move_cover" | "move_try"; encounterId: string; idempotencyKey: string }
  | { action: "save_tricky"; encounterId: string; graphemeStart: number; graphemeEnd: number; selectedText: string; idempotencyKey: string }
  | { action: "save_cue"; encounterId: string; cueText: string; retainCueVersionId?: string; idempotencyKey: string }
  | { action: "repair_retry"; encounterId: string; response: string; idempotencyKey: string }
  | { action: "hydrate_writing" }
  | { action: "select_prompt" | "start_writing"; challengeType: ReviewChallengeType; expectedStateVersion: number; idempotencyKey: string }
  | { action: "save_draft"; draftText: string; expectedStateVersion: number; idempotencyKey: string }
  | { action: "extend_writing"; extensionSeconds: 300 | 600 | 900; expectedStateVersion: number; password: string; idempotencyKey: string }
  | { action: "finalize"; idempotencyKey: string }
);

export async function reviewR6GatewayAction(request: ReviewR6GatewayRequest): Promise<unknown> {
  const context = await authorizedReview(request);
  const common = {
    client: context.serviceClient,
    snapshot: context.snapshot,
    reviewSessionId: request.reviewSessionId,
  };
  switch (request.action) {
    case "hydrate_r3": return hydrateReviewR3Session(common);
    case "submit_writing": {
      const result = await submitReviewR3WritingDurably({
        ...common,
        submission: { finalWriting: request.finalWriting, idempotencyKey: request.idempotencyKey },
      });
      after(async () => { await recoverAdleReviewContextJobs(request.reviewSessionId); });
      return result;
    }
    case "submit_audio": return submitReviewR3AudioCheckDurably({
      ...common,
      submission: { encounterId: request.encounterId, response: request.response, idempotencyKey: request.idempotencyKey },
    });
    case "confirm_suggestion": return confirmReviewR31SuggestionDurably({
      ...common,
      submission: { encounterId: request.encounterId, decision: request.decision, idempotencyKey: request.idempotencyKey },
    });
    case "answer_attempt": return answerReviewR31AttemptQuestionDurably({
      ...common,
      submission: { encounterId: request.encounterId, decision: request.decision, idempotencyKey: request.idempotencyKey },
    });
    case "confirm_span": return confirmReviewR31WritingSpanDurably({
      ...common,
      submission: { encounterId: request.encounterId, startOffset: request.startOffset, endOffset: request.endOffset, idempotencyKey: request.idempotencyKey },
    });
    case "hydrate_r4": return hydrateReviewR4Session(common);
    case "begin_repair": return beginReviewRepairDurably({ ...common, submission: request });
    case "move_tricky": return moveReviewRepairToTrickyPartDurably({ ...common, submission: request });
    case "move_cover": return moveReviewRepairToCoverDurably({ ...common, submission: request });
    case "move_try": return moveReviewRepairToTryAgainDurably({ ...common, submission: request });
    case "save_tricky": return saveReviewRepairTrickySpanDurably({ ...common, submission: request });
    case "save_cue": return saveReviewRepairMemoryCueDurably({ ...common, submission: request });
    case "repair_retry": return submitReviewRepairRetryDurably({ ...common, submission: request });
    case "hydrate_writing": return loadReviewR6WritingSession({
      client: context.serviceClient,
      reviewSessionId: request.reviewSessionId,
      snapshotFingerprint: request.snapshotFingerprint,
    });
    case "select_prompt":
    case "start_writing": return transitionReviewR6Writing({
      client: context.serviceClient,
      reviewSessionId: request.reviewSessionId,
      snapshotFingerprint: request.snapshotFingerprint,
      transitionKind: request.action,
      challengeType: request.challengeType,
      expectedStateVersion: request.expectedStateVersion,
      idempotencyKey: request.idempotencyKey,
    });
    case "save_draft": return transitionReviewR6Writing({
      client: context.serviceClient,
      reviewSessionId: request.reviewSessionId,
      snapshotFingerprint: request.snapshotFingerprint,
      transitionKind: "save_draft",
      draftText: request.draftText,
      expectedStateVersion: request.expectedStateVersion,
      idempotencyKey: request.idempotencyKey,
    });
    case "extend_writing": {
      const auth = await context.userClient.auth.signInWithPassword({
        email: context.userEmail,
        password: request.password,
      });
      if (auth.error || auth.data.user?.id !== context.userId) {
        throw new Error("review_r6_parent_reauthentication_failed");
      }
      return transitionReviewR6Writing({
        client: context.serviceClient,
        reviewSessionId: request.reviewSessionId,
        snapshotFingerprint: request.snapshotFingerprint,
        transitionKind: "extend_writing",
        extensionSeconds: request.extensionSeconds,
        authorizedParentUserId: context.userId,
        expectedStateVersion: request.expectedStateVersion,
        idempotencyKey: request.idempotencyKey,
      });
    }
    case "finalize": {
      const result = await finalizeReviewStageR6({
        client: context.serviceClient,
        reviewSessionId: request.reviewSessionId,
        snapshotFingerprint: request.snapshotFingerprint,
        idempotencyKey: request.idempotencyKey,
      });
      updateTag(adleReviewWorkCacheTag(context.userId, context.childId));
      const specialist = await ensureSpecialistStageR6({
        userClient: context.userClient,
        serviceClient: context.serviceClient,
        parentUserId: context.userId,
        childId: context.childId,
        assignmentId: request.assignmentId,
        assignmentDate: context.assignmentDate,
      });
      revalidatePath("/learn/week");
      revalidatePath("/learn/week/adle");
      return { ...result, specialistOutcome: specialist.outcome };
    }
  }
}

export async function continueAdleAfterReviewR6Action(formData: FormData): Promise<never> {
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const reviewSessionId = String(formData.get("reviewSessionId") ?? "");
  const snapshotFingerprint = String(formData.get("snapshotFingerprint") ?? "");
  const childId = String(formData.get("childId") ?? "");
  const context = await authorizedReview({ assignmentId, reviewSessionId, snapshotFingerprint });
  await ensureSpecialistStageR6({
    userClient: context.userClient,
    serviceClient: context.serviceClient,
    parentUserId: context.userId,
    childId: context.childId,
    assignmentId,
    assignmentDate: context.assignmentDate,
  });
  updateTag(adleReviewWorkCacheTag(context.userId, context.childId));
  revalidatePath("/learn/week/adle");
  redirect(`/learn/week/adle?child=${encodeURIComponent(childId || context.childId)}&mode=child&assignment=${encodeURIComponent(assignmentId)}`);
}

export async function persistAdleSpecialistCheckpointR6Action(request: {
  assignmentId: string;
  adapterKey: string;
  checkpointSchemaVersion: string;
  lessonSnapshotFingerprint: string;
  checkpointPayload: Record<string, unknown>;
  expectedStateVersion: number;
}): Promise<{ stateVersion: number }> {
  const userClient = await createClient();
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) throw new Error("adle_specialist_checkpoint_not_authenticated");
  const header = await userClient.from("daily_assignments")
    .select("child_id,parent_user_id,compiled_lesson_snapshot,archived_at")
    .eq("id", request.assignmentId).eq("parent_user_id", user.id).maybeSingle();
  if (header.error || !header.data || header.data.compiled_lesson_snapshot === null) {
    throw new Error("adle_specialist_checkpoint_assignment_not_owned");
  }
  if (header.data.archived_at) throw new Error("ADLE_SESSION_ARCHIVED");
  const serviceClient = createServiceRoleClient();
  if (request.adapterKey === "homophone_contextual_v1"
    || (header.data.compiled_lesson_snapshot as { route?: { routeId?: string } })?.route?.routeId === "homophone_contextual_choice") {
    const snapshot = header.data.compiled_lesson_snapshot;
    if (!validateFrozenConvergenceAssignment(snapshot)
      || request.adapterKey !== "homophone_contextual_v1"
      || request.checkpointSchemaVersion !== "homophone_contextual_progress_v1"
      || request.lessonSnapshotFingerprint !== snapshot.sourceFingerprint)
      throw new Error("contextual_homophone_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints")
      .select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint")
      .eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !contextualProgressTransitionValid(previous.data?.checkpoint_payload?.state,
      request.checkpointPayload.state, snapshot))
      throw new Error("contextual_homophone_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey
      && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion
      && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = homophoneCheckpointReplayVersion(previous.data.checkpoint_payload,
        request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isLatinRootSnapshotV3(header.data.compiled_lesson_snapshot) || request.adapterKey === "latin_root_v1") {
    const validated = validateLatinRootSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isLatinRootSnapshotV3(validated.snapshot) || request.adapterKey !== "latin_root_v1"
      || request.checkpointSchemaVersion !== "latin_root_progress_v1" ||
      request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint)
      throw new Error("latin_root_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints")
      .select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint")
      .eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !latinRootProgressTransitionValid(previous.data?.checkpoint_payload?.state,
      request.checkpointPayload.state, validated.snapshot.payload.resolvedLesson.content))
      throw new Error("latin_root_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion
      && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = weakVowelCheckpointReplayVersion(previous.data.checkpoint_payload,
        request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isWeakVowelSnapshotV3(header.data.compiled_lesson_snapshot) || request.adapterKey === "weak_vowel_v1") {
    const validated = validateWeakVowelSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isWeakVowelSnapshotV3(validated.snapshot) || request.adapterKey !== "weak_vowel_v1"
      || request.checkpointSchemaVersion !== "weak_vowel_progress_v1" ||
      request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint)
      throw new Error("weak_vowel_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints")
      .select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint")
      .eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !weakVowelProgressTransitionValid(previous.data?.checkpoint_payload?.state,
      request.checkpointPayload.state, validated.snapshot.payload.resolvedLesson))
      throw new Error("weak_vowel_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion
      && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = weakVowelCheckpointReplayVersion(previous.data.checkpoint_payload,
        request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isHomophoneSnapshotV3(header.data.compiled_lesson_snapshot) || request.adapterKey === "homophone_v2") {
    const validated = validateHomophoneSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isHomophoneSnapshotV3(validated.snapshot) || request.adapterKey !== "homophone_v2"
      || request.checkpointSchemaVersion !== "homophone_progress_v1" || request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint) throw new Error("homophone_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints").select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint").eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !homophoneProgressTransitionValid(previous.data?.checkpoint_payload?.state, request.checkpointPayload.state, validated.snapshot.payload.resolvedLesson.lesson)) throw new Error("homophone_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = homophoneCheckpointReplayVersion(previous.data.checkpoint_payload, request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isPluralSnapshotV3(header.data.compiled_lesson_snapshot) || ["plural_s_v1","plural_es_v1","plural_ies_v1","plural_ves_v1","irregular_plural_v1"].includes(request.adapterKey)) {
    const validated = validatePluralSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isPluralSnapshotV3(validated.snapshot)) throw new Error("plural_checkpoint_contract_invalid");
    const config=pluralDefinition(validated.snapshot.payload.resolvedLesson.microSkillKey);
    if (request.adapterKey !== config.adapter || request.checkpointSchemaVersion !== `plural_${config.ending}_progress_v1`
      || request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint) throw new Error("plural_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints").select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint").eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !pluralProgressTransitionValid(previous.data?.checkpoint_payload?.state, request.checkpointPayload.state, {lesson:nativePluralActivityLesson(validated.snapshot.payload.resolvedLesson),source:validated.snapshot.payload.resolvedLesson.contentFingerprint,date:validated.snapshot.payload.resolvedLesson.practiceDate})) throw new Error("plural_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = ingCheckpointReplayVersion(previous.data.checkpoint_payload, request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isIrregularPastSnapshotV3(header.data.compiled_lesson_snapshot) || request.adapterKey === "irregular_past_v1") {
    const validated = validateIrregularPastSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isIrregularPastSnapshotV3(validated.snapshot) || request.adapterKey !== "irregular_past_v1"
      || request.checkpointSchemaVersion !== "irregular_past_progress_v1" || request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint) throw new Error("past_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints").select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint").eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !pastProgressTransitionValid(previous.data?.checkpoint_payload?.state, request.checkpointPayload.state, validated.snapshot.payload.resolvedLesson)) throw new Error("past_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = ingCheckpointReplayVersion(previous.data.checkpoint_payload, request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isEdSoundsSnapshotV3(header.data.compiled_lesson_snapshot) || request.adapterKey === "ed_ending_sounds_v1") {
    const validated = validateEdSoundsSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isEdSoundsSnapshotV3(validated.snapshot) || request.adapterKey !== "ed_ending_sounds_v1"
      || request.checkpointSchemaVersion !== "ed_sounds_progress_v1" || request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint) throw new Error("ed_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints").select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint").eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !edProgressTransitionValid(previous.data?.checkpoint_payload?.state, request.checkpointPayload.state, validated.snapshot.payload.resolvedLesson)) throw new Error("ed_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = ingCheckpointReplayVersion(previous.data.checkpoint_payload, request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isIngSnapshotV3(header.data.compiled_lesson_snapshot) || request.adapterKey === "ing_endings_v1") {
    const validated = validateIngSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isIngSnapshotV3(validated.snapshot) || request.adapterKey !== "ing_endings_v1"
      || request.checkpointSchemaVersion !== "ing_progress_v1" || request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint) throw new Error("ing_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints").select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint").eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !ingProgressTransitionValid(previous.data?.checkpoint_payload?.state, request.checkpointPayload.state, validated.snapshot.payload.resolvedLesson)) throw new Error("ing_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = ingCheckpointReplayVersion(previous.data.checkpoint_payload, request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (isComparativeSnapshotV3(header.data.compiled_lesson_snapshot) || request.adapterKey === "comparative_superlative_v1") {
    const validated = validateComparativeSnapshotV3(header.data.compiled_lesson_snapshot);
    if (!validated.ok || !isComparativeSnapshotV3(validated.snapshot) || request.adapterKey !== "comparative_superlative_v1"
      || request.checkpointSchemaVersion !== "comparative_progress_v1" || request.lessonSnapshotFingerprint !== validated.snapshot.provenance.sourceFingerprint) throw new Error("comparative_checkpoint_contract_invalid");
    const previous = await serviceClient.from("adle_specialist_stage_checkpoints").select("checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint").eq("daily_assignment_id", request.assignmentId).maybeSingle();
    if (previous.error || !comparativeProgressTransitionValid(previous.data?.checkpoint_payload?.state, request.checkpointPayload.state, validated.snapshot.payload.resolvedLesson)) throw new Error("comparative_checkpoint_answer_lock_conflict");
    if (previous.data?.adapter_key === request.adapterKey && previous.data.checkpoint_schema_version === request.checkpointSchemaVersion && previous.data.lesson_snapshot_fingerprint === request.lessonSnapshotFingerprint) {
      const replayVersion = comparativeCheckpointReplayVersion(previous.data.checkpoint_payload, request.checkpointPayload, previous.data.state_version, request.expectedStateVersion);
      if (replayVersion !== null) return { stateVersion: replayVersion };
    }
  }
  if (request.adapterKey !== "homophone_v2") return persistSpecialistCheckpoint({ ...request, client:serviceClient, childId:header.data.child_id, parentUserId:user.id });
  const result = await serviceClient.rpc("persist_adle_homophone_checkpoint_v2", {
      p_daily_assignment_id: request.assignmentId,
      p_child_id: header.data.child_id,
      p_parent_user_id: user.id,
      p_lesson_snapshot_fingerprint: request.lessonSnapshotFingerprint,
      p_checkpoint_payload: request.checkpointPayload,
      p_expected_state_version: request.expectedStateVersion,
    })
;
  if (result.error) throw new Error(`persistAdleSpecialistCheckpointR6: ${result.error.message}`);
  const stateVersion = (result.data as { stateVersion?: number } | null)?.stateVersion;
  if (!Number.isInteger(stateVersion)) throw new Error("adle_specialist_checkpoint_response_invalid");
  return { stateVersion: stateVersion as number };
}
