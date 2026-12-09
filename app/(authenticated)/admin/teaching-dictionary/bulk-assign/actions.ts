"use server";
import { AuthCheckUnavailableError } from "@/lib/supabase/auth-check";
import { requireAdminUser } from "@/lib/admin/access";
import { saveBulkSkillApprovalsAsActor } from "@/lib/teaching-dictionary-manager/bulk-approval-service";
import { revalidateTag } from "next/cache";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
export type { BulkApprovalResult } from "@/lib/teaching-dictionary-manager/bulk-approval-service";
export async function saveBulkSkillApprovals(input: Parameters<typeof saveBulkSkillApprovalsAsActor>[0]): ReturnType<typeof saveBulkSkillApprovalsAsActor> {
  const actor = await requireAdminUser().catch(error => {
    if (error instanceof AuthCheckUnavailableError) return null;
    throw error;
  });
  if (!actor) return { ok: false, approvedCount: 0, alreadyAssignedCount: 0, excludedCount: 0,
    clearedCount: 0, deassignedCount: 0, assigned: [], excluded: [], blocked: [],
    error: "The sign-in check is temporarily unavailable. Your selection is retained; retry shortly." };
  const result = await saveBulkSkillApprovalsAsActor(input, actor.id);
  // Return the saved selection before any page rebuild. The client applies
  // the bounded readback; later pages recheck the invalidated evidence.
  if (result.ok) revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, "max");
  return result;
}
