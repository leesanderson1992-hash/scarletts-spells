import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { suffixSkillReadKeys } from "@/lib/adle/morphology/suffix-curriculum";

export type LessonReviewRequest = { word_id: string; word: string; sense_id: string | null };

export async function loadLessonReviewRequests(db: SupabaseClient, skill: string) {
  const environment = ingReviewEnvironment();
  const requests = new Map<string, LessonReviewRequest>();
  if (!environment) return requests;
  const choices = new Map<string, Set<string>>();
  for (const sourceSkill of suffixSkillReadKeys(skill)) for (let offset = 0; ; offset += 500) {
    const result = await db.rpc("teaching_dictionary_lesson_review_queue", {
      p_environment: environment, p_skill: sourceSkill,
    }).order("word_id").range(offset, offset + 499);
    if (result.error) throw new Error("Could not load saved lesson requests.");
    const rows = (result.data ?? []) as LessonReviewRequest[];
    for (const row of rows) {
      const senses = choices.get(row.word_id) ?? new Set<string>();
      if (row.sense_id) senses.add(row.sense_id);
      choices.set(row.word_id, senses);
      requests.set(row.word_id, { ...row, sense_id: senses.size === 1 ? [...senses][0] : null });
    }
    if (rows.length < 500) break;
  }
  return requests;
}
