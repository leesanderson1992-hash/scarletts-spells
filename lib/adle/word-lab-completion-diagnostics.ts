import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Best-effort diagnostics must never become a dependency of saving learning. */
export async function recordWordLabCompletion(input: {
  client: SupabaseClient;
  assignmentId: string;
  childId: string;
  parentUserId: string;
  requestId: string;
  outcome: "started" | "confirmed" | "unconfirmed";
}) {
  try {
    const result = await input.client
      .from("adle_word_lab_completion_events")
      .insert({
        daily_assignment_id: input.assignmentId,
        child_id: input.childId,
        parent_user_id: input.parentUserId,
        request_id: input.requestId,
        outcome: input.outcome,
      });
    if (result.error)
      console.error(
        "[adle-word-lab] completion diagnostic unavailable",
        input.assignmentId,
      );
  } catch {
    console.error(
      "[adle-word-lab] completion diagnostic unavailable",
      input.assignmentId,
    );
  }
}
