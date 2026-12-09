import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadLessonReadiness, type LessonReadinessRow, type ReadinessScope } from "./lesson-preflight";

/** Word failures stay in the full review. Recompile the complete prospective
 * lesson using only passing reviewed snapshots, retaining all lesson gates. */
export async function loadReadyLessonPublication(db: SupabaseClient, scope: ReadinessScope,
  full?: LessonReadinessRow) {
  const review = full ?? (await loadLessonReadiness(scope))[0];
  if (!review) throw new Error("This lesson is unavailable for publication.");
  const drafts = new Set(review.words.filter(word => word.ready && word.reviewedDraftId)
    .map(word => word.reviewedDraftId!));
  const versions: { id: string; draft_id: string; canonical_word_id: string }[] = [];
  for (let at = 0; at < review.reviewedCandidateIds.length; at += 100) {
    const found = await db.from("teaching_dictionary_route_content_versions").select("id,draft_id,canonical_word_id")
      .eq("route_id", review.routeId).eq("micro_skill_key", review.microSkillKey)
      .in("id", review.reviewedCandidateIds.slice(at, at + 100));
    if (found.error) throw new Error("Could not check the ready word reviews. Refresh Preview.");
    versions.push(...found.data);
  }
  const individuallyReady = versions.filter(version => drafts.has(version.draft_id)).map(version => version.id);
  const freshness = individuallyReady.length ? await db.rpc("ready_teaching_dictionary_lesson_versions", {
    p_route: review.routeId, p_skill: review.microSkillKey, p_versions: individuallyReady,
  }) : { data: [], error: null };
  if (freshness.error || !Array.isArray(freshness.data)) throw new Error("Could not check the latest word reviews. Refresh Preview.");
  const selected = individuallyReady.filter(id => freshness.data.includes(id));
  const lesson = selected.length === review.reviewedCandidateIds.length && (review.status === "ready_to_launch" || review.status === "released" || review.status === "policy") ? review
    : (await loadLessonReadiness({ ...scope, candidateVersionIds: selected }))[0];
  if (!lesson) throw new Error("Could not prepare the ready words. Refresh Preview.");
  const heldWordIds = versions.filter(version => !selected.includes(version.id)).map(version => version.canonical_word_id);
  const words = review.words.map(word => heldWordIds.includes(word.id) && word.ready
    ? { ...word, ready: false, blockers: ["A newer lesson draft is waiting for review. Saved Dictionary approvals are retained."] } : word);
  return { review: { ...review, words }, lesson, heldWordIds,
    heldVersionIds: review.reviewedCandidateIds.filter(id => !selected.includes(id)) };
}
