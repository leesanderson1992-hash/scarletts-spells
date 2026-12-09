"use server";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { revalidatePath } from "next/cache";
import { saveAtionMeaningAsActor } from "@/lib/teaching-dictionary-manager/ation-meaning-review";

export async function saveAtionMeaning(_previous: { error?: string; message?: string; reviewedAt?: string }, form: FormData) {
  const actor = await requireAdminUser();
  try {
    const result = await saveAtionMeaningAsActor(createServiceRoleClient(), actor.id, {
      wordId: String(form.get("word_id") ?? ""), senseId: String(form.get("sense_id") ?? ""),
      reviewedAt: String(form.get("reviewed_at") ?? ""), meaning: String(form.get("suffix_meaning") ?? ""),
    });
    revalidatePath("/admin/teaching-dictionary/lesson-updates");
    revalidatePath(`/admin/teaching-dictionary/${form.get("word_id")}`);
    return result;
  } catch (error) { return { error: error instanceof Error ? error.message : "Could not save this suffix meaning." }; }
}
