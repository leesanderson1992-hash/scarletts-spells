import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SuffixPreviewConflict } from "./suffix-preview-conflict";
import { loadLessonReadiness } from "./lesson-preflight";
import { loadReadyLessonPublication } from "./ready-lesson-publication";
import { ABLE_IBLE_ROUTE } from "./able-ible-workbook";
import { commitSuffixBatch, verifySuffixBatch, readLegacySuffixPublication,
  type SuffixPublicationScope, type SuffixPublicationProgress } from "./suffix-publication-service";

// Stay below the atomic launch limit (30). Each batch has its own complete
// prospective-pool compiler proof and a durable, idempotent launch receipt.
export const SUFFIX_PUBLICATION_BATCH_SIZE = 20;
const table = "teaching_dictionary_suffix_publication_plans";
type Plan = { id: string; fingerprint: string; version_ids: string[];
  next_index: number; batch_fingerprint: string | null; revision: number;
  completed_launch_ids: string[];
  status: "active" | "completed" | "cancelled" };
const columns = "id,fingerprint,version_ids,next_index,batch_fingerprint,revision,status,completed_launch_ids";
function scoped(db: SupabaseClient, scope: SuffixPublicationScope) {
  return db.from(table).select(columns).eq("environment_key", scope.environment)
    .eq("micro_skill_key", scope.skill).eq("created_by", scope.actor);
}
async function findPlan(db: SupabaseClient, scope: SuffixPublicationScope, fingerprint?: string): Promise<Plan | null> {
  const q = scoped(db, scope);
  const result = await (fingerprint ? q.eq("fingerprint", fingerprint) : q.eq("status", "active")).maybeSingle();
  if (result.error) throw new Error("Could not read saved publishing progress. Resume shortly.");
  return result.data as Plan | null;
}
function progress(plan: Plan): SuffixPublicationProgress {
  if (plan.status === "cancelled") throw new Error("This selection was replaced. Open the current preview; saved approvals are retained.");
  return { fingerprint: plan.fingerprint, launchId: plan.id,
    phase: plan.status === "completed" ? "completed" : plan.batch_fingerprint ? "verifying" : "publishing",
    completedWords: plan.next_index, totalWords: plan.version_ids.length };
}
async function updatePlan(db: SupabaseClient, scope: SuffixPublicationScope, plan: Plan, patch: Partial<Plan>): Promise<Plan> {
  const saved = await db.from(table).update({ ...patch, revision: plan.revision + 1, updated_at: new Date().toISOString() })
    .eq("id", plan.id).eq("revision", plan.revision).eq("created_by", scope.actor)
    .eq("environment_key", scope.environment).eq("micro_skill_key", scope.skill).select(columns);
  if (saved.error) throw new Error("Publishing progress is saved. Resume to recover its acknowledgement.");
  if (saved.data?.length === 1) return saved.data[0] as Plan;
  const current = await findPlan(db, scope, plan.fingerprint);
  if (!current) throw new Error("Could not recover saved publishing progress. Retry shortly.");
  return current;
}
async function preparePlan(db: SupabaseClient, scope: SuffixPublicationScope, fingerprint: string, previewVersionIds?: string[]) {
  const prior = await findPlan(db, scope, fingerprint);
  if (prior?.status === "cancelled") throw new Error("Open a refreshed preview before publishing again.");
  if (prior?.status === "completed") {
    await verifySuffixBatch(db, scope, prior.batch_fingerprint!);
    return prior;
  }
  if (prior) return prior;
  // A second preview must never silently replace an interrupted selection.
  const active = await findPlan(db, scope);
  if (active) throw new Error("Resume the existing publication before publishing another preview.");
  // A whole-preview hash also includes the surrounding pool and compiler witnesses.
  // Freeze the immutable reviewed versions actually shown, rechecking all facts,
  // assignments and lesson gates now. Newly ready reviews must not join this click.
  const { lesson } = await loadReadyLessonPublication(db, { routeId: ABLE_IBLE_ROUTE, microSkillKey: scope.skill,
    ...(previewVersionIds ? { candidateVersionIds: previewVersionIds } : {}) });
  if (lesson.status !== "ready_to_launch" || !lesson.compilerReady || (!previewVersionIds && lesson.preflightFingerprint !== fingerprint)
    || !lesson.reviewedCandidateIds.length
    || (previewVersionIds && lesson.reviewedCandidateIds.some(id => !previewVersionIds.includes(id))))
    throw new SuffixPreviewConflict(fingerprint, lesson.preflightFingerprint, lesson.reviewedCandidateIds.length, lesson.status);
  if (previewVersionIds && lesson.preflightFingerprint !== fingerprint)
    console.info("dictionary_suffix_preview_revalidated", { skill: scope.skill, submittedFingerprint: fingerprint,
      currentFingerprint: lesson.preflightFingerprint, requestedWords: previewVersionIds.length, readyWords: lesson.reviewedCandidateIds.length });
  const created = await db.from(table).insert({ environment_key: scope.environment, micro_skill_key: scope.skill,
    created_by: scope.actor, fingerprint, origin_profile_id: lesson.releaseId, origin_profile_hash: lesson.profileSourceHash, current_profile_id: lesson.releaseId, current_profile_hash: lesson.profileSourceHash, version_ids: lesson.reviewedCandidateIds }).select(columns);
  if (!created.error && created.data?.length === 1) return created.data[0] as Plan;
  // The insert may have succeeded even when its HTTP acknowledgement was lost.
  const recovered = await findPlan(db, scope, fingerprint);
  if (recovered) return recovered;
  throw new Error("Could not save the publishing selection. Resume shortly; saved reviews are retained.");
}
export async function readSuffixPublication(db: SupabaseClient, scope: SuffixPublicationScope) {
  const plan = await findPlan(db, scope);
  return plan ? progress(plan) : readLegacySuffixPublication(db, scope);
}
export async function commitSuffixPublication(db: SupabaseClient, scope: SuffixPublicationScope, fingerprint: string, previewVersionIds?: string[]): Promise<SuffixPublicationProgress> {
  let plan = await preparePlan(db, scope, fingerprint, previewVersionIds);
  if (plan.status === "completed") return progress(plan);
  const start = plan.next_index;
  const ids = plan.version_ids.slice(start, start + SUFFIX_PUBLICATION_BATCH_SIZE);
  if (!plan.batch_fingerprint) {
    const origin = await suffixPublicationOrigin(db, scope, plan.id);
    const lesson = (await loadLessonReadiness({ routeId: ABLE_IBLE_ROUTE, microSkillKey: scope.skill, candidateVersionIds: ids, suffixPublicationOrigin: origin }))[0];
    if (!lesson || lesson.status !== "ready_to_launch" || !lesson.compilerReady
      || lesson.reviewedCandidateIds.length !== ids.length || !ids.every(id => lesson.reviewedCandidateIds.includes(id)))
      throw new Error("Some selected words changed during publishing. Saved reviews and published batches are retained; refresh their word status.");
    plan = await updatePlan(db, scope, plan, { batch_fingerprint: lesson.preflightFingerprint });
  }
  // Another tab may already have acknowledged this batch. It must not launch
  // the next batch with a fingerprint prepared against the previous head.
  if (plan.next_index !== start || plan.status === "completed") return progress(plan);
  await commitSuffixBatch(db, scope, plan.batch_fingerprint!, ids, plan.id);
  return progress(plan);
}
export async function verifySuffixPublication(db: SupabaseClient, scope: SuffixPublicationScope, fingerprint: string): Promise<SuffixPublicationProgress> {
  const plan = await findPlan(db, scope, fingerprint);
  if (!plan) return verifySuffixBatch(db, scope, fingerprint); // pre-upgrade receipt
  if (plan.status === "cancelled") return progress(plan);
  if (plan.status === "completed") {
    await verifySuffixBatch(db, scope, plan.batch_fingerprint!);
    return progress(plan);
  }
  if (!plan.batch_fingerprint) return progress(plan);
  // If the response was lost before the batch committed, commit recovers its
  // exact stored fingerprint/versions first. It cannot add new pending words.
  const ids = plan.version_ids.slice(plan.next_index, plan.next_index + SUFFIX_PUBLICATION_BATCH_SIZE);
  const committed = await commitSuffixBatch(db, scope, plan.batch_fingerprint, ids, plan.id);
  await verifySuffixBatch(db, scope, plan.batch_fingerprint);
  const next = Math.min(plan.next_index + ids.length, plan.version_ids.length);
  return progress(await updatePlan(db, scope, plan, { next_index: next, batch_fingerprint: next === plan.version_ids.length ? plan.batch_fingerprint : null,
    completed_launch_ids: [...plan.completed_launch_ids, committed.launchId],
    status: next === plan.version_ids.length ? "completed" : "active" }));
}

/** Explicitly leave an interrupted selection only after reconciling any saved launch. */
export async function cancelSuffixPublication(db: SupabaseClient, scope: SuffixPublicationScope, fingerprint: string) {
  const plan = await findPlan(db, scope, fingerprint);
  if (!plan || plan.status !== "active") return;
  if (plan.batch_fingerprint) {
    const saved = await db.from("teaching_dictionary_lesson_launches").select("id")
      .eq("route_id", ABLE_IBLE_ROUTE).eq("micro_skill_key", scope.skill).eq("published_by", scope.actor)
      .eq("preflight_fingerprint", plan.batch_fingerprint).limit(1).maybeSingle();
    if (saved.error) throw new Error("Could not check the saved batch. Resume before refreshing.");
    if (saved.data) await verifySuffixBatch(db, scope, plan.batch_fingerprint);
  }
  const cancelled = await db.rpc("cancel_teaching_dictionary_suffix_plan", { p_plan: plan.id, p_actor: scope.actor, p_environment: scope.environment });
  if (cancelled.error) throw new Error("Publishing is continuing in another tab. Resume its verification before refreshing.");
}

export async function suffixPublicationOrigin(db: SupabaseClient, scope: SuffixPublicationScope, planId: string): Promise<{ profileId: string; sourceRowHash: string }> {
 const result = await db.rpc("read_teaching_dictionary_suffix_plan_origin", { p_plan: planId, p_actor: scope.actor, p_environment: scope.environment });
 if (result.error || !result.data?.profileId || !result.data?.sourceRowHash) throw new Error("The lesson changed outside this publication. Refresh Preview; saved approvals are retained.");
 return result.data;
}
