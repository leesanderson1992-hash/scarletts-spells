"use server";
import { isRootReviewSkill } from "@/lib/teaching-dictionary-manager/root-workflow";
import { finishDictionaryPublication } from "@/lib/teaching-dictionary-manager/publication-action-response";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { publishRootBulkReview } from "@/lib/teaching-dictionary-manager/root-bulk-workflow";
import { LATIN_ROOT_REVIEW_SKILL } from "@/lib/teaching-dictionary-manager/latin-root-review";
export async function publishLatinRootWorkbook(form: FormData) {
  const actor = await requireAdminUser();
  const skill = String(form.get("root_skill") ?? LATIN_ROOT_REVIEW_SKILL);
  if (!isRootReviewSkill(skill)) throw Error("Choose a root lesson.");
  const href = `/admin/teaching-dictionary/lesson-updates?skill=${skill}&view=preview`;
  let error = "";
  let count = 0;
  try {
    const hash = String(form.get("preview_hash") ?? "");
    if (!/^[a-f0-9]{64}$/.test(hash))
      throw Error("Open a fresh root lesson preview.");
    const result = await publishRootBulkReview(
      createServiceRoleClient(),
      actor.id,
      hash,
      String(form.get("head_id") ?? "") || null,
      skill,
      String(form.get("initial_child") ?? "") || null,
    );
    count = result.wordCount;
  } catch (cause) {
    error =
      cause instanceof Error
        ? cause.message
        : "Could not publish the root lesson update.";
  }
  return finishDictionaryPublication(
    form,
    { href, error: error || undefined, published: count },
    ["/admin/teaching-dictionary/lesson-updates", "/admin/teaching-dictionary"],
  );
}
