import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadLessonReadiness as loadFullReadiness, type ReadinessScope } from "@/lib/teaching-dictionary-manager/lesson-preflight";
import { loadReadyLessonPublication } from "@/lib/teaching-dictionary-manager/ready-lesson-publication";
export type { LessonReadinessRow } from "@/lib/teaching-dictionary-manager/lesson-preflight";

export async function loadLessonReadiness(scope: ReadinessScope = {}) {
  const full = await loadFullReadiness(scope);
  const db = createServiceRoleClient();
  return Promise.all(full.map(async review => {
    if (!review.reviewedCandidateIds.length) return review;
    const { lesson, review: checked } = await loadReadyLessonPublication(db, { ...scope, routeId: review.routeId, microSkillKey: review.microSkillKey }, review);
    return { ...lesson, words: checked.words, issues: [...review.issues.filter(issue => issue.category === "word"), ...lesson.issues.filter(issue => issue.category !== "word")] };
  }));
}
