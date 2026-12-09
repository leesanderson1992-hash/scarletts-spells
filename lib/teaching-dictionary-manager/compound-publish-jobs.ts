import { BlockedPublicationReviews, retainPassingJobReviews, type BlockedReview } from "./independent-publication";
import { loadReadyLessonPublication } from "./ready-lesson-publication";
import "server-only";
import { createHash } from "node:crypto";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { CompoundWordMicroSkillKey } from "@/lib/adle/morphology/compound-word-structure-v2";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import { loadPendingCompoundWorkbookQueue } from "./compound-workbook-draft";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { compoundReviewSource } from "./compound-review";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import type { WordDraftPayload } from "./contracts";

type Db = ReturnType<typeof createServiceRoleClient>;
export type CompoundPublishScope = { environment: "staging" | "production"; actor: string; skill: CompoundWordMicroSkillKey };
export type CompoundPublishJob = { id: string; draft_ids: string[]; checked_count: number; assigned_count: number;
  phase: "checking" | "assigning" | "publishing" | "verifying" | "completed" | "blocked";
  blocked_reviews?: BlockedReview[];
  launch_id: string | null; error: string | null; lease_until: string | null };
class CompoundReviewChanged extends BlockedPublicationReviews {}
const columns = "id,draft_ids,checked_count,assigned_count,phase,launch_id,error,lease_until,blocked_reviews";
async function checked<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) {
  const result = await query; if (result.error) throw new Error(result.error.message); return result.data;
}
function owned(db: Db, scope: CompoundPublishScope) {
  return db.from("teaching_dictionary_compound_publish_jobs").select(columns).eq("environment_key", scope.environment)
    .eq("created_by", scope.actor).eq("micro_skill_key", scope.skill);
}
export async function readCompoundPublishJob(db: Db, scope: CompoundPublishScope, id?: string): Promise<CompoundPublishJob | null> {
  const query = id ? owned(db, scope).eq("id", id) : owned(db, scope).neq("phase", "completed").neq("phase", "blocked");
  return checked(query.order("created_at", { ascending: false }).limit(1).maybeSingle());
}
export async function startCompoundPublishJob(db: Db, scope: CompoundPublishScope, requestId: string, drafts: string[]) {
  const existing = await readCompoundPublishJob(db, scope);
  if (existing) return existing;
  if (!drafts.length || drafts.length > 30 || new Set(drafts).size !== drafts.length) throw new Error("Choose up to 30 distinct reviewed compounds.");
  const pending = await loadPendingCompoundWorkbookQueue(db, scope.skill);
  const blocked_reviews = drafts.filter(id => !pending.some(row => row.id === id && !row.blockers.length))
    .map(draftId => ({ draftId, reason: "This word needs its current lesson checks resolved." }));
  drafts = drafts.filter(id => !blocked_reviews.some(row => row.draftId === id));
  if (!drafts.length) throw new Error("No selected compounds are ready. Their saved reviews remain in Bulk review.");
  const saved = await checked(db.from("teaching_dictionary_compound_publish_jobs").upsert({ environment_key: scope.environment,
    micro_skill_key: scope.skill, created_by: scope.actor, request_id: requestId, draft_ids: drafts, blocked_reviews },
    { onConflict: "environment_key,created_by,request_id", ignoreDuplicates: true }).select("id"));
  if (saved?.[0]) return readCompoundPublishJob(db, scope, saved[0].id);
  const retry = await checked(owned(db, scope).eq("request_id", requestId).single());
  return retry as CompoundPublishJob;
}
function approvalRequest(job: string, offset: number) {
  const hash = createHash("sha256").update(`compound:${job}:${offset}`).digest("hex");
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}`;
}
export async function processCompoundPublishJob(db: Db, scope: CompoundPublishScope, id: string) {
  const token = await checked(db.rpc("claim_dictionary_compound_publish_job", { p_job: id, p_actor: scope.actor,
    p_environment: scope.environment, p_skill: scope.skill }));
  const job = await readCompoundPublishJob(db, scope, id);
  if (!job) throw new Error("This publishing job belongs to another account or lesson.");
  if (!token) return job;
  const patch = async (values: Record<string, unknown>) => {
    const changed = await checked(db.from("teaching_dictionary_compound_publish_jobs").update({ ...values,
      lease_token: null, lease_until: null, updated_at: new Date().toISOString() }).eq("id", id)
      .eq("created_by", scope.actor).eq("environment_key", scope.environment).eq("lease_token", token).select("id"));
    if (changed?.length !== 1) throw new Error("Publishing is continuing in another request. Refresh its saved progress.");
  };
  try {
    const activeDraftIds = job.phase === "checking" ? job.draft_ids.slice(job.checked_count, job.checked_count + 1)
      : job.phase === "assigning" ? job.draft_ids.slice(job.assigned_count, job.assigned_count + 1) : job.draft_ids;
    const drafts = await checked(db.from("teaching_dictionary_manager_drafts").select("id,canonical_word_id,payload").in("id", activeDraftIds));
    const rows = activeDraftIds.map(draftId => drafts?.find(row => row.id === draftId));
    if (rows.some(row => !row?.canonical_word_id)) throw new CompoundReviewChanged("A saved compound review is missing. Refresh the preview.", activeDraftIds);
    const complete = rows.map(row => ({ id: row!.id, wordId: row!.canonical_word_id!, payload: row!.payload as WordDraftPayload }));
    // Recheck the exact reviewed revision on every resumed request.
    if (job.phase !== "verifying") {
      const bundles = await loadReviewedMeaningBundles(db, complete.map(row => row.wordId));
      for (const row of complete) {
        const route = row.payload.routeContents.find(route => route.microSkillKey === scope.skill && route.routeId === "compound_word_lab");
        if (!route || route.content.workbookSenseRevision !== bundles.find(bundle => bundle.wordId === row.wordId)?.sourceSenseReviewedAt)
          throw new CompoundReviewChanged("Approved Dictionary facts changed. Recheck this word in Bulk review.", [row.id]);
      }
    }
    const versions = await checked(db.from("teaching_dictionary_route_content_versions").select("id,draft_id")
      .in("draft_id", activeDraftIds).eq("route_id", "compound_word_lab").eq("micro_skill_key", scope.skill));
    if (!versions || versions.length !== complete.length) throw new CompoundReviewChanged("The compound lesson drafts changed. Refresh the preview.", complete.filter(row => !versions?.some(v => v.draft_id === row.id)).map(row => row.id));
    if (job.phase === "checking") {
      const batch = complete;
      for (const row of batch) {
        await checked(db.rpc("review_teaching_dictionary_overview", { p_draft: row.id, p_actor: scope.actor }));
        await checked(db.rpc("review_teaching_dictionary_route_content", { p_content_version: versions.find(v => v.draft_id === row.id)!.id, p_actor: scope.actor }));
      }
      const count = job.checked_count + batch.length;
      await patch({ checked_count: count, phase: count === job.draft_ids.length ? "assigning" : "checking", error: null });
    } else if (job.phase === "assigning") {
      const batch = complete;
      const approvals = await saveBulkSkillApprovalsAsActor({ microSkillKey: scope.skill, applyWordIds: batch.map(row => row.wordId),
        senseIds: Object.fromEntries(batch.map(row => [row.wordId, row.payload.skillSenseIds![scope.skill]])),
        excludeWordIds: [], clearWordIds: [], deassignWordIds: [], allowReassignment: false,
        requestId: approvalRequest(job.id, job.assigned_count), sourceKind: "teaching_dictionary_import", workbookReadback: true }, scope.actor);
      if (!approvals.ok) {
        const message = approvals.blocked[0]?.reason ?? approvals.error ?? "Could not approve the compound lesson facts.";
        if (approvals.blocked.length) throw new CompoundReviewChanged(message, activeDraftIds);
        throw new Error(message);
      }
      const count = job.assigned_count + batch.length;
      await patch({ assigned_count: count, phase: count === job.draft_ids.length ? "publishing" : "assigning", error: null });
    } else if (job.phase === "publishing") {
      const pending = await loadPendingCompoundWorkbookQueue(db, scope.skill);
      const changed = complete.filter(row => !pending.some(current => current.id === row.id && !current.blockers.length));
      if (changed.length) throw new CompoundReviewChanged("Some compound facts changed. Their saved reviews remain in Bulk review.", changed.map(row => row.id));
      const { lesson: current } = await loadReadyLessonPublication(db, { routeId: "compound_word_lab", microSkillKey: scope.skill, candidateVersionIds: versions.map(row => row.id) });
      const held = versions.filter(version => !current.reviewedCandidateIds.includes(version.id)).map(version => version.draft_id);
      if (held.length) throw new CompoundReviewChanged("This word no longer passes the current lesson checks.", held);
      const selected = new Set(versions.map(row => row.id));
      if (!current?.compilerReady || current.status !== "ready_to_launch" || !current.releasePackage
        || current.reviewedCandidateIds.length !== selected.size || current.reviewedCandidateIds.some(version => !selected.has(version)))
        throw new Error(current?.blockers.join(" ") || "The complete compound lesson did not pass its checks. Include all ready compound reviews.");
      await checked(db.rpc("launch_dictionary_compound_publish_job", { p_job: id, p_token: token, p_actor: scope.actor,
        p_environment: scope.environment, p_skill: scope.skill, p_versions: current.reviewedCandidateIds,
        p_package: current.releasePackage, p_package_sha256: current.releasePackage.packageSha256,
        p_expected_revision: current.activationRevisionId, p_preflight_fingerprint: current.preflightFingerprint, p_compiler_witnesses: current.compilerWitnesses }));
    } else if (job.phase === "verifying") {
      try {
        const release = await compoundReviewSource(db, scope.skill);
        for (const row of complete) {
          const actual = release.curriculum.structures.find(structure => structure.wholeCanonicalWordId === row.wordId);
          const expected = row.payload.routeContents.find(route => route.microSkillKey === scope.skill)!.content;
          if (!actual || actual.childFriendlyMeaning !== row.payload.definition || semanticJson(actual.components) !== semanticJson(expected.components)
            || semanticJson(actual.joins.map(join => join.kind)) !== semanticJson(expected.joins)
            || actual.componentToWholeRelationship !== expected.componentToWholeRelationship
            || release.curriculum.dictationByCanonicalId.get(row.wordId)?.sentence !== row.payload.dictationSentence)
            throw new Error("Published facts do not match the reviewed compounds.");
        }
      } catch (cause) {
        // A network interruption is retryable; it must not undo an otherwise
        // valid release. Only a successful read showing a mismatch rolls back.
        if (cause instanceof Error && cause.message === "Published facts do not match the reviewed compounds.") {
          await checked(db.rpc("rollback_teaching_dictionary_launch_v2", { p_launch: job.launch_id, p_actor: scope.actor,
            p_reason: "Compound Bulk review publication failed runtime verification" }));
          await patch({ phase: "blocked", error: "The compound release was rolled back after a facts mismatch. Refresh and review the saved words." });
          return readCompoundPublishJob(db, scope, id);
        }
        throw cause;
      }
      await patch({ phase: "completed", error: null });
    }
  } catch (cause) {
    // A confirmed per-word validation failure is different from a transport
    // interruption. Keep the rejected review and continue the other words.
    if (!(cause instanceof CompoundReviewChanged) && (job.phase === "checking" || job.phase === "assigning") &&
      cause instanceof Error && /\b(?:TEACHING_|SENSE_|DICTIONARY_)[A-Z_]+/.test(cause.message))
      cause = new CompoundReviewChanged(cause.message, [job.draft_ids[job.phase === "checking" ? job.checked_count : job.assigned_count]]);
    await patch(cause instanceof CompoundReviewChanged
      ? retainPassingJobReviews(job, cause.draftIds, cause.message)
      : { error: (cause instanceof Error ? cause.message : "Publishing interrupted. Resume to retry.").slice(0,2000) });
  }
  return readCompoundPublishJob(db, scope, id);
}
