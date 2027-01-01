import "server-only";

import { randomUUID } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { CanonicalPart } from "./canonical-morphology";
import type { DictionarySenseSet } from "./senses";
import { generatedWordSum } from "./authoring";
import { familyIdentityFeedback } from "./family-identity-feedback";
import { reviewedRetiredFamilyTarget } from "./reviewed-retired-family";
import { withCoreFamilySummaries } from "./core-family-summaries";

type Db = ReturnType<typeof createServiceRoleClient>;
export type WorkbookFamily = { key: string; base: string; meaning: string; coreMeaning?: string | null; partOfSpeech: string; kind: "free_base" | "bound_root" };
export type WorkbookBaseChoice = { wordId: string; senseId: string; partId: string; meaning: string; partOfSpeech: string; completeDerived?: boolean };

export class WorkbookFamilyReviewError extends Error {
  readonly reviewHref: string;
  constructor(key: string) {
    super("This older family link needs a fresh admin review. Existing Dictionary facts are kept.");
    this.reviewHref = `/admin/teaching-dictionary/families/history-review?family=${encodeURIComponent(key)}`;
  }
}
export type WorkbookFamilyContext = { wordId: string; senseId: string; componentPartId?: string; definition?: string; explicitDecision?: boolean };

export async function approvedWorkbookFamily(db: Db, key: string, includeRoots = false, context?: WorkbookFamilyContext, visited = new Set<string>()): Promise<WorkbookFamily | null> {
  if (visited.has(key)) throw new Error("This family's History links need review.");
  visited.add(key);
  const result = await db.from("teaching_dictionary_families_with_current_meaning")
    .select("family_key,base_lemma,base_meaning,base_part_of_speech,base_kind,review_status,canonical_family_key")
    .eq("family_key", key).order("revision", { ascending: false }).limit(1).maybeSingle();
  if (result.error) throw new Error("Could not read the approved word family.");
  const row = result.data ? (await withCoreFamilySummaries(db, [result.data]))[0] : null;
  if (row && (row.review_status === "retired" || row.canonical_family_key && row.canonical_family_key !== row.family_key)) {
    const disposition = await db.rpc("resolve_family_disposition_v2", { p_family: row.family_key,
      p_word: context?.wordId || null, p_sense: context?.senseId || null,
      p_component: context?.componentPartId ?? null, p_definition: context?.definition ?? null });
    if (disposition.error) throw new WorkbookFamilyReviewError(row.family_key);
    if (disposition.data?.handled) {
      const target = disposition.data.target ?? (!context ? await reviewedRetiredFamilyTarget(db, row.family_key) : null);
      return target ? approvedWorkbookFamily(db, target, includeRoots, context, visited) : null;
    }
    if (row.canonical_family_key && row.canonical_family_key !== row.family_key)
      return approvedWorkbookFamily(db, row.canonical_family_key, includeRoots, context, visited);
    const retained = await reviewedRetiredFamilyTarget(db, row.family_key);
    return retained ? approvedWorkbookFamily(db, retained, includeRoots, context, visited) : null;
  }
  if (row?.review_status === "approved" && context?.wordId && context.senseId && !context.explicitDecision) {
    const saved=await db.rpc("teaching_dictionary_reviewed_family_relationships_v1",{p_words:[context.wordId]});
    if(saved.error)throw new Error("Could not check the workbook row's existing reviewed relationships.");
    const known=new Set((saved.data??[]).filter((l:{sense_id:string;component_part_id:string})=>l.sense_id===context.senseId&&(!context.componentPartId||l.component_part_id===context.componentPartId))
      .map((l:{canonical_family_key:string})=>l.canonical_family_key));
    if(known.size&&!known.has(row.canonical_family_key??row.family_key))return null;
  }
  return row?.review_status === "approved" && (row.base_kind === "free_base" || (includeRoots && row.base_kind === "bound_root"))
    ? { key: row.family_key, base: row.base_lemma, meaning: row.base_meaning, coreMeaning: row.core_meaning, partOfSpeech: row.base_part_of_speech, kind: row.base_kind } : null;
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
  for (const row of await withCoreFamilySummaries(db, familyRows.data)) {
    if (seen.has(row.family_key)) continue;
    seen.add(row.family_key);
    if (row.review_status === "approved" && (row.base_kind === "free_base" || (includeRoots && row.base_kind === "bound_root")))
      families.push({ key: row.family_key, base: row.base_lemma, meaning: row.base_meaning, coreMeaning: row.core_meaning, partOfSpeech: row.base_part_of_speech, kind: row.base_kind });
  }
  return { families, ...reviewedBases, basePartOfSpeech };
}

export async function createWorkbookFamily(db: Db, actor: string, base: string, senseId: string,
  basePartOfSpeech: WorkbookBasePartOfSpeech = "verb") {
  const { bases } = await loadWorkbookBases(db, base, basePartOfSpeech);
  const choice = bases.find(item => item.senseId === senseId);
  if (!choice) throw new Error(`Choose a reviewed ${basePartOfSpeech ? basePartOfSpeech + " " : ""}meaning for the base.`);
  if(choice.completeDerived){
    const saved=await db.rpc("review_complete_verb_base_family",{p_word:choice.wordId,p_sense:senseId,p_existing_family:null,p_actor:actor,p_source:"Owner-approved complete verb base; preserve deeper canonical morphology"});
    if(saved.error)throw Error(familyIdentityFeedback(saved.error.message)??"Could not approve the complete verb family: "+saved.error.message);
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
  const created = await db.rpc("create_reviewed_free_base_family_from_sense", {
    p_request_id: randomUUID(), p_base_word_id: choice.wordId, p_base_sense_id: choice.senseId,
    p_word_id: choice.wordId, p_word_sense_id: choice.senseId, p_component_part_id: choice.partId,
    p_relationship_kind: "free_base", p_reviewer: actor, p_source_reference: "Bulk review workbook family decision",
  });
  if (created.error) throw new Error(familyIdentityFeedback(created.error.message)
    ?? "The family could not be saved. Check the reviewed base and its word parts.");
  const family = typeof created.data === "string" ? await approvedWorkbookFamily(db, created.data) : null;
  if (!family) throw new Error("The family could not be created. Check the reviewed base and its word parts.");
  return family;
}
