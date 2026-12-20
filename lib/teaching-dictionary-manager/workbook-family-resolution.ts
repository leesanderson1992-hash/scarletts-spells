import "server-only";

import { randomUUID } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { CanonicalPart } from "./canonical-morphology";
import type { DictionarySenseSet } from "./senses";
import { generatedWordSum } from "./authoring";

type Db = ReturnType<typeof createServiceRoleClient>;
export type WorkbookFamily = { key: string; base: string; meaning: string; partOfSpeech: string; kind: "free_base" | "bound_root" };
export type WorkbookBaseChoice = { wordId: string; senseId: string; partId: string; meaning: string; partOfSpeech: string; completeDerived?: boolean };

export async function approvedWorkbookFamily(db: Db, key: string, includeRoots = false): Promise<WorkbookFamily | null> {
  const result = await db.from("teaching_dictionary_families_with_current_meaning")
    .select("family_key,base_lemma,base_meaning,base_part_of_speech,base_kind,review_status,canonical_family_key")
    .eq("family_key", key).order("revision", { ascending: false }).limit(1).maybeSingle();
  if (result.error) throw new Error("Could not read the approved word family.");
  const row = result.data;
  if (row?.canonical_family_key && row.canonical_family_key !== row.family_key)
    return approvedWorkbookFamily(db, row.canonical_family_key, includeRoots);
  return row?.review_status === "approved" && (row.base_kind === "free_base" || (includeRoots && row.base_kind === "bound_root"))
    ? { key: row.family_key, base: row.base_lemma, meaning: row.base_meaning, partOfSpeech: row.base_part_of_speech, kind: row.base_kind } : null;
}

type WorkbookBasePartOfSpeech = "verb" | "adjective" | null;

async function loadWorkbookBases(db: Db, base: string, partOfSpeech: WorkbookBasePartOfSpeech) {
  const word = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .eq("normalised_word", base).eq("dialect_code", "en-GB").eq("row_status", "active")
    .eq("review_status", "approved_for_first_exposure").maybeSingle();
  if (word.error) throw new Error("Could not load the reviewed base.");
  const bases: WorkbookBaseChoice[] = [];
  if (word.data) {
    const wordId = word.data.id;
    const [reviewed, analyses] = await Promise.all([
      db.from("teaching_dictionary_reviewed_sense_sets").select("sense_set").eq("canonical_word_id", wordId).maybeSingle(),
      db.from("teaching_dictionary_current_sense_morphology").select("sense_id,morphology_parts").eq("canonical_word_id", wordId),
    ]);
    if (reviewed.error || analyses.error) throw new Error("Could not load the reviewed base meanings.");
    const senseSet = reviewed.data?.sense_set as DictionarySenseSet | undefined;
    for (const sense of senseSet?.senses ?? []) {
      const parts = analyses.data.find(row => row.sense_id === sense.id)?.morphology_parts as CanonicalPart[] | undefined;
      const part = parts?.find(item => item.kind === "base" && item.sourceText.toLowerCase() === base
        && item.surfaceText === word.data?.display_word);
      const completeDerived=sense.partOfSpeech==="verb" && Boolean(parts && parts.length>1 && parts.every(p=>["prefix","base"].includes(p.kind)&&p.gloss)
        && parts.map(p=>p.surfaceText).join("")===word.data.display_word);
      if ((!parts || parts.length === 1 && part || completeDerived) && sense.partOfSpeech !== "root" && (partOfSpeech === null || sense.partOfSpeech === partOfSpeech))
        bases.push({ wordId, senseId: sense.id, partId: part?.id ?? "base", meaning: sense.definition, partOfSpeech: sense.partOfSpeech, ...(completeDerived?{completeDerived:true}:{}) });
    }
  }
  return { bases, baseWordId: word.data?.id ?? null };
}

export async function loadWorkbookFamilyChoices(db: Db, base: string, includeRoots = false,
  basePartOfSpeech: WorkbookBasePartOfSpeech = "verb") {
  const [familyRows, reviewedBases] = await Promise.all([
    db.from("teaching_dictionary_families_with_current_meaning")
      .select("family_key,base_lemma,base_meaning,base_part_of_speech,review_status,base_kind").eq("is_current_family", true)
      .eq("base_lemma", base).order("revision", { ascending: false }),
    loadWorkbookBases(db, base, basePartOfSpeech),
  ]);
  if (familyRows.error) throw new Error("Could not load the approved word families.");
  const families: WorkbookFamily[] = [];
  const seen = new Set<string>();
  for (const row of familyRows.data) {
    if (seen.has(row.family_key)) continue;
    seen.add(row.family_key);
    if (row.review_status === "approved" && (row.base_kind === "free_base" || (includeRoots && row.base_kind === "bound_root")))
      families.push({ key: row.family_key, base: row.base_lemma, meaning: row.base_meaning, partOfSpeech: row.base_part_of_speech, kind: row.base_kind });
  }
  return { families, ...reviewedBases, basePartOfSpeech };
}

export async function createWorkbookFamily(db: Db, actor: string, base: string, senseId: string,
  basePartOfSpeech: WorkbookBasePartOfSpeech = "verb") {
  const { bases } = await loadWorkbookBases(db, base, basePartOfSpeech);
  const choice = bases.find(item => item.senseId === senseId);
  if (!choice) throw new Error(`Choose a reviewed ${basePartOfSpeech ? basePartOfSpeech + " " : ""}meaning for the base.`);
  if(choice.completeDerived){
    const existing=await db.from("teaching_dictionary_families_with_current_meaning").select("family_key,canonical_base_sense_id,base_meaning")
      .eq("base_lemma",base).eq("is_current_family",true).eq("review_status","approved");
    if(existing.error)throw Error("Could not check the complete verb family.");
    const same=existing.data.filter(f=>f.canonical_base_sense_id===senseId||!f.canonical_base_sense_id&&f.base_meaning===choice.meaning);
    if(same.length>1)throw Error("Choose the exact reviewed complete verb family.");
    const saved=await db.rpc("review_complete_verb_base_family",{p_word:choice.wordId,p_sense:senseId,p_existing_family:same[0]?.family_key??null,p_actor:actor,p_source:"Owner-approved complete verb base; preserve deeper canonical morphology"});
    if(saved.error)throw Error("Could not approve the complete verb family: "+saved.error.message);
    const family=await approvedWorkbookFamily(db,saved.data);if(!family)throw Error("Complete verb family readback failed.");return family;
  }
  const currentParts = await db.from("teaching_dictionary_current_sense_morphology").select("id")
    .eq("canonical_word_id", choice.wordId).eq("sense_id", choice.senseId).maybeSingle();
  if (currentParts.error) throw new Error("Could not check the base parts.");
  if (!currentParts.data) {
    const parts = [{ id: choice.partId, kind: "base", sourceText: base, surfaceText: base, gloss: choice.meaning,
      displayRange: { start: 0, end: base.length } }];
    const approved = await db.rpc("approve_teaching_dictionary_word_parts", { p_request_id: randomUUID(), p_word_id: choice.wordId,
      p_sense_id: choice.senseId, p_parts: parts, p_joins: [], p_transformations: [], p_word_sum: generatedWordSum(parts, base), p_actor: actor });
    if (approved.error) throw new Error("The reviewed whole-base parts could not be approved.");
  }
  const existing = async () => {
    const result = await db.from("teaching_dictionary_families_with_current_meaning").select("family_key").eq("is_current_family", true)
      .eq("canonical_base_word_id", choice.wordId).eq("canonical_base_sense_id", choice.senseId)
      .order("revision", { ascending: false }).limit(1).maybeSingle();
    if (result.error) throw new Error("Could not check whether this family already exists.");
    return result.data?.family_key ? approvedWorkbookFamily(db, result.data.family_key) : null;
  };
  const prior = await existing();
  if (prior) return prior;
  const created = await db.rpc("create_reviewed_free_base_family_from_sense", {
    p_request_id: randomUUID(), p_base_word_id: choice.wordId, p_base_sense_id: choice.senseId,
    p_word_id: choice.wordId, p_word_sense_id: choice.senseId, p_component_part_id: choice.partId,
    p_relationship_kind: "free_base", p_reviewer: actor, p_source_reference: "Bulk review workbook family decision",
  });
  const family = created.error || typeof created.data !== "string"
    ? await existing() : await approvedWorkbookFamily(db, created.data);
  if (!family) throw new Error("The family could not be created. Check the reviewed base and its word parts.");
  return family;
}
