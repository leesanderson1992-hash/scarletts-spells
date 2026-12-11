"use server";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isSuffixWorkbookPilot } from "@/lib/teaching-dictionary-manager/bulk-review-scope";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import {
  commitSuffixPublication,
  verifySuffixPublication,
} from "@/lib/teaching-dictionary-manager/suffix-publication-service";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
/** Compatibility entry point; the live UI uses separate commit/verify requests. */
export async function publishAbleIbleLesson(form: FormData) {
  const actor = await requireAdminUser(),
    skill = form.get("skill"),
    fingerprint = form.get("fingerprint"),
    environment = ingReviewEnvironment();
  if (!isSuffixWorkbookPilot(skill) || !environment)
    redirect("/admin/teaching-dictionary/lesson-updates");
  const path =
    "/admin/teaching-dictionary/lesson-updates?skill=" +
    skill +
    "&view=preview";
  let error = "";
  let completed = false;
  try {
    if (typeof fingerprint !== "string" || !/^[a-f0-9]{64}$/.test(fingerprint))
      throw Error("Open a current publication preview.");
    const db = createServiceRoleClient(),
      scope = { actor: actor.id, skill, environment };
    await commitSuffixPublication(db, scope, fingerprint);
    completed = (await verifySuffixPublication(db, scope, fingerprint)).phase === "completed";
    revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, "max");
  } catch (cause) {
    error =
      cause instanceof Error
        ? cause.message
        : "Publication interrupted. Resume to check its saved receipt.";
  }
  redirect(
    path + (error ? "&error=" + encodeURIComponent(error) : completed ? "&published=1" : "&publishing=1"),
  );
}
