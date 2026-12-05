import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RootLanguageAssignment } from "./root-language";

export async function loadWordRootLanguageAssignments(db: SupabaseClient, wordId: string): Promise<RootLanguageAssignment[]> {
  // This is a read of the same word, never an approval or an empty-data fallback.
  // One retry absorbs a temporary PostgREST/network failure without an unbounded loop.
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await db.from("teaching_dictionary_root_language_assignments")
      .select("canonical_word_id,sense_id,assignment_role,family_key,revision,root_text,origin_language,micro_skill_key,display_name")
      .eq("canonical_word_id", wordId);
    if (!result.error) {
      if ((result.data?.length ?? 0) >= 1000) throw new Error("ROOT_LANGUAGE_ASSIGNMENTS_READ_FAILED");
      return (result.data ?? []) as RootLanguageAssignment[];
    }
    const temporary = result.status >= 500 || ["57014", "53300", "PGRST000", "PGRST001", "PGRST002", "PGRST003"].includes(result.error.code)
      || /fetch failed|network|timed? ?out/i.test(result.error.message);
    if (attempt || !temporary) throw new Error("ROOT_LANGUAGE_ASSIGNMENTS_READ_FAILED", { cause: result.error });
  }
  throw new Error("ROOT_LANGUAGE_ASSIGNMENTS_READ_FAILED");
}
