import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminLessonLinkReview } from "./admin-approval-status";

/** Bounded display read. Raw proposals grant no lesson or evidence authority. */
export async function loadAdminLessonLinkReviews(db: SupabaseClient, ids: readonly string[]) {
  const byWord: Record<string, AdminLessonLinkReview[]> = {};
  const words = [...new Set(ids)];
  for (let start = 0; start < words.length; start += 100) {
    let complete = false;
    for (let offset = 0; offset < 20000; offset += 500) {
      const result = await db.from("canonical_teaching_dictionary_word_support")
        .select("id,canonical_word_id,micro_skill_key,review_status,support_role")
        .in("canonical_word_id", words.slice(start, start + 100)).eq("row_status", "active")
        .order("id").range(offset, offset + 499);
      if (result.error) return { byWord: {}, unavailable: true };
      for (const row of result.data ?? []) (byWord[row.canonical_word_id] ??= []).push({ microSkillKey: row.micro_skill_key, reviewStatus: row.review_status, supportRole: row.support_role });
      if ((result.data?.length ?? 0) < 500) { complete = true; break; }
    }
    if (!complete) return { byWord: {}, unavailable: true };
  }
  return { byWord, unavailable: false };
}
