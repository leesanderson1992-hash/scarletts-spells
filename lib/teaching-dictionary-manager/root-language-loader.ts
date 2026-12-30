import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RootLanguageAssignment } from "./root-language";
export async function loadWordRootLanguageAssignments(db: SupabaseClient, wordId: string): Promise<RootLanguageAssignment[]> {
  const result = await db.rpc("teaching_dictionary_word_root_language_assignments", { p_word: wordId });
  if (result.error || !Array.isArray(result.data) || result.data.length >= 1000)
    throw new Error("ROOT_LANGUAGE_ASSIGNMENTS_READ_FAILED", { cause: result.error });
  return result.data as RootLanguageAssignment[];
}
