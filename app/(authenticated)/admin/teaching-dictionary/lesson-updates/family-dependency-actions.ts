"use server";
import {createPluralWorkbookFamily} from '@/lib/teaching-dictionary-manager/plural-family-resolution';
import {isPluralWorkbookSkill} from '@/lib/teaching-dictionary-manager/plural-workbook-contract';
import {isGreekRootReviewSkill} from "@/lib/teaching-dictionary-manager/greek-root-lesson-review";
import {greekRootApprovedWorkbookFamily} from "@/lib/teaching-dictionary-manager/greek-root-lesson-bulk-review";

import { AuthCheckUnavailableError } from "@/lib/supabase/auth-check";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { revalidatePath, updateTag, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { scheduleFamilyDependencyRecheck } from "@/lib/teaching-dictionary-manager/family-dependency-scheduling";
import { recheckWaitingFamilyWords, familyMeaningKey } from "@/lib/teaching-dictionary-manager/family-dependencies";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { approvedWorkbookFamily, createWorkbookFamily } from "@/lib/teaching-dictionary-manager/workbook-family-resolution";
import { getWorkbookFamilyChoices } from "../multi-sense-actions";

export async function assignSavedReviewFamily(input: { id: string; expectedUpdatedAt: string; familyKey?: string; createSenseId?: string }) {
  const actor = await requireAdminUser().catch(error => {
    if (error instanceof AuthCheckUnavailableError) return null;
    throw error;
  });
  if (!actor) return { ok: false, error: "The sign-in check is temporarily unavailable. Your review is retained; retry shortly." };
  const environment = resolveAdleRouteActivationEnvironment();
  if (!isUuid(input.id) || (environment !== "staging" && environment !== "production")) return { ok: false, error: "Choose a saved family review." };
  const db = createServiceRoleClient();
  const row = await db.from("teaching_dictionary_family_dependencies").select("*")
    .eq("id", input.id).eq("environment_key", environment).single();
  if (row.error || row.data.updated_at !== input.expectedUpdatedAt || row.data.family_resolved)
    return { ok: false, error: "This word has newer saved facts. Review the refreshed family choices." };
  if (row.data.lease_until && new Date(row.data.lease_until).getTime() > Date.now())
    return { ok: false, error: "The latest word facts are being checked. Try again shortly." };
  try {
    const family = input.familyKey ? isGreekRootReviewSkill(row.data.micro_skill_key) ? await greekRootApprovedWorkbookFamily(db,input.familyKey) : await approvedWorkbookFamily(db, input.familyKey, true)
      : !isGreekRootReviewSkill(row.data.micro_skill_key) && input.createSenseId && row.data.base_kind === "free_base"
        ? isPluralWorkbookSkill(row.data.micro_skill_key)?await createPluralWorkbookFamily(db,actor.id,row.data.base_form,input.createSenseId):await createWorkbookFamily(db, actor.id, row.data.base_form, input.createSenseId, (await getWorkbookFamilyChoices(row.data.micro_skill_key, row.data.base_form)).basePartOfSpeech) : null;
    if (!family || family.base !== row.data.base_form || family.kind !== row.data.base_kind)
      return { ok: false, error: "Choose an approved family matching this base or root." };
    const saved = await db.from("teaching_dictionary_family_dependencies").update({ confirmed_family_key: family.key,
      status: "waiting", detail: "Family choice saved. Checking the approved lesson facts.", lease_until: null, checked_at: null, updated_at: new Date().toISOString() })
      .eq("id", input.id).eq("updated_at", input.expectedUpdatedAt).select("id");
    if (saved.error || saved.data.length !== 1) return { ok: false, error: "The word changed while you were choosing. Review the refreshed facts." };
    // The durable choice is the acknowledgement. Link and stage after the
    // response; the leased cron worker resumes it if background work fails.
    scheduleFamilyDependencyRecheck(undefined, row.data.canonical_word_id);
    revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, "max");
    return { ok: true };
  } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Could not save the family choice." }; }
}

export async function resolveSavedFamilyReview(form: FormData) {
  await requireAdminUser();
  const id = String(form.get("dependency_id") ?? ""), environment = resolveAdleRouteActivationEnvironment();
  if (!isUuid(id) || (environment !== "staging" && environment !== "production")) throw new Error("Choose a saved family review.");
  const db = createServiceRoleClient();
  const row = await db.from("teaching_dictionary_family_dependencies").select("*").eq("id", id).eq("environment_key", environment).single();
  if (row.error) throw new Error("The saved family review could not be found.");
  const familyKey = String(form.get("family_key") ?? "");
  if (familyKey) {
    if(isGreekRootReviewSkill(row.data.micro_skill_key)&&!await greekRootApprovedWorkbookFamily(db,familyKey))throw new Error("Choose an exact approved Greek root family.");
    const family = await db.from("teaching_dictionary_families_with_current_meaning").select("base_lemma,base_kind,review_status")
      .eq("family_key", familyKey).order("revision", { ascending: false }).limit(1).single();
    if (family.error || family.data.review_status !== "approved" || family.data.base_lemma !== row.data.base_form || family.data.base_kind !== row.data.base_kind)
      throw new Error("Choose an approved family matching this base/root.");
    const matchingQuery = db.from("teaching_dictionary_family_dependencies").select("id,expected_meaning")
      .eq("environment_key", environment).eq("base_form", row.data.base_form).eq("base_kind", row.data.base_kind).neq("status", "ready");
    const matching = await (isGreekRootReviewSkill(row.data.micro_skill_key)
      ? matchingQuery.eq("micro_skill_key", row.data.micro_skill_key) : matchingQuery);
    if (matching.error) throw new Error("Could not load matching saved reviews.");
    const ids = matching.data.filter(item => familyMeaningKey(item.expected_meaning) === familyMeaningKey(row.data.expected_meaning)).map(item => item.id);
    const update = await db.from("teaching_dictionary_family_dependencies").update({ confirmed_family_key: familyKey,
      status: "waiting", lease_until: null, updated_at: new Date().toISOString() }).in("id", ids);
    if (update.error) throw new Error("Could not save this family choice.");
  }
  await recheckWaitingFamilyWords(db, environment, row.data.base_form, 20);
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  revalidatePath("/admin/recommend-dictionary-entries");
  revalidatePath("/admin/teaching-dictionary/lesson-updates");
  redirect(`/admin/teaching-dictionary/lesson-updates?skill=${encodeURIComponent(row.data.micro_skill_key)}&view=families`);
}
