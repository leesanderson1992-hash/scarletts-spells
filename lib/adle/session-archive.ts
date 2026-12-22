import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
export async function archiveUnstartedAdleSession(input: { client: SupabaseClient; assignmentId: string; parentUserId: string; childId: string }) {
  const result = await input.client.rpc("archive_unstarted_adle_session_v1", {
    p_assignment: input.assignmentId, p_parent: input.parentUserId, p_child: input.childId,
  });
  if (result.error) throw new Error(`archiveAdleSession:${result.error.message}`);
  return result.data as { archived: true; replayed: boolean; releasedReviewWordCount: number; preservedLearningItemCount: number };
}
