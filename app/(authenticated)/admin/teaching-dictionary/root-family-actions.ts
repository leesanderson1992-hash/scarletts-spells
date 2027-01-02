"use server";
import { familyIdentityFeedback } from "@/lib/teaching-dictionary-manager/family-identity-feedback";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { updateTag, revalidatePath } from "next/cache";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { scheduleFamilyDependencyRecheck } from "@/lib/teaching-dictionary-manager/family-dependency-scheduling";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { redirect } from "next/navigation";
export async function approveRootFamily(input: { wordId: string; senseId: string; origin: string;
  pronunciationApplicability: string; ipa: string }): Promise<{ ok: boolean; error?: string }> {
  const actor = await requireAdminUser();
  if (!isUuid(input.wordId) || !input.senseId || !input.origin.trim() || input.origin.length > 120
    || !["reviewed", "not_applicable"].includes(input.pronunciationApplicability) || input.ipa.length > 200)
    return { ok: false, error: "Choose the reviewed root entry, origin and pronunciation applicability." };
  const db = createServiceRoleClient();
  const [entry, existing] = await Promise.all([
    db.from("teaching_dictionary_reviewed_sense_sets").select("sense_set").eq("canonical_word_id", input.wordId).single(),
    db.from("teaching_dictionary_families_with_current_meaning")
      .select("family_key,revision,canonical_base_sense_id").eq("canonical_base_word_id", input.wordId)
      .eq("base_kind", "bound_root").eq("is_current_family", true).eq("review_status", "approved")
      .order("revision", { ascending: false }),
  ]);
  if (entry.error || existing.error) return { ok: false, error: "Could not check the existing reviewed root family. Reload before retrying." };
  const meaning = (entry.data.sense_set as { senses: { id: string; definition: string; partOfSpeech: string }[] }).senses
    .find(sense => sense.id === input.senseId && sense.partOfSpeech === "root");
  if (!meaning) return { ok: false, error: "Approve this root meaning and its root part first." };
  const families = [...new Map([...existing.data].reverse().map(family => [family.family_key, family])).values()];
  const matches = [];
  for (const family of families) {
    const metadata = await db.from("canonical_teaching_dictionary_lexical_root_metadata")
      .select("root_meaning,origin_language").eq("family_key", family.family_key).eq("revision", family.revision).maybeSingle();
    if (metadata.error) return { ok: false, error: "Could not check the existing root meaning. Reload before retrying." };
    if (metadata.data?.root_meaning === meaning.definition && metadata.data.origin_language === input.origin.trim()) matches.push(family);
  }
  if (matches.length > 1) return { ok: false, error: "Compare the existing root families before choosing this meaning." };
  const existingFamily = matches[0];
  const result = existingFamily && input.pronunciationApplicability === "not_applicable"
    ? await db.rpc("attach_reviewed_root_family_entry", {
      p_family: existingFamily.family_key, p_expected_revision: existingFamily.revision,
      p_word: input.wordId, p_sense: input.senseId, p_origin: input.origin.trim(), p_actor: actor.id,
      p_source: "Admin reviewed root meaning reference; retain family key, prior revisions and component members",
    })
    : await db.rpc("create_reviewed_root_family_from_entry", {
    p_word: input.wordId, p_sense: input.senseId, p_origin: input.origin.trim(),
    p_pronunciation_applicability: input.pronunciationApplicability,
    p_ipa: input.pronunciationApplicability === "not_applicable" ? null : input.ipa.trim(), p_actor: actor.id,
    });
  if (result.error) return { ok: false, error: familyIdentityFeedback(result.error.message) ?? "Approve this bound-root meaning and its single root part first. Supply reviewed origin and pronunciation details." };
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  revalidatePath(`/admin/teaching-dictionary/${input.wordId}`);
  revalidatePath("/admin/recommend-dictionary-entries");
  revalidatePath("/admin/teaching-dictionary/lesson-updates");
  scheduleFamilyDependencyRecheck(input.wordId);
  return { ok: true };
}

export async function createRecommendedRootEntry(form: FormData) {
  const actor = await requireAdminUser();
  const root = String(form.get("root") ?? "").trim().toLocaleLowerCase("en-GB");
  const definition = String(form.get("definition") ?? "").trim(), origin = String(form.get("origin") ?? "").trim();
  if (!/^[\p{L}]{1,100}$/u.test(root) || !definition || definition.length > 2000 || !["Latin", "Greek"].includes(origin))
    throw new Error("Choose the reviewed root meaning and origin.");
  const created = await createServiceRoleClient().rpc("create_recommended_root_support_entry", {
    p_form: root, p_definition: definition, p_origin: origin, p_actor: actor.id,
  });
  if (created.error || typeof created.data !== "string")
    redirect(`/admin/recommend-dictionary-entries?q=${encodeURIComponent(root)}&family_error=Root_entry_needs_review_or_already_exists`);
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  revalidatePath("/admin/recommend-dictionary-entries");
  revalidatePath("/admin/teaching-dictionary/lesson-updates");
  scheduleFamilyDependencyRecheck(created.data);
  redirect(`/admin/teaching-dictionary/${created.data}`);
}

export async function reviewRootHistoricalLanguage(input: { wordId: string; familyKey: string;
  revision: number; origin: string }): Promise<{ ok: boolean; error?: string }> {
  const actor = await requireAdminUser();
  if (!isUuid(input.wordId) || !input.familyKey || !Number.isInteger(input.revision)
    || !["Latin", "Greek", "Latin-derived"].includes(input.origin))
    return { ok: false, error: "Choose the reviewed historical language." };
  const db = createServiceRoleClient();
  const family = await db.from("teaching_dictionary_families_with_current_meaning")
    .select("family_key").eq("family_key", input.familyKey).eq("revision", input.revision)
    .eq("canonical_base_word_id", input.wordId).eq("is_current_family", true).maybeSingle();
  if (family.error || !family.data) return { ok: false, error: "The root family changed. Reload before saving." };
  const result = await db.rpc("review_root_historical_language", { p_family: input.familyKey,
    p_expected_revision: input.revision, p_origin: input.origin, p_actor: actor.id,
    p_source: "Admin reviewed historical language; automatic Latin/Greek root assignment" });
  if (result.error) return { ok: false, error: "The root family changed. Reload before saving." };
  updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
  revalidatePath(`/admin/teaching-dictionary/${input.wordId}`);
  revalidatePath("/admin/teaching-dictionary/lesson-updates");
  return { ok: true };
}
