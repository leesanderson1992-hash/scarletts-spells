import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { morphologyCheckpointReplayVersion } from "../morphology/checkpoint-replay";

export async function persistSpecialistCheckpoint(input: {
  client: SupabaseClient;
  assignmentId: string;
  childId: string;
  parentUserId: string;
  adapterKey: string;
  checkpointSchemaVersion: string;
  lessonSnapshotFingerprint: string;
  checkpointPayload: Record<string, unknown>;
  expectedStateVersion: number;
}): Promise<{ stateVersion: number }> {
  const result = await input.client.rpc(
    "persist_adle_specialist_checkpoint_r6",
    {
      p_daily_assignment_id: input.assignmentId,
      p_child_id: input.childId,
      p_parent_user_id: input.parentUserId,
      p_adapter_key: input.adapterKey,
      p_checkpoint_schema_version: input.checkpointSchemaVersion,
      p_lesson_snapshot_fingerprint: input.lessonSnapshotFingerprint,
      p_checkpoint_payload: input.checkpointPayload,
      p_expected_state_version: input.expectedStateVersion,
      p_mark_completed: false,
    },
  );
  if (
    [
      "dynamic_affix_v3",
      "base_word_family_v1",
      "compound_word_v2",
      "dynamic_prefix_v2",
    ].includes(input.adapterKey) &&
    result.error?.message.includes("adle_specialist_checkpoint_state_conflict")
  ) {
    // The RPC checks ownership, live stage and frozen snapshot before this
    // conflict. Only the exact committed payload can recover a lost response.
    const previous = await input.client
      .from("adle_specialist_stage_checkpoints")
      .select(
        "checkpoint_payload,state_version,adapter_key,checkpoint_schema_version,lesson_snapshot_fingerprint,completed_at",
      )
      .eq("daily_assignment_id", input.assignmentId)
      .eq("child_id", input.childId)
      .eq("parent_user_id", input.parentUserId)
      .maybeSingle();
    if (
      !previous.error &&
      previous.data?.completed_at === null &&
      previous.data.adapter_key === input.adapterKey &&
      previous.data.checkpoint_schema_version ===
        input.checkpointSchemaVersion &&
      previous.data.lesson_snapshot_fingerprint ===
        input.lessonSnapshotFingerprint
    ) {
      const version = morphologyCheckpointReplayVersion(
        previous.data.checkpoint_payload,
        input.checkpointPayload,
        previous.data.state_version,
        input.expectedStateVersion,
      );
      if (version !== null) return { stateVersion: version };
    }
  }
  if (result.error)
    throw new Error(
      `persistAdleSpecialistCheckpointR6: ${result.error.message}`,
    );
  const version = (result.data as { stateVersion?: number } | null)
    ?.stateVersion;
  if (!Number.isInteger(version))
    throw new Error("adle_specialist_checkpoint_response_invalid");
  return { stateVersion: version as number };
}
