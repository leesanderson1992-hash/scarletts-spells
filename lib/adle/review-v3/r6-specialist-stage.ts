import {pluralSkillForRoute} from '../plurals/definition';
import {preparePluralAssignment} from "../plurals/readiness-loader";
import {IRREGULAR_PAST_SKILL} from "../irregular-past/contracts";
import {prepareIrregularPastAssignment} from "../irregular-past/readiness-loader";
import {selectWithEdSoundsGroup} from "../ed-sounds/selection";
import {prepareEdSoundsAssignment} from "../ed-sounds/readiness-loader";
import type {EdSoundSkill} from "../ed-sounds/contracts";
import { readAllRows } from "../../supabase/read-all";
import { prepareGreekRootAssignment } from "../loaders/greek-root-assignment-loader";
import { GREEK_ROOT_SKILL } from "../morphology/greek-root-canonical";
import { latinRootRouteSelectedForChild, prepareLatinRootAssignment } from "../loaders/latin-root-assignment-loader";
import "server-only";
import { prepareComparativeAssignment } from "../inflection/readiness-loader";
import type { ComparativeMicroSkill } from "../inflection/contracts";
import { prepareIngAssignment } from "../ing/readiness-loader";
import { homophoneRouteSelectedForChild, prepareHomophoneAssignment } from "../homophone/readiness-loader";
import { contextualHomophoneRouteSelectedForChild, prepareContextualHomophoneAssignment } from "../homophone/convergence-readiness-loader";
import { validateFrozenConvergenceAssignment } from "../homophone/convergence-assignment";
import { weakVowelRouteSelectedForChild } from "../weak-vowel/readiness-loader";
import { prepareWeakVowelAssignment } from "../weak-vowel/assignment-writer";
import type { IngMicroSkill } from "../ing/contracts";

import type { SupabaseClient } from "@supabase/supabase-js";

import { planAssignmentPersistence } from "../assignment-persistence";
import { baseWordFamilyDemandUnavailable, prepareWeakVowelFallbackAfterBaseWordBlock } from "../base-word-weak-vowel-fallback";
import { composeDailyPlan } from "../daily-assignment-composer";
import {
  authorCompleteGenericSnapshotV3,
} from "../composable-lesson/generic-snapshot-v3-forward-authoring";
import { compileGenericLessonSnapshotV3 } from "../composable-lesson/generic-snapshot-v3-compiler";
import {
  compileDynamicAffixSpecialistSnapshotV3,
} from "../composable-lesson/specialist-snapshot-v3-compiler";
import {
  compileBaseWordSpecialistSnapshotV3,
  compileDynamicPrefixSpecialistSnapshotV3,
} from "../composable-lesson/specialist-snapshot-v3-prefix-base-compiler";
import { compileCompoundWordSpecialistSnapshotV3 } from "../composable-lesson/specialist-snapshot-v3-compiler";
import { loadDailyPlanFacts } from "../loaders/composer-facts-loader";
import { loadBaseWordFamilyPilotReadiness } from "../loaders/base-word-family-pilot-loader";
import { loadCompoundWordAssignmentReadiness } from "../loaders/compound-word-assignment-loader";
import {
  prepareDynamicAffixAssignment,
} from "../morphology/dynamic-affix-assignment-writer";
import {
  prepareDynamicPrefixAssignment,
  type DynamicPrefixQaProfileKey,
} from "../morphology/dynamic-prefix-assignment-writer";
import { resolveDynamicAffixLessonAuthorityV3 } from "../morphology/dynamic-affix-runtime";
import { resolveDynamicPrefixLessonAuthorityV2 } from "../morphology/dynamic-prefix-runtime";
import { resolveBaseWordFamilyLessonAuthorityV2 } from "../morphology/resolved-base-word-family-lesson-v2";
import { resolveCompoundWordFirstImpressionConfig } from "../morphology/resolved-compound-word-lesson-v2";
import { buildBaseWordFamilyPilotItems } from "../morphology/base-word-family-pilot-plan";
import { createPersistedRouteMetadataV2 } from "../composable-lesson/persisted-route-metadata";
import { persistedReleaseAuthority } from "../curriculum-release-activation";
import { persistedCompoundWordReleaseAuthority } from "../morphology/compound-word-release-loader";
import { buildCompoundWordAssignmentPlanV2 } from "../morphology/compound-word-assignment-plan-v2";
import { resolveParentManualAdleRoute } from "../today-assignment-service";
import type { AssignmentHeaderDraft, AssignmentItemDraft } from "../assignment-persistence";
import type { LearningItemFact } from "../learning-items";
import type { IsoDate } from "../review-scheduler";
import { validateCompiledSpecialistSnapshotV3 } from "../composable-lesson/specialist-snapshot-v3-validator";
import { isReviewOnlyR6Day, type FrozenReviewWorkloadR6 } from "./r6-specialist-eligibility";

type Client = SupabaseClient;

export type EnsureSpecialistStageR6Result =
  | { outcome: "ready"; assignmentId: string }
  | { outcome: "not_due"; assignmentId: string }
  | { outcome: "blocked"; assignmentId: string; blockerCode: string };

export async function resolveSpecialistRouteR6(input: {
  client: Client;
  childId: string;
  microSkillKey: string;
  environmentKey: "local" | "staging" | "production";
}): Promise<string | null> {
  if (input.microSkillKey === GREEK_ROOT_SKILL) return "greek_root_word_lab";
  if (await latinRootRouteSelectedForChild(input)) return "latin_root_word_lab";
  if (await contextualHomophoneRouteSelectedForChild(input)) return "homophone_contextual_choice";
  if (await weakVowelRouteSelectedForChild(input)) return "weak_vowel_word_lab";
  if (await homophoneRouteSelectedForChild(input)) return "homophone_word_lab";
  return resolveParentManualAdleRoute(input.microSkillKey);
}

function persistenceFor(input: {
  plan: ReturnType<typeof composeDailyPlan>;
  parentUserId: string;
}) {
  const persistence = planAssignmentPersistence(input.plan, {
    parentUserId: input.parentUserId,
    existingHeaders: [],
    generationTrigger: "parent_manual",
  });
  if (persistence.action !== "insert" || !persistence.header || persistence.items.length === 0) {
    throw new Error("r6_specialist_persistence_plan_invalid");
  }
  return persistence as typeof persistence & {
    action: "insert";
    header: NonNullable<typeof persistence.header>;
  };
}

async function append(input: {
  client: Client;
  assignmentId: string;
  snapshot: unknown;
  items: readonly AssignmentItemDraft[];
  learningItemIntakes?: readonly LearningItemFact[];
  lessonRouteMetadata: unknown;
}): Promise<EnsureSpecialistStageR6Result> {
  const validation = validateCompiledSpecialistSnapshotV3(input.snapshot);
  if (!validation.ok && !validateFrozenConvergenceAssignment(input.snapshot)
    && (input.snapshot as { route?: { routeId?: string } })?.route?.routeId !== "generic_composer") {
    return {
      outcome: "blocked",
      assignmentId: input.assignmentId,
      blockerCode: validation.blockers.map((entry) => entry.code).join(","),
    };
  }
  const routeId = (input.snapshot as { route?: { routeId?: string } })?.route?.routeId;
  const rpc = routeId === "greek_root_word_lab" ? "append_adle_greek_root_stage_r6" : routeId === "latin_root_word_lab" ? "append_adle_latin_root_stage_r6" : routeId === "homophone_contextual_choice" ? "append_adle_homophone_contextual_stage_r6" : routeId === "comparative_superlative_word_lab" ? "append_adle_comparative_stage_r6" : routeId === "irregular_plural_word_lab" ? "append_adle_plural_irregular_stage_r6" : routeId === "plural_ves_word_lab" ? "append_adle_plural_ves_stage_r6" : routeId === "plural_ies_word_lab" ? "append_adle_plural_ies_stage_r6" : routeId === "plural_es_word_lab" ? "append_adle_plural_es_stage_r6" : routeId === "plural_s_word_lab" ? "append_adle_plural_s_stage_r6" : routeId === "irregular_past_word_lab" ? "append_adle_irregular_past_stage_r6" : routeId === "ed_ending_sounds_word_lab" ? "append_adle_ed_sounds_stage_r6" : routeId === "ing_endings_word_lab" ? "append_adle_ing_stage_r6" : routeId === "homophone_word_lab" ? "append_adle_homophone_stage_r6" : routeId === "weak_vowel_word_lab" ? "append_adle_weak_vowel_stage_r6" : "append_adle_specialist_stage_r6";
  const result = await input.client.rpc(rpc, {
    p_daily_assignment_id: input.assignmentId,
    p_snapshot: input.snapshot,
    p_items: input.items,
    p_intakes: input.learningItemIntakes ?? [],
    p_lesson_route_metadata: input.lessonRouteMetadata,
  });
  if (result.error) throw new Error(`appendAdleSpecialistStageR6: ${result.error.message}`);
  return { outcome: "ready", assignmentId: input.assignmentId };
}

async function ensureSpecialistStageR6Internal(input: {
  userClient: Client;
  serviceClient: Client;
  parentUserId: string;
  childId: string;
  assignmentId: string;
  assignmentDate: string;
}): Promise<EnsureSpecialistStageR6Result> {
  const existing = await input.serviceClient.from("daily_assignments")
    .select("compiled_lesson_snapshot,parent_session_request_id")
    .eq("id", input.assignmentId)
    .eq("child_id", input.childId)
    .eq("parent_user_id", input.parentUserId)
    .maybeSingle();
  if (existing.error || !existing.data) throw new Error("r6_specialist_assignment_not_found");
  if (existing.data.compiled_lesson_snapshot !== null) {
    return { outcome: "ready", assignmentId: input.assignmentId };
  }
  const frozenResult = await input.serviceClient.from("adle_review_workloads_r6")
    .select("daily_assignment_id,child_id,assignment_date,due_count_at_start,session_cap_at_start,lesson_allowed_at_start,authority_version")
    .eq("daily_assignment_id", input.assignmentId).maybeSingle();
  if (frozenResult.error || !frozenResult.data) return {
    outcome: "blocked", assignmentId: input.assignmentId,
    blockerCode: "review_r6_frozen_workload_missing",
  };
  const frozen = frozenResult.data as FrozenReviewWorkloadR6;
  if (frozen.child_id !== input.childId || frozen.assignment_date !== input.assignmentDate) return {
    outcome: "blocked", assignmentId: input.assignmentId,
    blockerCode: "review_r6_frozen_workload_scope_invalid",
  };
  const reviewOnly = isReviewOnlyR6Day(frozen);
  console.info(JSON.stringify({
    event: "adle_r6_frozen_review_workload_gate",
    assignmentId: input.assignmentId,
    dueCountAtStart: frozen.due_count_at_start,
    sessionCapAtStart: frozen.session_cap_at_start,
    authorityVersion: frozen.authority_version,
    lessonAllowedAtStart: frozen.lesson_allowed_at_start,
    reviewOnlyCompletion: reviewOnly,
  }));
  // This decision belongs to the pre-review due cohort, not advanced per-word
  // dates or unchanged bundle dates at the time Review finishes.
  if (reviewOnly) {
    const completed = await input.serviceClient.rpc("complete_adle_review_only_session_r6", {
      p_daily_assignment_id: input.assignmentId,
    });
    if (completed.error) throw new Error(`completeReviewOnlySessionR6: ${completed.error.message}`);
    return { outcome: "not_due", assignmentId: input.assignmentId };
  }
  const specialistComposeOptions = { frozenReviewWorkload: {
    dueCount: frozen.due_count_at_start,
    sessionCap: frozen.session_cap_at_start,
    lessonAllowed: frozen.lesson_allowed_at_start,
  } };
  const { facts, wordStates } = await loadDailyPlanFacts(input.serviceClient, {
    childId: input.childId,
    today: input.assignmentDate as IsoDate,
    wordReadMode: "scoped",
  });
  if (existing.data.parent_session_request_id) {
    const { data: reservedAssignments, error: reservationError } = await readAllRows<{id:string}>(() => input.userClient.from("daily_assignments")
      .select("id,assignment_date,status").is("archived_at", null).eq("child_id",input.childId).eq("parent_user_id",input.parentUserId)
      .neq("id",input.assignmentId).in("assignment_generation_source",["adle_composer_v1","adle_base_word_family_pilot_v1"])
      .or(`status.neq.completed,assignment_date.eq.${input.assignmentDate}`).order("id"));
    if(reservationError)throw new Error("ADLE_LESSON_RESERVATIONS_UNAVAILABLE");
    const reservedIds=reservedAssignments.map(row=>row.id);
    if(reservedIds.length){
      const reservationItems=await readAllRows<{metadata:{microSkillKey?:string}|null}>(() => input.userClient.from("assignment_items").select("metadata")
        .eq("parent_user_id",input.parentUserId).in("daily_assignment_id",reservedIds).order("id"));
      if(reservationItems.error)throw new Error("ADLE_LESSON_RESERVATIONS_UNAVAILABLE");
      const reservedSkills=new Set((reservationItems.data ?? []).flatMap(row=>typeof row.metadata?.microSkillKey==="string"?[row.metadata.microSkillKey]:[]));
      facts.learningItems=facts.learningItems.filter(item=>!reservedSkills.has(item.microSkillKey));
    }
  }
  const selectionFacts = {
    learningItems: facts.learningItems.filter((item) => item.childId === input.childId),
    skillFamilyKeyBySkill: facts.skillFamilyKeyBySkill,
    prerequisiteKeysBySkill: facts.prerequisiteKeysBySkill,
    notYetSecureSkillKeys: facts.notYetSecureSkillKeys,
    frequencyBandByWordId: facts.frequencyBandByWordId,
    previousLessonFamilyKey: facts.previousLessonFamilyKey,
    homophoneThresholdMetSkillKeys: facts.homophoneThresholdMetSkillKeys,
  };
  const selection = selectWithEdSoundsGroup(selectionFacts);
  if (!selection.microSkillKey) {
    if (existing.data.parent_session_request_id) return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: "ADLE_PARENT_NO_UNRESERVED_READY_LESSON" };
    const completed = await input.serviceClient.rpc("complete_adle_review_only_session_r6", {
      p_daily_assignment_id: input.assignmentId,
    });
    if (completed.error) throw new Error(`completeReviewOnlySessionR6: ${completed.error.message}`);
    return { outcome: "not_due", assignmentId: input.assignmentId };
  }
  const selectedMicroSkillKey = selection.microSkillKey;

  const environmentKey = process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT === "staging" ? "staging"
    : process.env.NODE_ENV === "production" ? "production" : "local";
  let routeId = selection.sharedRouteId ?? await resolveSpecialistRouteR6({ client: input.serviceClient, childId: input.childId,
    microSkillKey: selectedMicroSkillKey, environmentKey });
  const allowStagingProfiles = process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT === "staging";
  let baseReadiness: Awaited<ReturnType<typeof loadBaseWordFamilyPilotReadiness>> | null = null;
  let weakVowelFallback: Awaited<ReturnType<typeof prepareWeakVowelAssignment>> | null = null;
  if (routeId === "base_word_lab") {
    baseReadiness = await loadBaseWordFamilyPilotReadiness({
      client: input.serviceClient, childId: input.childId,
      planDate: input.assignmentDate, requiredMicroSkillKey: selectedMicroSkillKey,
    });
    // The queue can select a large Base Word cluster whose reviewed family
    // release cannot yet supply two authentic families. Keep those needs in
    // the queue and check the next ranked skill for a complete governed lesson.
    if (baseWordFamilyDemandUnavailable(baseReadiness.readinessReason)) {
      weakVowelFallback = await prepareWeakVowelFallbackAfterBaseWordBlock({
        client: input.serviceClient, childId: input.childId, parentUserId: input.parentUserId,
        date: input.assignmentDate as IsoDate, blockedMicroSkillKey: selectedMicroSkillKey,
        selectionFacts, facts, environmentKey,
      });
      if (weakVowelFallback) routeId = "weak_vowel_word_lab";
    }
  }
  if (routeId === "homophone_contextual_choice") {
    const prepared = await prepareContextualHomophoneAssignment({ client: input.serviceClient,
      childId: input.childId, parentUserId: input.parentUserId, date: input.assignmentDate,
      microSkillKey: selectedMicroSkillKey, learningItems: facts.learningItems,
      wordStates, environmentKey });
    if (prepared.status !== "ready") return { outcome: "blocked", assignmentId: input.assignmentId,
      blockerCode: prepared.reason };
    return append({ client: input.serviceClient, assignmentId: input.assignmentId,
      snapshot: prepared.snapshot, items: prepared.items,
      lessonRouteMetadata: prepared.header.lessonRouteMetadata });
  }
  if (routeId === "greek_root_word_lab") {
    const prepared = await prepareGreekRootAssignment({ client: input.serviceClient,
      childId: input.childId, parentUserId: input.parentUserId, date: input.assignmentDate,
      microSkillKey: selectedMicroSkillKey, learningItems: facts.learningItems, environmentKey });
    if (prepared.status !== "ready") return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: prepared.reason };
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot: prepared.snapshot,
      items: prepared.items, lessonRouteMetadata: prepared.header.lessonRouteMetadata });
  }
  if (routeId === "latin_root_word_lab") {
    const prepared = await prepareLatinRootAssignment({ client: input.serviceClient,
      childId: input.childId, parentUserId: input.parentUserId, date: input.assignmentDate,
      microSkillKey: selectedMicroSkillKey, learningItems: facts.learningItems, environmentKey });
    if (prepared.status !== "ready") return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: prepared.reason };
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot: prepared.snapshot,
      items: prepared.items, lessonRouteMetadata: prepared.header.lessonRouteMetadata });
  }
  if (routeId === "weak_vowel_word_lab") {
    const prepared = weakVowelFallback ?? await prepareWeakVowelAssignment({ client: input.serviceClient,
      childId: input.childId, parentUserId: input.parentUserId, date: input.assignmentDate as IsoDate,
      microSkillKey: selectedMicroSkillKey, facts, environmentKey });
    if (prepared.status !== "ready") return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: prepared.reason };
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot: prepared.snapshot,
      items: prepared.items, lessonRouteMetadata: prepared.header.lessonRouteMetadata });
  }
  if (routeId === "homophone_word_lab") {
    const prepared = await prepareHomophoneAssignment({ client: input.serviceClient, childId: input.childId, parentUserId: input.parentUserId,
      date: input.assignmentDate, microSkillKey: selectedMicroSkillKey, learningItems: facts.learningItems, environmentKey });
    if (prepared.status !== "ready") return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: prepared.reason };
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot: prepared.snapshot,
      items: prepared.items, lessonRouteMetadata: prepared.header.lessonRouteMetadata });
  }
  if(pluralSkillForRoute(routeId)){
    const prepared=await preparePluralAssignment({client:input.serviceClient,childId:input.childId,parentUserId:input.parentUserId,date:input.assignmentDate,microSkillKey:pluralSkillForRoute(routeId)!,learningItems:facts.learningItems,environmentKey,allowOneWordBackup:true});
    if(prepared.status!=="ready")return {outcome:"blocked",assignmentId:input.assignmentId,blockerCode:prepared.reason};
    return append({client:input.serviceClient,assignmentId:input.assignmentId,snapshot:prepared.snapshot,items:prepared.items,lessonRouteMetadata:prepared.header.lessonRouteMetadata});
  }
  if(routeId==="irregular_past_word_lab"){
    const prepared=await prepareIrregularPastAssignment({client:input.serviceClient,childId:input.childId,parentUserId:input.parentUserId,date:input.assignmentDate,microSkillKey:IRREGULAR_PAST_SKILL,learningItems:facts.learningItems,environmentKey,allowOneWordBackup:true});
    if(prepared.status!=="ready")return {outcome:"blocked",assignmentId:input.assignmentId,blockerCode:prepared.reason};
    return append({client:input.serviceClient,assignmentId:input.assignmentId,snapshot:prepared.snapshot,items:prepared.items,lessonRouteMetadata:prepared.header.lessonRouteMetadata});
  }
  if(routeId==="ed_ending_sounds_word_lab"){
    const prepared=await prepareEdSoundsAssignment({client:input.serviceClient,childId:input.childId,parentUserId:input.parentUserId,date:input.assignmentDate,microSkillKey:selectedMicroSkillKey as EdSoundSkill,learningItems:facts.learningItems,environmentKey,allowOneWordBackup:selection.sharedWordBackup});
    if(prepared.status!=="ready")return {outcome:"blocked",assignmentId:input.assignmentId,blockerCode:prepared.reason};
    return append({client:input.serviceClient,assignmentId:input.assignmentId,snapshot:prepared.snapshot,items:prepared.items,lessonRouteMetadata:prepared.header.lessonRouteMetadata});
  }
  if (routeId === "ing_endings_word_lab") {
    const environmentKey = process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT === "staging" ? "staging" : process.env.NODE_ENV === "production" ? "production" : "local";
    const prepared = await prepareIngAssignment({ client: input.serviceClient, childId: input.childId, parentUserId: input.parentUserId,
      date: input.assignmentDate, microSkillKey: selectedMicroSkillKey as IngMicroSkill, learningItems: facts.learningItems, environmentKey });
    if (prepared.status !== "ready") return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: prepared.reason };
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot: prepared.snapshot, items: prepared.items, lessonRouteMetadata: prepared.header.lessonRouteMetadata });
  }
  if (routeId === "comparative_superlative_word_lab") {
    const environmentKey = process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT === "staging" ? "staging" : process.env.NODE_ENV === "production" ? "production" : "local";
    const prepared = await prepareComparativeAssignment({ client: input.serviceClient, childId: input.childId, parentUserId: input.parentUserId,
      date: input.assignmentDate, microSkillKey: selectedMicroSkillKey as ComparativeMicroSkill, learningItems: facts.learningItems, environmentKey });
    if (prepared.status !== "ready") return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: prepared.reason };
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot: prepared.snapshot, items: prepared.items, lessonRouteMetadata: prepared.header.lessonRouteMetadata });
  }
  if (routeId === "dynamic_prefix_word_lab") {
    const prepared = await prepareDynamicPrefixAssignment({
      userClient: input.userClient,
      serviceClient: input.serviceClient,
      parentUserId: input.parentUserId,
      childId: input.childId,
      planDate: input.assignmentDate,
      requiredProfileKey: selectedMicroSkillKey as DynamicPrefixQaProfileKey,
      allowStagingProfiles,
      generationTrigger: "parent_manual",
      r6AppendAssignmentId: input.assignmentId,
      r6SpecialistComposeOptions: specialistComposeOptions,
    });
    if (prepared.status !== "ready") return {
      outcome: "blocked", assignmentId: input.assignmentId,
      blockerCode: prepared.reason ?? prepared.status,
    };
    const persistence = persistenceFor({ plan: prepared.plan, parentUserId: input.parentUserId });
    const resolved = resolveDynamicPrefixLessonAuthorityV2(prepared.payload);
    if (!resolved) return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: "dynamic_prefix_authority_invalid" };
    const snapshot = compileDynamicPrefixSpecialistSnapshotV3({
      payload: resolved,
      selection: prepared.selection,
      compilerDecision: prepared.compilerDecision,
      header: persistence.header,
      items: persistence.items,
    });
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot,
      items: persistence.items, learningItemIntakes: persistence.learningItemIntakes,
      lessonRouteMetadata: persistence.header.lessonRouteMetadata });
  }
  if (routeId === "dynamic_affix_word_lab") {
    const prepared = await prepareDynamicAffixAssignment({
      userClient: input.userClient,
      serviceClient: input.serviceClient,
      parentUserId: input.parentUserId,
      childId: input.childId,
      planDate: input.assignmentDate,
      requiredProfileKey: selectedMicroSkillKey,
      allowStagingProfiles,
      generationTrigger: "parent_manual",
      r6AppendAssignmentId: input.assignmentId,
      r6SpecialistComposeOptions: specialistComposeOptions,
    });
    if (prepared.status !== "ready") return {
      outcome: "blocked", assignmentId: input.assignmentId,
      blockerCode: prepared.reason ?? prepared.status,
    };
    const persistence = persistenceFor({ plan: prepared.plan, parentUserId: input.parentUserId });
    const resolved = resolveDynamicAffixLessonAuthorityV3(prepared.payload);
    if (!resolved) return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: "dynamic_affix_authority_invalid" };
    const snapshot = compileDynamicAffixSpecialistSnapshotV3({
      payload: resolved, selection: prepared.selection,
      compilerDecision: prepared.compilerDecision,
      header: persistence.header, items: persistence.items,
    });
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot,
      items: persistence.items, learningItemIntakes: persistence.learningItemIntakes,
      lessonRouteMetadata: persistence.header.lessonRouteMetadata });
  }
  if (routeId === "base_word_lab") {
    const readiness = baseReadiness ?? await loadBaseWordFamilyPilotReadiness({
      client: input.serviceClient, childId: input.childId,
      planDate: input.assignmentDate, requiredMicroSkillKey: selectedMicroSkillKey,
    });
    if (!readiness.payload || !readiness.releaseAuthority) return {
      outcome: "blocked", assignmentId: input.assignmentId,
      blockerCode: readiness.readinessReason ?? "base_word_not_ready",
    };
    const rawItems = buildBaseWordFamilyPilotItems({
      payload: readiness.payload, parentUserId: input.parentUserId,
      childId: input.childId, planDate: input.assignmentDate,
      generationTrigger: "parent_manual",
    });
    const routeMetadata = createPersistedRouteMetadataV2("base_word_lab", persistedReleaseAuthority(readiness.releaseAuthority));
    const header: AssignmentHeaderDraft = {
      childId: input.childId, parentUserId: input.parentUserId,
      assignmentDate: input.assignmentDate as IsoDate,
      title: "ADLE Daily Plan", status: "pending",
      targetWords: readiness.payload.independentWords.map((word) => word.displayWord),
      reviewWords: [], assignmentGenerationSource: "adle_composer_v1",
      lessonRouteMetadata: routeMetadata,
    };
    const items: AssignmentItemDraft[] = rawItems.map((item) => ({
      ...item, status: "ready" as const,
      metadata: {
        ...item.metadata,
        planDate: input.assignmentDate as IsoDate,
        sectionKey: String(item.metadata.sectionKey), provenance: "base_word_family_release_v2",
        microSkillKey: readiness.payload!.microSkillKey,
        canonicalWordId: typeof item.metadata.canonicalWordId === "string" ? item.metadata.canonicalWordId : null,
        expectedEvidenceKind: item.metadata.sectionKey === "lesson_dictation" ? "dictation" : item.metadata.sectionKey === "lesson_production" ? "controlled_spelling" : "guided_task",
        adleLearningItemRef: typeof item.metadata.learningItemId === "string" ? item.metadata.learningItemId : null,
        composerPolicyVersion: "base_word_family_v1", schedulePolicyVersion: "base_word_family_v1",
      },
    }));
    const resolved = resolveBaseWordFamilyLessonAuthorityV2(readiness.payload);
    if (!resolved) return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: "base_word_authority_invalid" };
    const snapshot = compileBaseWordSpecialistSnapshotV3({
      payload: resolved, releaseAuthority: readiness.releaseAuthority, header, items,
    });
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot,
      items, lessonRouteMetadata: routeMetadata });
  }
  if (routeId === "compound_word_lab") {
    const readiness = await loadCompoundWordAssignmentReadiness({
      client: input.serviceClient, childId: input.childId,
      planDate: input.assignmentDate,
      microSkillKey: selectedMicroSkillKey as Parameters<typeof loadCompoundWordAssignmentReadiness>[0]["microSkillKey"],
    });
    if (!readiness.payload || !readiness.releaseAuthority) return {
      outcome: "blocked", assignmentId: input.assignmentId,
      blockerCode: readiness.readinessReason ?? "compound_word_not_ready",
    };
    const plan = buildCompoundWordAssignmentPlanV2(
      composeDailyPlan(facts, input.assignmentDate as IsoDate, specialistComposeOptions),
      readiness.payload,
      createPersistedRouteMetadataV2("compound_word_lab", persistedCompoundWordReleaseAuthority(readiness.releaseAuthority)),
    );
    const persistence = persistenceFor({ plan, parentUserId: input.parentUserId });
    const resolved = resolveCompoundWordFirstImpressionConfig(readiness.payload);
    if (!resolved) return { outcome: "blocked", assignmentId: input.assignmentId, blockerCode: "compound_word_authority_invalid" };
    const snapshot = compileCompoundWordSpecialistSnapshotV3({
      payload: resolved, releaseAuthority: readiness.releaseAuthority,
      header: persistence.header, items: persistence.items,
    });
    return append({ client: input.serviceClient, assignmentId: input.assignmentId, snapshot,
      items: persistence.items, learningItemIntakes: persistence.learningItemIntakes,
      lessonRouteMetadata: persistence.header.lessonRouteMetadata });
  }
  if (routeId !== null) return {
    outcome: "blocked", assignmentId: input.assignmentId,
    blockerCode: `r6_specialist_adapter_missing:${routeId}`,
  };

  const composed = composeDailyPlan(facts, input.assignmentDate as IsoDate, specialistComposeOptions);
  const lessonOnly = {
    ...composed,
    partOne: { dueQueue: [], presentationOrder: [], sections: [], skips: [] },
  };
  const authored = authorCompleteGenericSnapshotV3(facts, lessonOnly);
  if (!authored.ok) return {
    outcome: "blocked", assignmentId: input.assignmentId, blockerCode: authored.blockerCode,
  };
  const persistence = persistenceFor({ plan: authored.plan, parentUserId: input.parentUserId });
  const compiled = compileGenericLessonSnapshotV3({
    facts, plan: authored.plan, persistence,
  });
  if (!compiled.ok) return {
    outcome: "blocked", assignmentId: input.assignmentId,
    blockerCode: compiled.blockers.map((entry) => entry.code).join(","),
  };
  return append({ client: input.serviceClient, assignmentId: input.assignmentId,
    snapshot: compiled.snapshot, items: persistence.items,
    learningItemIntakes: persistence.learningItemIntakes,
    lessonRouteMetadata: persistence.header.lessonRouteMetadata });
}

export async function ensureSpecialistStageR6(input: {
  userClient: Client;
  serviceClient: Client;
  parentUserId: string;
  childId: string;
  assignmentId: string;
  assignmentDate: string;
}): Promise<EnsureSpecialistStageR6Result> {
  const retry = await input.serviceClient.rpc("retry_adle_specialist_generation_r6", {
    p_daily_assignment_id: input.assignmentId,
  });
  if (retry.error) throw new Error(`retryAdleSpecialistGenerationR6: ${retry.error.message}`);
  let result: EnsureSpecialistStageR6Result;
  try {
    result = await ensureSpecialistStageR6Internal(input);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown_error";
    result = {
      outcome: "blocked",
      assignmentId: input.assignmentId,
      blockerCode: `specialist_generation_error:${detail}`.slice(0, 240),
    };
  }
  if (result.outcome === "blocked") {
    const blocked = await input.serviceClient.rpc("block_adle_specialist_generation_r6", {
      p_daily_assignment_id: input.assignmentId,
      p_blocker_code: result.blockerCode,
    });
    if (blocked.error) throw new Error(`blockAdleSpecialistGenerationR6: ${blocked.error.message}`);
  }
  return result;
}
