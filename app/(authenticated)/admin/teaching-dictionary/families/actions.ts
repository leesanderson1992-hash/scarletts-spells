"use server";
import { revalidatePath, updateTag } from "next/cache";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { familyManagementEnabled } from "@/lib/teaching-dictionary-manager/family-management";
import { FAMILY_MANAGEMENT_PATH } from "@/lib/teaching-dictionary-manager/family-management-contract";
import { removeManagedFamilyMemberAsActor, type ManagedRemovalInput } from "@/lib/teaching-dictionary-manager/family-management-removal";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { reconcileFamilyBaseMeaningAsActor, type FamilyBaseMeaningInput } from "@/lib/teaching-dictionary-manager/family-base-meaning";

export async function confirmExistingFamilyBaseMeaning(input: FamilyBaseMeaningInput) {
  const actor = await requireAdminUser();
  if (!familyManagementEnabled()) return { ok: false, error: "Family management is not enabled here." };
  const result = await reconcileFamilyBaseMeaningAsActor(createServiceRoleClient(), actor.id, input);
  if (result.ok) {
    updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
    revalidatePath(FAMILY_MANAGEMENT_PATH);
    revalidatePath(`/admin/teaching-dictionary/${input.wordId}`);
  }
  return result;
}

export async function removeManagedFamilyMember(input: ManagedRemovalInput) {
  const actor = await requireAdminUser();
  if (!familyManagementEnabled()) return { ok: false, error: "Family management is not enabled here." };
  const result = await removeManagedFamilyMemberAsActor(createServiceRoleClient(), actor.id, input);
  if (result.ok) {
    updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
    revalidatePath(FAMILY_MANAGEMENT_PATH);
    revalidatePath(`/admin/teaching-dictionary/${input.wordId}`);
    revalidatePath("/admin/teaching-dictionary/lesson-updates");
  }
  // No task worker, assignment, publication or proficiency write is run by this control.
  return result;
}
