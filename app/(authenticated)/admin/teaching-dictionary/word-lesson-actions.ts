"use server";
import { randomUUID } from "node:crypto";
import { suffixSkillForNewWork } from "@/lib/adle/morphology/suffix-curriculum";
import { isSuffixReviewSkill } from "@/lib/teaching-dictionary-manager/able-ible-workbook";
import { stageQueuedAffixReview } from "@/lib/teaching-dictionary-manager/lesson-review-affix";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { revalidatePath, updateTag } from "next/cache";
import { requireAdminUser } from "@/lib/admin/access";
import { saveBulkSkillApprovalsAsActor } from "@/lib/teaching-dictionary-manager/bulk-approval-service";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";

/** Exclusion is explicit and durable even for a currently unapproved family-derived candidate. */
export async function changeWordLessonAssignment(input: {
  wordId: string; skillKey: string; senseId: string; action: "deassign" | "assign";
}) {
  const actor = await requireAdminUser();
  if (!isUuid(input.wordId) || !/^[A-Z0-9_]{1,128}$/.test(input.skillKey) ||
    !input.senseId || input.senseId.length > 200 || !["deassign", "assign"].includes(input.action))
    return { ok: false, message: "Choose a saved word, meaning and micro-skill." };
  const skillKey = suffixSkillForNewWork(input.skillKey);
  const result = await saveBulkSkillApprovalsAsActor({
    microSkillKey: skillKey, applyWordIds: input.action === "assign" ? [input.wordId] : [],
    excludeWordIds: input.action === "deassign" ? [input.wordId] : [],
    clearWordIds: [], deassignWordIds: [], senseIds: input.action === "assign" ? { [input.wordId]: input.senseId } : {},
    requestId: randomUUID(), allowReassignment: true, sourceKind: "teaching_dictionary_word",
    workbookReadback: true,
  }, actor.id);
  if (!result.ok) return { ok: false, message: result.blocked[0]?.reason ?? result.error ?? "The lesson assignment could not be saved." };
  const pending = input.action === "assign" && isSuffixReviewSkill(skillKey)
    ? await stageQueuedAffixReview(createServiceRoleClient(), actor.id, skillKey, { [input.wordId]: input.senseId }, new Map()) : [];
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  revalidatePath(`/admin/teaching-dictionary/${input.wordId}`);
  revalidatePath("/admin/teaching-dictionary/lesson-updates");
  return { ok: true, message: input.action === "deassign"
    ? "Deassigned from this lesson. The dictionary entry and family membership are preserved."
    : pending.length ? `Assigned. ${pending[0].reason} Complete the remaining lesson requirements in Bulk review.`
      : "Assigned using the approved Dictionary facts. Check Preview and publish the lesson update." };
}
