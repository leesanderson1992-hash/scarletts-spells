import type { SupabaseClient } from "@supabase/supabase-js";

import type { AssignmentHeaderDraft, AssignmentItemDraft } from "../assignment-persistence";
import type { LearningItemFact } from "../learning-items";
import type { CompiledSpecialistSnapshotV3 } from "./specialist-snapshot-v3-contracts";
import { validateCompiledSpecialistSnapshotV3 } from "./specialist-snapshot-v3-validator";
import { resolveAdleRouteActivationEnvironment } from "../route-activation-environment";

export type SpecialistSnapshotV3PersistenceInput = {
  parentUserId: string;
  childId: string;
  planDate: string;
  header: AssignmentHeaderDraft;
  items: readonly AssignmentItemDraft[];
  intakes: readonly LearningItemFact[];
  snapshot: CompiledSpecialistSnapshotV3;
};

export interface SpecialistSnapshotV3PersistencePort {
  persist(input: Omit<SpecialistSnapshotV3PersistenceInput, "snapshot"> & {
    compiledLessonSnapshot: CompiledSpecialistSnapshotV3;
  }): Promise<string>;
}

export function supabaseSpecialistSnapshotV3PersistencePort(
  serviceClient: Pick<SupabaseClient, "rpc">,
): SpecialistSnapshotV3PersistencePort {
  return {
    async persist(input) {
      const routeId = input.compiledLessonSnapshot.route.routeId;
      const prefix = routeId === "dynamic_prefix_word_lab";
      const environmentKey = prefix ? resolveAdleRouteActivationEnvironment() : null;
      if (prefix && !environmentKey) throw new Error("persistSpecialistSnapshotV3:prefix environment unavailable");
      const rpc = routeId === "comparative_superlative_word_lab" ? "persist_adle_comparative_daily_plan_v3"
        : routeId === "irregular_plural_word_lab" ? "persist_adle_plural_irregular_daily_plan_v3"
        : routeId === "plural_ves_word_lab" ? "persist_adle_plural_ves_daily_plan_v3"
        : routeId === "plural_ies_word_lab" ? "persist_adle_plural_ies_daily_plan_v3"
        : routeId === "plural_es_word_lab" ? "persist_adle_plural_es_daily_plan_v3"
        : routeId === "plural_s_word_lab" ? "persist_adle_plural_s_daily_plan_v3"
        : routeId === "irregular_past_word_lab" ? "persist_adle_irregular_past_daily_plan_v3"
        : routeId === "ed_ending_sounds_word_lab" ? "persist_adle_ed_sounds_daily_plan_v3"
        : routeId === "ing_endings_word_lab" ? "persist_adle_ing_daily_plan_v3"
        : routeId === "greek_root_word_lab" ? "persist_adle_greek_daily_plan_v3"
        : routeId === "latin_root_word_lab" ? "persist_adle_latin_root_daily_plan_v3"
        : routeId === "weak_vowel_word_lab" ? "persist_adle_weak_vowel_daily_plan_v3"
        : prefix ? "persist_adle_dynamic_prefix_daily_plan_v3_current_pair"
        : routeId === "homophone_word_lab" ? "persist_adle_homophone_daily_plan_v3" : "persist_adle_specialist_daily_plan_v3";
      const { data, error } = await serviceClient.rpc(rpc, {
        ...(prefix ? { p_environment_key: environmentKey } : {}),
        p_parent_user_id: input.parentUserId,
        p_child_id: input.childId,
        p_plan_date: input.planDate,
        p_header: input.header,
        p_items: input.items,
        p_intakes: input.intakes,
        p_snapshot: input.compiledLessonSnapshot,
      });
      if (error) throw new Error(`persistSpecialistSnapshotV3:rpc:${error.message}`);
      if (typeof data !== "string" || data.length === 0) throw new Error("persistSpecialistSnapshotV3: RPC returned no assignment id");
      return data;
    },
  };
}

/** Reusable atomic specialist boundary; route-specific compilers validate first. */
export async function persistSpecialistSnapshotV3(
  port: SpecialistSnapshotV3PersistencePort,
  input: SpecialistSnapshotV3PersistenceInput,
): Promise<string> {
  const validation = validateCompiledSpecialistSnapshotV3(input.snapshot, {
    lessonRouteMetadata: input.header.lessonRouteMetadata,
    assignmentGenerationSource: input.header.assignmentGenerationSource,
    items: input.items.map((item) => ({
      sourceEntityId: item.sourceEntityId,
      position: item.position,
      sectionKey: item.metadata.sectionKey,
      canonicalWordId: item.metadata.canonicalWordId,
      templateKey: item.templateKey,
      targetWord: item.targetWord,
      promptData: item.promptData,
      metadata: item.metadata,
    })),
  });
  if (!validation.ok) throw new Error(`persistSpecialistSnapshotV3:validation:${validation.blockers.map((entry) => entry.code).join(",")}`);
  const baseWord = input.snapshot.route.routeId === "base_word_lab";
  if (input.header.childId !== input.childId
    || input.header.parentUserId !== input.parentUserId
    || input.header.assignmentDate !== input.planDate
    || input.header.title !== (baseWord ? "ADLE Base-word Family Pilot" : "ADLE Daily Plan")
    || input.header.status !== "pending"
    || input.header.assignmentGenerationSource !== (baseWord ? "adle_base_word_family_pilot_v1" : "adle_composer_v1")
    || input.items.length !== input.snapshot.assignment.itemCount
    || input.items.some((item, index) => item.childId !== input.childId
      || item.parentUserId !== input.parentUserId
      || item.metadata.planDate !== input.planDate
      || item.position !== index + 1
      || item.domainModule !== "spelling"
      || item.sourceType !== (baseWord ? "adle_base_word_family_pilot" : "adle_composer")
      || item.status !== "ready")
    || ((baseWord || input.snapshot.route.routeId === "comparative_superlative_word_lab" || (input.snapshot.route.routeId === "irregular_past_word_lab" || (input.snapshot.route.routeId === "plural_s_word_lab" || input.snapshot.route.routeId === "plural_es_word_lab" || input.snapshot.route.routeId === "plural_ies_word_lab" || input.snapshot.route.routeId === "plural_ves_word_lab" || input.snapshot.route.routeId === "irregular_plural_word_lab")) || input.snapshot.route.routeId === "ed_ending_sounds_word_lab" || input.snapshot.route.routeId === "ing_endings_word_lab" || input.snapshot.route.routeId === "homophone_word_lab" || input.snapshot.route.routeId === "weak_vowel_word_lab" || input.snapshot.route.routeId === "latin_root_word_lab" || input.snapshot.route.routeId === "greek_root_word_lab") && input.intakes.length !== 0)
    || input.intakes.some((intake) => intake.childId !== input.childId)) {
    throw new Error("persistSpecialistSnapshotV3: durable assignment identity mismatch");
  }
  const assignmentId = await port.persist({
    parentUserId: input.parentUserId,
    childId: input.childId,
    planDate: input.planDate,
    header: input.header,
    items: input.items,
    intakes: input.intakes,
    compiledLessonSnapshot: validation.snapshot,
  });
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignmentId)) {
    throw new Error("persistSpecialistSnapshotV3: persistence port returned an invalid assignment id");
  }
  return assignmentId;
}
