import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type EditorLessonRequest = { micro_skill_key: string; sense_id: string | null };
/** These are supplementary review links, never word facts or publication authority. */
export async function loadEditorLessonRequests(db: SupabaseClient, wordId: string | null,
  environment: string | null): Promise<{ requests: EditorLessonRequest[]; unavailable: boolean }> {
  if (!wordId || !["staging", "production"].includes(environment ?? ""))
    return { requests: [], unavailable: false };
  try {
    const result = await db.rpc("teaching_dictionary_lesson_review_queue", {
      p_environment: environment, p_skill: null, p_word: wordId,
    }).abortSignal(AbortSignal.timeout(5000));
    if (result.error || !Array.isArray(result.data)) return { requests: [], unavailable: true };
    return { requests: result.data as EditorLessonRequest[], unavailable: false };
  } catch {
    return { requests: [], unavailable: true };
  }
}
