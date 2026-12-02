"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { isCompoundWorkbookSkill } from "@/lib/teaching-dictionary-manager/compound-workbook";
import { stageCompoundWorkbookDraft, loadPendingCompoundWorkbookQueue } from "@/lib/teaching-dictionary-manager/compound-workbook-draft";
import { loadReviewedMeaningBundles } from "@/lib/teaching-dictionary-manager/multi-sense-export";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { startCompoundPublishJob } from "@/lib/teaching-dictionary-manager/compound-publish-jobs";

export async function publishCompoundWorkbookWords(form: FormData) {
  const actor = await requireAdminUser();
  const skill = form.get("skill");
  if (!isCompoundWorkbookSkill(skill)) redirect("/admin/teaching-dictionary/lesson-updates");
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Compound publishing is unavailable here.");
  await startCompoundPublishJob(createServiceRoleClient(), { environment, actor: actor.id, skill }, randomUUID(), form.getAll("draft_id").map(String));
  redirect(`/admin/teaching-dictionary/lesson-updates?skill=${skill}&view=preview`);
}

export async function saveCompoundWorkbookDetails(form: FormData) {
  const actor = await requireAdminUser();
  const skill = form.get("skill");
  if (!isCompoundWorkbookSkill(skill)) redirect("/admin/teaching-dictionary/lesson-updates");
  const path = `/admin/teaching-dictionary/lesson-updates?skill=${skill}&view=preview`;
  let message = "";
  try {
    const db = createServiceRoleClient();
    const row = (await loadPendingCompoundWorkbookQueue(db, skill)).find(row => row.id === form.get("draft_id") && row.wordId === form.get("word_id"));
    if (!row) throw new Error("The compound draft changed. Refresh before editing.");
    const explanation = String(form.get("componentToWholeRelationship") ?? "").trim();
    if (!explanation || explanation.length > 1000) throw new Error("Explain how the parts make this meaning in one short sentence.");
    const [bundle] = await loadReviewedMeaningBundles(db, [row.wordId]);
    const route = row.payload.routeContents.find(route => route.microSkillKey === skill)!;
    if (!bundle || bundle.sourceSenseReviewedAt !== route.content.workbookSenseRevision) throw new Error("The Dictionary facts changed. Upload the refreshed workbook.");
    await stageCompoundWorkbookDraft(db, actor.id, bundle, skill, row.payload.skillSenseIds![skill], { componentToWholeRelationship: explanation },
      { age_band: row.payload.ageBand, frequency_band: row.payload.frequencyBand, complexity_band: row.payload.complexityBand, has_schwa: row.payload.metadata.has_schwa == null ? "" : row.payload.metadata.has_schwa ? "yes" : "no" });
  } catch (error) { message = error instanceof Error ? error.message : "Could not save the compound explanation."; }
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG); revalidatePath("/admin/teaching-dictionary/lesson-updates");
  redirect(message ? `${path}&error=${encodeURIComponent(message)}` : path);
}
