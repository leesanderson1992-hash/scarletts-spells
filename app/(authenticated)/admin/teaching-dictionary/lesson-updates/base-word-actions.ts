"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { IDENTIFY_BASE_SKILL } from "@/lib/teaching-dictionary-manager/bulk-review-scope";
import { publishReadyBaseWordBatch } from "@/lib/teaching-dictionary-manager/base-word-bulk-publish-service";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";

export async function publishIdentifyBaseWord(form: FormData) {
  const actor = await requireAdminUser();
  const path = "/admin/teaching-dictionary/lesson-updates?skill=" + IDENTIFY_BASE_SKILL + "&view=preview";
  let error: string | undefined;
  try {
    const result = await publishReadyBaseWordBatch([{
      wordId: String(form.get("word_id") ?? ""), senseId: String(form.get("sense_id") ?? ""),
    }], actor.id);
    error = result.error ?? result.blocked[0]?.reason;
    if (result.publishedWordIds.length || result.alreadyActiveWordIds.length) {
      updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
      revalidatePath("/admin/teaching-dictionary/lesson-updates");
      revalidatePath("/admin/adle-lesson-readiness");
    }
  } catch { error = "Publishing was interrupted. Retry to check the current word status."; }
  if (error) redirect(path + "&error=" + encodeURIComponent(error));
  redirect(path + "&published=1");
}
