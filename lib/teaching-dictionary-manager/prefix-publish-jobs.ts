import { BlockedPublicationReviews, retainPassingJobReviews, type BlockedReview } from "./independent-publication";
import { loadReadyLessonPublication } from "./ready-lesson-publication";
import "server-only";
import { DIA_PREFIX_SKILL } from "./dia-prefix";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { createHash } from "node:crypto";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { PREFIX_PUBLISH_BATCH_SIZE, PREFIX_WORKBOOK_ROUTE, type PrefixWorkbookSkill } from "./prefix-workbook";
import { loadPrefixPublicationSelection, loadPrefixWorkbookQueue } from "./prefix-bulk-review";
import { preparePrefixWorkbookDraft } from "./prefix-workbook-draft";
import { currentPrefixBundle } from "./prefix-publish-facts";
import { canonicalPrefixRevalidationEnabled } from "./lesson-revalidation-scope";
import { semanticJson as compareJson } from "@/lib/adle/inflection/semantic-json";
import { loadDynamicPrefixProfiles } from "@/lib/adle/morphology/dynamic-prefix-profile-loader";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import type { WordDraftPayload } from "./contracts";

type Db = ReturnType<typeof createServiceRoleClient>;
export type PrefixPublishScope = { environment: "staging" | "production"; actor: string; skill: PrefixWorkbookSkill };
export type PrefixPublishJob = { id: string; word_ids: string[]; draft_ids: string[]; checked_count: number; assigned_count: number;
  phase: "checking" | "assigning" | "publishing" | "verifying" | "completed" | "blocked";
  blocked_reviews?: BlockedReview[];
  launch_id: string | null; error: string | null; lease_until: string | null };
class PrefixReviewChanged extends BlockedPublicationReviews {}
const columns = "id,word_ids,draft_ids,checked_count,assigned_count,phase,launch_id,error,lease_until,blocked_reviews";
async function checked<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) {
  const result = await query; if (result.error) throw new Error(result.error.message); return result.data;
}
function owned(db: Db, scope: PrefixPublishScope) {
  return db.from("teaching_dictionary_prefix_publish_jobs").select(columns).eq("environment_key", scope.environment)
    .eq("created_by", scope.actor).eq("micro_skill_key", scope.skill);
}
export async function readPrefixPublishJob(db: Db, scope: PrefixPublishScope, id?: string): Promise<PrefixPublishJob | null> {
  const query = id ? owned(db, scope).eq("id", id) : owned(db, scope).neq("phase", "completed").neq("phase", "blocked");
  return checked(query.order("created_at", { ascending: false }).limit(1).maybeSingle());
}
export async function startPrefixPublishJob(db: Db, scope: PrefixPublishScope, requestId: string, words: string[], drafts: string[]) {
  if (scope.skill === DIA_PREFIX_SKILL && (scope.environment !== "staging" || ingReviewEnvironment() !== "staging"))
    throw new Error("Dia- uploads save reviews only. Publication and lesson activation require the reviewed word parts and a separate release.");
  const existing = await readPrefixPublishJob(db, scope);
  if (existing) return existing;
  if (!words.length || words.length > PREFIX_PUBLISH_BATCH_SIZE || new Set(words).size !== words.length
    || drafts.length !== words.length || new Set(drafts).size !== drafts.length) throw new Error("Choose distinct reviewed prefix words.");
  // Save first; prepare one word per processing request, outside page rendering.
  const saved = await checked(db.from("teaching_dictionary_prefix_publish_jobs").upsert({ environment_key: scope.environment,
    micro_skill_key: scope.skill, created_by: scope.actor, request_id: requestId, word_ids: words, draft_ids: drafts },
    { onConflict: "environment_key,created_by,request_id", ignoreDuplicates: true }).select("id"));
  if (saved?.[0]) return readPrefixPublishJob(db, scope, saved[0].id);
  return await checked(owned(db, scope).eq("request_id", requestId).single()) as PrefixPublishJob;
}
function approvalRequest(job: string, offset: number) {
  const hash = createHash("sha256").update(`prefix:${job}:${offset}`).digest("hex");
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}`;
}
export async function processPrefixPublishJob(db: Db, scope: PrefixPublishScope, id: string) {
  if (scope.skill === DIA_PREFIX_SKILL && (scope.environment !== "staging" || ingReviewEnvironment() !== "staging"))
    throw new Error("Dia- publication is held while its word parts are reviewed. Saved facts and choices are retained.");
  const token = await checked(db.rpc("claim_dictionary_prefix_publish_job", { p_job: id, p_actor: scope.actor,
    p_environment: scope.environment, p_skill: scope.skill }));
  const job = await readPrefixPublishJob(db, scope, id);
  if (!job) throw new Error("This publishing job belongs to another account or lesson.");
  if (!token) return job;
  const patch = async (values: Record<string, unknown>) => {
    const changed = await checked(db.from("teaching_dictionary_prefix_publish_jobs").update({ ...values,
      lease_token: null, lease_until: null, updated_at: new Date().toISOString() }).eq("id", id)
      .eq("created_by", scope.actor).eq("environment_key", scope.environment).eq("lease_token", token).select("id"));
    if (changed?.length !== 1) throw new Error("Publishing is continuing in another request. Refresh its saved progress.");
  };
  const started = Date.now();
  try {
    const activeDraftIds = job.phase === "checking" ? job.draft_ids.slice(job.checked_count, job.checked_count + 1)
      : job.phase === "assigning" ? job.draft_ids.slice(job.assigned_count, job.assigned_count + 1) : job.draft_ids;
    if (job.phase === "checking") {
      const at = job.checked_count, wordId = job.word_ids[at];
      const [row] = await (canonicalPrefixRevalidationEnabled(scope.skill)
        ? loadPrefixPublicationSelection(db, scope.skill, [wordId], [job.draft_ids[at]])
        : loadPrefixWorkbookQueue(db, scope.skill, [wordId]));
      if (!row || row.id !== job.draft_ids[at] || row.blockers.length)
        throw new PrefixReviewChanged("The selected review changed or has missing facts. Its saved facts remain in Bulk review.", activeDraftIds);
      if ("alreadyPublished" in row && row.alreadyPublished)
        throw new PrefixReviewChanged("These reviewed facts are already Active.", activeDraftIds);
      const { bundle, senseId, meaning } = await currentPrefixBundle(db, scope.skill, row);
      if (canonicalPrefixRevalidationEnabled(scope.skill)) {
        const prepared = await preparePrefixWorkbookDraft(db, bundle, scope.skill, senseId, meaning);
        activeDraftIds[0] = await checked(db.rpc("stage_dictionary_prefix_publish_job", { p_job: id, p_token: token,
          p_actor: scope.actor, p_environment: scope.environment, p_skill: scope.skill, p_payload: prepared.payload,
          p_normalised_word: prepared.normalisedWord, p_dialect_code: prepared.dialectCode, p_source_reference: prepared.source }));
      }
    }
    const drafts = await checked(db.from("teaching_dictionary_manager_drafts").select("id,canonical_word_id,payload").in("id", activeDraftIds));
    const rows = activeDraftIds.map(draftId => drafts?.find(row => row.id === draftId));
    const offset = job.phase === "checking" ? job.checked_count : job.phase === "assigning" ? job.assigned_count : 0;
    if (rows.some((row, i) => !row || row.canonical_word_id !== job.word_ids[offset + i]))
      throw new PrefixReviewChanged("A saved prefix review is missing or changed. Refresh the preview.", activeDraftIds);
    const complete = rows.map(row => ({ id: row!.id, wordId: row!.canonical_word_id!, payload: row!.payload as WordDraftPayload }));
    if (job.phase !== "checking" && job.phase !== "verifying") {
      const current = await loadPrefixWorkbookQueue(db, scope.skill, complete.map(row => row.wordId));
      const changed = complete.filter(row => !current.some(c => c.id === row.id && !c.blockers.length && compareJson(c.payload) === compareJson(row.payload)));
      if (changed.length) throw new PrefixReviewChanged("Approved Dictionary facts changed. Their saved reviews remain in Bulk review.", changed.map(row => row.id));
    }
    const versions = await checked(db.from("teaching_dictionary_route_content_versions").select("id,draft_id")
      .in("draft_id", activeDraftIds).eq("route_id", PREFIX_WORKBOOK_ROUTE).eq("micro_skill_key", scope.skill));
    if (!versions || versions.length !== complete.length) throw new PrefixReviewChanged("The prefix lesson drafts changed. Refresh the preview.", activeDraftIds);
    if (job.phase === "checking") {
      const batch = complete;
      for (const row of batch) {
        await checked(db.rpc("review_teaching_dictionary_overview", { p_draft: row.id, p_actor: scope.actor }));
        await checked(db.rpc("review_teaching_dictionary_route_content", { p_content_version: versions.find(v => v.draft_id === row.id)!.id, p_actor: scope.actor }));
      }
      const count = job.checked_count + batch.length;
      const prepared = [...job.draft_ids]; prepared[job.checked_count] = activeDraftIds[0];
      await patch({ draft_ids: prepared, checked_count: count, phase: count === job.draft_ids.length ? "assigning" : "checking", error: null });
    } else if (job.phase === "assigning") {
      const batch = complete;
      const approvals = await saveBulkSkillApprovalsAsActor({ microSkillKey: scope.skill, applyWordIds: batch.map(row => row.wordId),
        senseIds: Object.fromEntries(batch.map(row => [row.wordId, row.payload.skillSenseIds![scope.skill]])),
        excludeWordIds: [], clearWordIds: [], deassignWordIds: [], allowReassignment: false,
        requestId: approvalRequest(job.id, job.assigned_count), sourceKind: "teaching_dictionary_import", workbookReadback: true }, scope.actor);
      if (!approvals.ok) {
        const message = approvals.blocked[0]?.reason ?? approvals.error ?? "Could not approve the prefix lesson facts.";
        if (approvals.blocked.length) throw new PrefixReviewChanged(message, activeDraftIds);
        throw new Error(message);
      }
      const count = job.assigned_count + batch.length;
      await patch({ assigned_count: count, phase: count === job.draft_ids.length ? "publishing" : "assigning", error: null });
    } else if (job.phase === "publishing") {
      const { lesson: current } = await loadReadyLessonPublication(db, { routeId: PREFIX_WORKBOOK_ROUTE, microSkillKey: scope.skill, candidateVersionIds: versions.map(row => row.id) });
      const held = versions.filter(version => !current.reviewedCandidateIds.includes(version.id)).map(version => version.draft_id);
      if (held.length) throw new PrefixReviewChanged("This word no longer passes the current lesson checks.", held);
      const selected = new Set(versions.map(row => row.id));
      if (!current?.compilerReady || current.status !== "ready_to_launch" || !current.releaseId || !current.profileSourceHash
        || current.reviewedCandidateIds.length !== selected.size || current.reviewedCandidateIds.some(version => !selected.has(version)))
        throw new Error(current?.blockers.join(" ") || "The lesson checks changed or another reviewed update is waiting. Open lesson readiness.");
      await checked(db.rpc("launch_dictionary_prefix_publish_job", { p_job: id, p_token: token, p_actor: scope.actor,
        p_environment: scope.environment, p_skill: scope.skill, p_versions: current.reviewedCandidateIds,
        p_expected_profile: current.releaseId, p_expected_profile_hash: current.profileSourceHash,
        p_preflight_fingerprint: current.preflightFingerprint, p_compiler_witnesses: current.compilerWitnesses }));
    } else if (job.phase === "verifying") {
      try {
        const { profiles } = await loadDynamicPrefixProfiles(db, "00000000-0000-4000-8000-000000000001",
          { microSkillKeys: [scope.skill], allowStagingProfiles: scope.environment === "staging" });
        if (!profiles.some(profile => complete.every(row => {
          const actual = profile.wordsByCanonicalId.get(row.wordId);
          const expected = row.payload.routeContents.find(route => route.microSkillKey === scope.skill)!.content;
          return actual && actual.effect === expected.meaningBinKey && actual.derivedMeaning === row.payload.definition
            && actual.dictationSentence === row.payload.dictationSentence
            && actual.dictationTargetTokenIndex === row.payload.dictationTargetTokenIndex;
        }))) throw new Error("Published facts do not match the reviewed prefixes.");
      } catch (cause) {
        // A network interruption is retryable; it must not undo an otherwise
        // valid release. Only a successful read showing a mismatch rolls back.
        if (cause instanceof Error && cause.message === "Published facts do not match the reviewed prefixes.") {
          await checked(db.rpc("rollback_teaching_dictionary_launch_v2", { p_launch: job.launch_id, p_actor: scope.actor,
            p_reason: "Prefix Bulk review publication failed runtime verification" }));
          await patch({ phase: "blocked", error: "The prefix release was rolled back after a facts mismatch. Refresh and review the saved words." });
          return readPrefixPublishJob(db, scope, id);
        }
        throw cause;
      }
      await patch({ phase: "completed", error: null });
    }
  } catch (cause) {
    // A confirmed per-word validation failure is different from a transport
    // interruption. Keep the rejected review and continue the other words.
    if (!(cause instanceof PrefixReviewChanged) && (job.phase === "checking" || job.phase === "assigning") &&
      cause instanceof Error && /\b(?:TEACHING_|SENSE_|DICTIONARY_)[A-Z_]+/.test(cause.message))
      cause = new PrefixReviewChanged(cause.message, [job.draft_ids[job.phase === "checking" ? job.checked_count : job.assigned_count]]);
    console.error("Prefix publishing step interrupted", { jobId: id, phase: job.phase, durationMs: Date.now() - started,
      error: cause instanceof Error ? cause.message : "Unknown error" });
    const saved = await readPrefixPublishJob(db, scope, id);
    if (job.phase === "publishing" && saved?.phase === "verifying") return saved;
    await patch(cause instanceof PrefixReviewChanged
      ? retainPassingJobReviews(job, cause.draftIds, cause.message)
      : { error: (cause instanceof Error ? cause.message : "Publishing interrupted. Resume to retry.").slice(0,2000) });
  }
  console.info("Prefix publishing step", { jobId: id, phase: job.phase, durationMs: Date.now() - started });
  return readPrefixPublishJob(db, scope, id);
}
