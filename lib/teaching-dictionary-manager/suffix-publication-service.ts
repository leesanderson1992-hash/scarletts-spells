import "server-only";
import { loadLessonReadiness } from "./lesson-preflight";
import { connectReviewedSuffixLessonSenses } from "./suffix-lesson-sense-connection";
import type { WordDraftPayload } from "./contracts";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadReadyLessonPublication } from "./ready-lesson-publication";
import { ABLE_IBLE_ROUTE } from "./able-ible-workbook";
import { canonicalSuffixRevalidationEnabled } from "./lesson-revalidation-scope";
import { prepareCanonicalSuffixPublication } from "./canonical-suffix-publication";
import { loadDynamicSuffixProfiles } from "@/lib/adle/morphology/dynamic-suffix-profile-loader";
import {
  selectDynamicAffixWordLab,
  compileDynamicAffixWordLabPayload,
} from "@/lib/adle/morphology/affix-word-lab";

export type SuffixPublicationScope = {
  actor: string;
  skill: string;
  environment: "staging" | "production";
};
export type SuffixPublicationProgress = {
  phase: "publishing" | "verifying" | "completed";
  completedWords?: number;
  totalWords?: number;
  fingerprint: string;
  launchId: string;
};
type Receipt = {
  id: string;
  preflight_fingerprint: string;
  published_profile_id: string;
  compiler_witnesses: Record<string, string[]>;
};
const receiptColumns =
  "id,preflight_fingerprint,published_profile_id,compiler_witnesses,environment_key";
function receipts(db: SupabaseClient, scope: SuffixPublicationScope) {
  return db
    .from("teaching_dictionary_lesson_launches")
    .select(receiptColumns)
    .eq("route_id", ABLE_IBLE_ROUTE)
    .eq("micro_skill_key", scope.skill)
    .eq("published_by", scope.actor);
}
async function currentReceipt(
  db: SupabaseClient,
  scope: SuffixPublicationScope,
  fingerprint?: string,
  launchId?: string,
): Promise<Receipt | null> {
  const query = fingerprint
    ? receipts(db, scope).eq("preflight_fingerprint", fingerprint)
    : receipts(db, scope);
  if (launchId) query.eq("id", launchId);
  const found = await query
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (found.error)
    throw new Error("Could not read the saved publication. Resume to retry.");
  // Older launch receipts have a null environment. They remain scoped to the
  // authenticated actor, exact lesson, current head and configured database.
  if (
    !found.data ||
    (found.data.environment_key &&
      found.data.environment_key !== scope.environment)
  )
    return null;
  const [head, rollback] = await Promise.all([
    db
      .from("canonical_teaching_dictionary_suffix_profiles")
      .select("id")
      .eq("micro_skill_key", scope.skill)
      .eq("row_status", "active")
      .maybeSingle(),
    db
      .from("teaching_dictionary_lesson_launch_rollbacks")
      .select("launch_id")
      .eq("launch_id", found.data.id)
      .maybeSingle(),
  ]);
  if (head.error || rollback.error)
    throw new Error("Could not check the saved publication. Resume to retry.");
  return !rollback.data && head.data?.id === found.data.published_profile_id
    ? (found.data as Receipt)
    : null;
}
async function progress(
  db: SupabaseClient,
  scope: SuffixPublicationScope,
  receipt: Receipt,
): Promise<SuffixPublicationProgress> {
  const saved = await db
    .from("teaching_dictionary_publish_jobs")
    .select("status")
    .eq("id", receipt.id)
    .eq("environment_key", scope.environment)
    .eq("created_by", scope.actor)
    .eq("micro_skill_key", scope.skill)
    .maybeSingle();
  if (saved.error || !saved.data)
    throw new Error(
      "The publication is saved. Resume its verification shortly.",
    );
  return {
    phase: saved.data?.status === "completed" ? "completed" : "verifying",
    fingerprint: receipt.preflight_fingerprint,
    launchId: receipt.id,
  };
}
async function trackPendingPublication(
  db: SupabaseClient,
  scope: SuffixPublicationScope,
  id: string,
) {
  const saved = await db
    .from("teaching_dictionary_publish_jobs")
    .upsert(
      {
        id,
        request_id: id,
        environment_key: scope.environment,
        micro_skill_key: scope.skill,
        created_by: scope.actor,
        status: "active",
      },
      { onConflict: "request_id", ignoreDuplicates: true },
    );
  if (saved.error)
    throw new Error(
      "Publication saved. Resume to recover its verification progress.",
    );
}
export async function readLegacySuffixPublication(db: SupabaseClient, scope: SuffixPublicationScope) {
  // Historical releases were already verified by their original publisher.
  // Only a tracked unfinished publication should offer Resume verification.
  const job = await db
    .from("teaching_dictionary_publish_jobs")
    .select("id")
    .eq("environment_key", scope.environment)
    .eq("created_by", scope.actor)
    .eq("micro_skill_key", scope.skill)
    .in("status", ["active", "paused"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (job.error)
    throw new Error("Could not read saved publishing progress. Retry shortly.");
  if (!job.data) return null;
  const receipt = await currentReceipt(db, scope, undefined, job.data.id);
  return receipt ? progress(db, scope, receipt) : null;
}
/** The atomic launch row is the durable receipt, even if the HTTP response is lost. */
export async function commitSuffixBatch(
  db: SupabaseClient,
  scope: SuffixPublicationScope,
  fingerprint: string,
  candidateVersionIds?: string[],
  planId?: string,
) {
  const prior = await currentReceipt(db, scope, fingerprint);
  if (prior) {
    await trackPendingPublication(db, scope, prior.id);
    return progress(db, scope, prior);
  }
  const origin = planId ? await (await import("./suffix-publication-plan")).suffixPublicationOrigin(db, scope, planId) : undefined;
  const readinessScope = { routeId: ABLE_IBLE_ROUTE, microSkillKey: scope.skill, suffixPublicationOrigin: origin };
  const lesson = candidateVersionIds
    ? (await loadLessonReadiness({ ...readinessScope, candidateVersionIds }))[0]
    : (await loadReadyLessonPublication(db, readinessScope)).lesson;
  if (!lesson || lesson.reviewedCandidateIds.length > 30)
    throw new Error("Publish this lesson through the resumable publishing controls.");
  if (
    lesson.status !== "ready_to_launch" ||
    !lesson.compilerReady ||
    lesson.preflightFingerprint !== fingerprint
  )
    throw new Error(
      "The lesson preview changed. Refresh Preview; your saved approvals are retained.",
    );
  if (canonicalSuffixRevalidationEnabled(scope.skill)) {
    const selected = await db.from("teaching_dictionary_route_content_versions")
      .select("canonical_word_id,teaching_dictionary_manager_drafts(payload)")
      .in("id", lesson.reviewedCandidateIds).eq("route_id", ABLE_IBLE_ROUTE).eq("micro_skill_key", scope.skill);
    if (selected.error || selected.data.length !== lesson.reviewedCandidateIds.length)
      throw new Error("Could not read the saved word reviews. Refresh Preview; your approvals are retained.");
    await connectReviewedSuffixLessonSenses(db, scope, selected.data.map(row => ({
      wordId: row.canonical_word_id,
      payload: (row.teaching_dictionary_manager_drafts as unknown as { payload: WordDraftPayload }).payload,
    })));
  }
  const canonical = canonicalSuffixRevalidationEnabled(scope.skill)
    ? await prepareCanonicalSuffixPublication(
        db,
        scope.skill,
        lesson.reviewedCandidateIds,
      )
    : null;
  const saved = await db.rpc(
    planId ? "launch_teaching_dictionary_suffix_plan_batch" : canonical
      ? "launch_teaching_dictionary_canonical_suffix_v1"
      : "launch_teaching_dictionary_lesson_v2",
    {
      ...(planId ? { p_plan: planId, p_environment: scope.environment, p_canonical: Boolean(canonical) } : canonical
        ? { p_environment: scope.environment }
        : { p_route_id: ABLE_IBLE_ROUTE }),
      p_micro_skill_key: scope.skill,
      p_versions: lesson.reviewedCandidateIds,
      p_actor: scope.actor,
      p_expected_profile: lesson.releaseId,
      p_expected_profile_hash: lesson.profileSourceHash,
      p_preflight_fingerprint: fingerprint,
      p_compiler_witnesses: canonical?.witnesses ?? lesson.compilerWitnesses,
    },
  );
  if (saved.error || !saved.data)
    throw new Error(
      saved.error?.message ??
        "Could not confirm publication. Resume to check its saved receipt.",
    );
  await trackPendingPublication(db, scope, String(saved.data));
  // Verification deliberately occurs in the next HTTP request. No full review
  // page or mutable Dictionary revalidation is needed to acknowledge this save.
  return {
    phase: "verifying",
    fingerprint,
    launchId: String(saved.data),
  } satisfies SuffixPublicationProgress;
}
export async function verifySuffixBatch(
  db: SupabaseClient,
  scope: SuffixPublicationScope,
  fingerprint: string,
) {
  const receipt = await currentReceipt(db, scope, fingerprint);
  if (!receipt)
    throw new Error(
      "This publication is no longer the current release. Refresh Preview; your approvals are retained.",
    );
  const prior = await progress(db, scope, receipt);
  if (prior.phase === "completed") return prior;
  const loaded = await loadDynamicSuffixProfiles(
    db,
    "00000000-0000-4000-8000-000000000001",
    {
      microSkillKeys: [scope.skill],
      curriculumPreview: true,
      allowStagingProfiles: scope.environment === "staging",
    },
  );
  const profile = loaded.profiles.find(
    (p) => p.microSkillKey === scope.skill && p.productionEnabled,
  );
  const ids = Object.keys(receipt.compiler_witnesses);
  const valid = Boolean(
    profile &&
      ids.length &&
      profile.wordsByCanonicalId.size === ids.length &&
      ids.every((id) => {
        if (!profile.wordsByCanonicalId.has(id)) return false;
        const selection = selectDynamicAffixWordLab({
          profiles: [profile],
          learningItems: [
            {
              learningItemId: id,
              childId: "publication-check",
              canonicalWordId: id,
              microSkillKey: scope.skill,
              itemStatus: "pending",
              sourceKind: "verified_misspelling",
              sourceRef: "canonical-suffix-publication",
              sourceAttemptText: null,
              reteachPriority: false,
              ejectedOn: null,
              intakeOn: "2026-01-01",
              rowStatus: "active",
            },
          ],
        });
        return Boolean(
          selection && compileDynamicAffixWordLabPayload(selection),
        );
      }),
  );
  // Read failures propagate as retryable interruptions. Only a completed read
  // establishing a compiler mismatch can trigger the existing rollback gate.
  if (!valid) {
    const rollback = await db.rpc("rollback_teaching_dictionary_launch_v2", {
      p_launch: receipt.id,
      p_actor: scope.actor,
      p_reason: "Suffix publication failed native compiler verification",
    });
    throw new Error(
      rollback.error
        ? "The release failed verification and rollback requires attention."
        : "The published profile failed verification. The previous profile was restored; saved approvals are retained.",
    );
  }
  const saved = await db
    .from("teaching_dictionary_publish_jobs")
    .update({ status: "completed", updated_at: new Date().toISOString() })
    .eq("id", receipt.id)
    .eq("environment_key", scope.environment)
    .eq("created_by", scope.actor)
    .eq("micro_skill_key", scope.skill)
    .select("id");
  if (saved.error || saved.data?.length !== 1)
    throw new Error(
      "The published words passed verification. Resume to save the acknowledgement.",
    );
  return { ...prior, phase: "completed" } satisfies SuffixPublicationProgress;
}

export { commitSuffixPublication, verifySuffixPublication, readSuffixPublication } from "./suffix-publication-plan";
