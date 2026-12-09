"use server";

import { suffixReviewFirstEnabled, suffixCurriculumRuntimeEnabled } from "@/lib/adle/morphology/suffix-curriculum";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { ABLE_IBLE_ROUTE } from "@/lib/teaching-dictionary-manager/able-ible-workbook";
import { isSuffixWorkbookPilot } from "@/lib/teaching-dictionary-manager/bulk-review-scope";
import { prepareCanonicalSuffixPublication, suffixPublicationAlreadyCommitted } from "@/lib/teaching-dictionary-manager/canonical-suffix-publication";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { canonicalSuffixRevalidationEnabled } from "@/lib/teaching-dictionary-manager/lesson-revalidation-scope";
import { loadDynamicSuffixProfiles } from "@/lib/adle/morphology/dynamic-suffix-profile-loader";
import { selectDynamicAffixWordLab, compileDynamicAffixWordLabPayload } from "@/lib/adle/morphology/affix-word-lab";
import { loadReadyLessonPublication } from "@/lib/teaching-dictionary-manager/ready-lesson-publication";

export async function publishAbleIbleLesson(form: FormData) {
  const actor = await requireAdminUser();
  const skill = form.get("skill");
  if (!isSuffixWorkbookPilot(skill)) redirect("/admin/teaching-dictionary/lesson-updates");
  const path = `/admin/teaching-dictionary/lesson-updates?skill=${skill}&view=preview`;
  const scope = { routeId: ABLE_IBLE_ROUTE, microSkillKey: skill };
  const db = createServiceRoleClient();
  const heldForActivation = suffixReviewFirstEnabled() && !suffixCurriculumRuntimeEnabled(skill);
  try {
    const { lesson } = await loadReadyLessonPublication(db, scope);
    const fresh = lesson.status === "ready_to_launch" && lesson.compilerReady &&
      lesson.preflightFingerprint === form.get("fingerprint");
    if (!fresh) {
      if ((!lesson.released && !heldForActivation) || !lesson.compilerReady || lesson.reviewedCandidateIds.length ||
        !await suffixPublicationAlreadyCommitted(db, actor.id, skill, form.get("fingerprint"), lesson.releaseId))
        throw new Error("The lesson preview changed. Recheck the latest word list before publishing.");
    } else {
      const canonical = canonicalSuffixRevalidationEnabled(skill)
        ? await prepareCanonicalSuffixPublication(db, skill, lesson.reviewedCandidateIds) : null;
      const published = await db.rpc(canonical ? "launch_teaching_dictionary_canonical_suffix_v1" : "launch_teaching_dictionary_lesson_v2", {
        ...(canonical ? { p_environment: ingReviewEnvironment()! } : { p_route_id: ABLE_IBLE_ROUTE }), p_micro_skill_key: skill,
        p_versions: lesson.reviewedCandidateIds, p_actor: actor.id,
        p_expected_profile: lesson.releaseId, p_expected_profile_hash: lesson.profileSourceHash,
        p_preflight_fingerprint: lesson.preflightFingerprint, p_compiler_witnesses: canonical?.witnesses ?? lesson.compilerWitnesses,
      });
      if (published.error || !published.data)
        throw new Error(published.error?.message?.includes("TEACHING_LESSON_DRAFT_STALE")
          ? "A newer draft exists for this lesson. Refresh Preview to use its latest saved review; your Dictionary approvals are retained."
          : published.error?.message ?? "Could not publish the lesson profile.");
      updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
      let verified = false;
      try {
        const { lesson: after } = await loadReadyLessonPublication(db, scope);
        verified = (after.released || heldForActivation) && after.compilerReady && after.reviewedCandidateIds.length === 0 && after.releaseId !== lesson.releaseId;
        if (verified && canonicalSuffixRevalidationEnabled(skill)) {
          const native = await loadDynamicSuffixProfiles(db, "00000000-0000-4000-8000-000000000001", { microSkillKeys: [skill], curriculumPreview: true });
          const profile = native.profiles.find(p => p.microSkillKey === skill && p.productionEnabled);
          const ids = canonical!.ids;
          verified = Boolean(profile && profile.wordsByCanonicalId.size === ids.length && ids.length && ids.every(id => {
            if (!profile.wordsByCanonicalId.has(id)) return false;
            const selection = selectDynamicAffixWordLab({ profiles: [profile], learningItems: [{ learningItemId: id,
              childId: "publication-check", canonicalWordId: id, microSkillKey: skill, itemStatus: "pending",
              sourceKind: "verified_misspelling", sourceRef: "canonical-suffix-publication", sourceAttemptText: null,
              reteachPriority: false, ejectedOn: null, intakeOn: "2026-01-01", rowStatus: "active" }] });
            return selection && compileDynamicAffixWordLabPayload(selection);
          }));
        }
      } catch { verified = false; }
      if (!verified) {
        const rolledBack = await db.rpc("rollback_teaching_dictionary_launch_v2", {
          p_launch: published.data, p_actor: actor.id, p_reason: "Suffix workbook release failed compiler readback",
        });
        updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
        throw new Error(rolledBack.error ? "The release failed verification and rollback requires attention."
          : "The new profile failed verification. The previous profile was restored.");
      }
    }
  } catch (error) {
    redirect(`${path}&error=${encodeURIComponent(error instanceof Error ? error.message : "The lesson update failed.")}`);
  }
  revalidatePath("/admin/teaching-dictionary");
  revalidatePath("/admin/adle-lesson-readiness");
  redirect(`${path}&published=1`);
}
