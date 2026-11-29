"use server";
import { randomUUID } from "node:crypto";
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
  const result = await saveBulkSkillApprovalsAsActor({
    microSkillKey: input.skillKey, applyWordIds: input.action === "assign" ? [input.wordId] : [],
    excludeWordIds: input.action === "deassign" ? [input.wordId] : [],
    clearWordIds: [], deassignWordIds: [], senseIds: input.action === "assign" ? { [input.wordId]: input.senseId } : {},
    requestId: randomUUID(), allowReassignment: true, sourceKind: "teaching_dictionary_word",
    workbookReadback: true,
  }, actor.id);
  if (!result.ok) return { ok: false, message: result.blocked[0]?.reason ?? result.error ?? "The lesson assignment could not be saved." };
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  revalidatePath(`/admin/teaching-dictionary/${input.wordId}`);
  revalidatePath("/admin/teaching-dictionary/lesson-updates");
  return { ok: true, message: input.action === "deassign"
    ? "Deassigned from this lesson. The dictionary entry and family membership are preserved. Publish the pool update in Bulk review to refresh released lesson content."
    : "This meaning is assigned again. Publication checks still apply." };
}
