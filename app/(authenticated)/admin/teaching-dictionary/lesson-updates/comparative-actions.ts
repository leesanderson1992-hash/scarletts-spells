"use server";

import { publishIndependentReviews } from "@/lib/teaching-dictionary-manager/independent-publication";
import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isComparativeReviewSkill } from "@/lib/teaching-dictionary-manager/lesson-candidate";
import { loadComparativeReview, verifyComparativePublication } from "@/lib/teaching-dictionary-manager/comparative-review";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { saveBulkSkillApprovals } from "../bulk-assign/actions";

export async function publishComparativeSets(form: FormData) {
  await requireAdminUser();
  const skill = form.get("skill");
  if (!isComparativeReviewSkill(skill)) redirect("/admin/teaching-dictionary/lesson-updates");
  const path = `/admin/teaching-dictionary/lesson-updates?skill=${skill}&view=preview`;
  let count = 0, message = "";
  try {
    const db = createServiceRoleClient();
    const preview = await loadComparativeReview(db, skill);
    const selected = [...new Set(form.getAll("family_key").map(String))];
    if (!selected.length || preview.fingerprint !== form.get("fingerprint"))
      throw new Error("The preview changed. Review the refreshed adjective sets before publishing.");
    const outcomes = await publishIndependentReviews(selected, async key => {
      const row = preview.families.find(item => item.family.familyKey === key);
      if (!row || row.blockers.length) throw new Error(row?.blockers[0] ?? "Choose a complete reviewed adjective set.");
      const result = await saveBulkSkillApprovals({
        microSkillKey: skill, applyWordIds: row.family.words.map(word => word.canonicalWordId),
        senseIds: row.senses, excludeWordIds: [], clearWordIds: [], deassignWordIds: [],
        requestId: randomUUID(), sourceKind: "teaching_dictionary_import", workbookReadback: true, allowReassignment: false,
      });
      if (!result.ok) throw new Error(result.blocked[0]?.reason ?? result.error ?? "The adjective set could not publish.");
      await verifyComparativePublication(db, skill, [key]);
    });
    count = outcomes.published.length;
    message = outcomes.blocked.map(row => `${row.item}: ${row.reason}`).join(" ");
    updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  } catch (error) {
    message = error instanceof Error ? error.message : "Could not publish the adjective sets.";
  }
  revalidatePath("/admin/teaching-dictionary");
  revalidatePath("/admin/teaching-dictionary/lesson-updates");
  redirect(`${path}&published=${count}${message ? `&error=${encodeURIComponent(message)}` : ""}`);
}
