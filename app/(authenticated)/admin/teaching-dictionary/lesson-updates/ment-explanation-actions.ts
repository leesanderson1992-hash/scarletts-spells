"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { loadPublishedWritingAssociations } from "@/lib/writing-engine/whole-writing/knowledge-repository";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { MENT_SKILL, mentExplanation } from "@/lib/teaching-dictionary-manager/ment-lesson-facts";
import { loadMentExplanationRows } from "@/lib/teaching-dictionary-manager/ment-lesson-choices";
import { loadLessonReviewRequests } from "@/lib/teaching-dictionary-manager/lesson-review-requests";
import { loadAbleIbleWorkbook, stageAbleIbleWord } from "@/lib/teaching-dictionary-manager/able-ible-review";
import { saveBulkSkillApprovalsAsActor } from "@/lib/teaching-dictionary-manager/bulk-approval-service";

/** A lesson decision; shared Dictionary approvals are never rewritten. */
export async function saveMentLessonExplanation(form: FormData) {
  const actor = await requireAdminUser();
  const path = "/admin/teaching-dictionary/lesson-updates?skill=" + MENT_SKILL + "&view=preview";
  try {
    const wordId = form.get("word_id"), senseId = form.get("sense_id");
    if (typeof wordId !== "string" || !isUuid(wordId) || typeof senseId !== "string") throw new Error("Choose the reviewed -ment meaning.");
    const explanation = mentExplanation(form.get("parts_meaning_explanation"));
    const environment = ingReviewEnvironment();
    if (!environment) throw new Error("Lesson review is unavailable.");
    const db = createServiceRoleClient();
    const [requests, associations, vetoes, exclusion] = await Promise.all([
      loadLessonReviewRequests(db, MENT_SKILL), loadPublishedWritingAssociations(db, environment, [wordId]),
      loadCurrentPairDeassignments({ client: db, environmentKey: environment, pairs: [{ canonicalWordId: wordId, microSkillKey: MENT_SKILL }] }),
      db.from("teaching_dictionary_bulk_review_exclusions").select("canonical_word_id").eq("environment_key", environment).eq("micro_skill_key", MENT_SKILL).eq("canonical_word_id", wordId).maybeSingle(),
    ]);
    if (exclusion.error) throw new Error("Could not verify this word's lesson selection.");
    if (exclusion.data || vetoes.has(canonicalPairKey(wordId, MENT_SKILL)) || (!requests.has(wordId) && !associations.some(row => row.canonicalWordId === wordId && row.microSkillKey === MENT_SKILL && row.relationshipRole === "demonstrates" && row.rowStatus === "active")))
      throw new Error("Assign this word to -ment first. Saved explanations cannot restore removed words.");
    const [row] = await loadMentExplanationRows(db, [{ id: wordId, word: wordId }]);
    if (!row.canEdit || row.senseId !== senseId) throw new Error("Use the current approved teaching meaning and family.");
    if (row.versionId !== String(form.get("version_id") ?? "") && row.explanation !== explanation) throw new Error("This lesson decision changed. Reload before saving your explanation.");
    const approved = await saveBulkSkillApprovalsAsActor({ microSkillKey: MENT_SKILL, applyWordIds: [wordId], excludeWordIds: [], clearWordIds: [], deassignWordIds: [], senseIds: { [wordId]: senseId }, requestId: randomUUID(), workbookReadback: true, allowReassignment: false, sourceKind: "teaching_dictionary_word" }, actor.id);
    if (!approved.ok) throw new Error(approved.blocked[0]?.reason ?? approved.error ?? "Could not connect the approved word.");
    const data = await loadAbleIbleWorkbook(db, [wordId]);
    const bundle = data.bundles.find(bundle => bundle.wordId === wordId), facts = data.suffixFacts.get(wordId);
    if (!bundle || !facts) throw new Error("Could not load the approved word facts.");
    await stageAbleIbleWord(db, actor.id, bundle, senseId, { ...facts, parts_meaning_explanation: explanation }, MENT_SKILL, true);
    updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
    revalidatePath("/admin/teaching-dictionary/lesson-updates");
  } catch (error) { redirect(path + "&error=" + encodeURIComponent(error instanceof Error ? error.message : "The explanation could not be saved.")); }
  redirect(path + "&ment_explanation_saved=1");
}
