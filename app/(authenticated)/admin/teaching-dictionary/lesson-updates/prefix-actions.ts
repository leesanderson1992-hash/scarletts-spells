"use server";

import { randomUUID } from "node:crypto";
import { DIA_PREFIX_SKILL } from "@/lib/teaching-dictionary-manager/dia-prefix";
import { saveDiaPrefixChoice } from "@/lib/teaching-dictionary-manager/prefix-lesson-choices";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { startPrefixPublishJob } from "@/lib/teaching-dictionary-manager/prefix-publish-jobs";
import { currentPrefixBundle } from "@/lib/teaching-dictionary-manager/prefix-publish-facts";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { writtenSyllableBlockers } from "@/lib/teaching-dictionary-manager/authoring";
import { DICTIONARY_BANDS } from "@/lib/teaching-dictionary-manager/contracts";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { stagePrefixWorkbookDraft } from "@/lib/teaching-dictionary-manager/prefix-workbook-draft";
import { prefixWorkbookEnabled, PREFIX_PUBLISH_BATCH_SIZE } from "@/lib/teaching-dictionary-manager/prefix-workbook";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { loadPrefixWorkbookQueue, loadPrefixPublicationSelection } from "@/lib/teaching-dictionary-manager/prefix-bulk-review";
import { canonicalPrefixRevalidationEnabled } from "@/lib/teaching-dictionary-manager/lesson-revalidation-scope";

const base = "/admin/teaching-dictionary/lesson-updates";


function refresh() {
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  revalidatePath(base);
  revalidatePath("/admin/adle-lesson-readiness");
}

export async function savePrefixWorkbookDetails(form: FormData) {
  const actor = await requireAdminUser();
  const skill = form.get("skill");
  if (!prefixWorkbookEnabled(skill)) redirect(base);
  const path = `${base}?skill=${skill}&view=preview`;
  let message = "";
  try {
    const wordId = String(form.get("word_id") ?? "");
    if (!isUuid(wordId)) throw new Error("Choose a valid word.");
    const db = createServiceRoleClient();
    const [row] = await (canonicalPrefixRevalidationEnabled(skill)
      ? loadPrefixPublicationSelection(db, skill, [wordId], [String(form.get("draft_id"))]) : loadPrefixWorkbookQueue(db, skill, [wordId]));
    if (!row || row.id !== form.get("draft_id")) throw new Error("The draft changed. Refresh the review.");
    const { bundle, senseId, meaning } = await currentPrefixBundle(db, skill, row);
    const selectedMeaning = skill === DIA_PREFIX_SKILL ? String(form.get("meaningBinKey") || meaning) : meaning;
    if (skill === DIA_PREFIX_SKILL) await saveDiaPrefixChoice(db, actor.id, wordId, senseId,
      selectedMeaning, String(form.get("originExplanation") ?? ""));
    const band = (key: keyof typeof DICTIONARY_BANDS) => {
      const value = String(form.get(key) ?? "");
      if (value && !(DICTIONARY_BANDS[key] as readonly string[]).includes(value)) throw new Error("Choose a listed dictionary band.");
      return value;
    };
    const schwa = form.get("hasSchwa");
    const written = String(form.get("writtenSyllableBreakdown") ?? "").trim();
    if (written.length > 140 || (schwa !== null && schwa !== "" && schwa !== "yes" && schwa !== "no"))
      throw new Error("Check the spoken syllable divisions and schwa choice.");
    const [syllableError] = writtenSyllableBlockers(bundle.displayWord, written || row.payload.writtenSyllableBreakdown || "");
    if (syllableError) throw new Error(syllableError);
    await stagePrefixWorkbookDraft(db, actor.id, bundle, skill, senseId, selectedMeaning, {
      ageBand: band("ageBand"), frequencyBand: band("frequencyBand"), complexityBand: band("complexityBand"),
      writtenSyllableBreakdown: written, hasSchwa: schwa === "yes" ? true : schwa === "no" ? false : undefined,
    });
    refresh();
  } catch (error) { message = error instanceof Error ? error.message : "Could not save the word facts."; }
  redirect(message ? `${path}&error=${encodeURIComponent(message)}` : path);
}

export async function publishPrefixWorkbookWords(form: FormData) {
  const actor = await requireAdminUser();
  const skill = form.get("skill");
  if (!prefixWorkbookEnabled(skill)) redirect(base);
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Prefix publishing is unavailable here.");
  const ids = form.getAll("word_id").map(String), drafts = form.getAll("draft_id").map(String);
  if (!ids.length || ids.length > PREFIX_PUBLISH_BATCH_SIZE || drafts.length !== ids.length
    || [...ids, ...drafts].some(id => !isUuid(id))) throw new Error("Choose a valid group of reviewed words.");
  await startPrefixPublishJob(createServiceRoleClient(), { environment, actor: actor.id, skill }, randomUUID(), ids, drafts);
  redirect(base + "?skill=" + skill + "&view=preview");
}
