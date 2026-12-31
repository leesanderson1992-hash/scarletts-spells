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

export async function previewManagedFamilyDisposition(familyKey: string, mappings: import("@/lib/teaching-dictionary-manager/family-disposition").FamilyDispositionMapping[]) {
  await requireAdminUser();
  if (!familyManagementEnabled()) return {ok:false,error:"Family management is not enabled here."};
  try {
    const {checkedDispositionMappings}=await import("@/lib/teaching-dictionary-manager/family-disposition");
    if(!/^[a-z0-9_]{1,240}$/.test(familyKey))throw Error("Choose an older family record.");
    const result=await createServiceRoleClient().rpc("preview_family_disposition_v2",{p_family:familyKey,p_mappings:checkedDispositionMappings(mappings)});
    if(result.error) return {ok:false,error:"The selected relationships need a current Dictionary approval before re-review. Open the linked word and check its meaning and parts."};
    return {ok:true,preview:result.data as {fingerprint:string;version:number;mappings:{facts:{sourceSense:{definition:string};targetSense:{definition:string}}}[]}};
  }catch(error){return {ok:false,error:error instanceof Error?error.message:"The review could not be checked."};}
}

export async function saveManagedFamilyDisposition(input: {familyKey:string;version:number;fingerprint:string;requestId:string;reason:string;mappings:import("@/lib/teaching-dictionary-manager/family-disposition").FamilyDispositionMapping[]}) {
  const actor=await requireAdminUser();
  if(!familyManagementEnabled())return {ok:false,error:"Family management is not enabled here."};
  try{
    const {checkedDispositionMappings}=await import("@/lib/teaching-dictionary-manager/family-disposition");
    if(!/^[a-z0-9_]{1,240}$/.test(input.familyKey)||!Number.isInteger(input.version)||input.version<0||!/^[a-f0-9]{32}$/.test(input.fingerprint)||input.reason.trim().length<8||input.reason.length>2000)throw Error("Check the selected mappings and add a review note.");
    const mappings=checkedDispositionMappings(input.mappings),db=createServiceRoleClient();
    const result=await db.rpc("review_family_disposition_v2",{p_request:input.requestId,p_family:input.familyKey,p_expected_version:input.version,p_mappings:mappings,p_actor:actor.id,p_reason:input.reason.trim(),p_expected_facts:input.fingerprint});
    if(result.error)return {ok:false,error:"The family or reviewed facts changed. Check the mappings again before saving. Existing History is unchanged."};
    updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);revalidatePath(FAMILY_MANAGEMENT_PATH);
    revalidatePath(FAMILY_MANAGEMENT_PATH+"/history-review");
    for(const id of new Set(mappings.map(m=>m.wordId)))revalidatePath(`/admin/teaching-dictionary/${id}`);
    return {ok:true,version:result.data as number};
  }catch(error){return {ok:false,error:error instanceof Error?error.message:"The review could not be saved."};}
}

export async function getFamilyCoreReviewContext(key:string) {
  await requireAdminUser();
  const service=await import("@/lib/teaching-dictionary-manager/family-core-review");
  if(!service.familyReviewControlsEnabled())return {ok:false as const,error:"Family review controls are not enabled here."};
  try{return {ok:true as const,context:await service.loadFamilyCoreReviewContext(createServiceRoleClient(),key)}}catch(e){return {ok:false as const,error:e instanceof Error?e.message:"The family review could not load."};}
}
export async function previewFamilyCoreReview(input:{familyKey:string;action:import("@/lib/teaching-dictionary-manager/family-core-review").FamilyReviewAction;payload:import("@/lib/teaching-dictionary-manager/family-core-review").FamilyReviewPayload}) {
  await requireAdminUser();
  const service=await import("@/lib/teaching-dictionary-manager/family-core-review");
  if(!service.familyReviewControlsEnabled())return {ok:false as const,error:"Family review controls are not enabled here."};
  try{return {ok:true as const,preview:await service.previewFamilyCoreReviewAsActor(createServiceRoleClient(),input)}}catch(e){return {ok:false as const,error:e instanceof Error?e.message:"The review could not be checked."};}
}
export async function saveFamilyCoreReview(input:{familyKey:string;action:import("@/lib/teaching-dictionary-manager/family-core-review").FamilyReviewAction;payload:import("@/lib/teaching-dictionary-manager/family-core-review").FamilyReviewPayload;requestId:string;fingerprint:string;reason:string}) {
  const actor=await requireAdminUser();
  const service=await import("@/lib/teaching-dictionary-manager/family-core-review");
  if(!service.familyReviewControlsEnabled())return {ok:false as const,error:"Family review controls are not enabled here."};
  try{const result=await service.saveFamilyCoreReviewAsActor(createServiceRoleClient(),actor.id,input);updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);revalidatePath(FAMILY_MANAGEMENT_PATH);revalidatePath("/admin/teaching-dictionary/lesson-updates");revalidatePath("/admin/teaching-dictionary");return {ok:true as const,result};}catch(e){return {ok:false as const,error:e instanceof Error?e.message:"The review could not be saved."};}
}
export async function searchFamilyMemberChoices(key:string,word:string) {
  await requireAdminUser();
  const service=await import("@/lib/teaching-dictionary-manager/family-core-review");
  if(!service.familyReviewControlsEnabled())return {ok:false as const,error:"Family review controls are not enabled here."};
  try{return {ok:true as const,choices:await service.findFamilyMemberChoices(createServiceRoleClient(),key,word)}}catch(e){return {ok:false as const,error:e instanceof Error?e.message:"The word could not load."};}
}
