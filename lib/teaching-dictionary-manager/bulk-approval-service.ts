import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import { loadNestedSuffixBases, nestedSuffixKey } from "./nested-suffix-base";
import { mergeSuffixAuthorityInputs } from "@/lib/adle/word-skill-relationships/suffix-skill-merge";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { suffixSkillForNewWork, suffixSkillReadKeys } from "@/lib/adle/morphology/suffix-curriculum";
import "server-only";
import { baseWordSkillForNewWork } from "@/lib/adle/base-word-skill-merge";
import {loadGreekRootLessonBulkReview} from "./greek-root-lesson-bulk-review";
import {GREEK_ROOT_REVIEW_SKILL} from "./greek-root-lesson-review";
import {isRootReviewSkill,latinRootReviewIssues} from "./latin-root-review";
import {loadReviewedMeaningBundles} from "./multi-sense-export";
import {loadCanonicalLatinRootFacts} from "@/lib/adle/loaders/latin-root-canonical-loader";
import { isSchwaWorkbookSkill } from "./weak-vowel-workbook";
import { canonicalBaseWordWorkflowEnabled } from "@/lib/adle/base-word-canonical-workflow";

import { generateIngWordFromOverview, usesIngOverviewRecipe } from "@/lib/teaching-dictionary-manager/ing-overview-recipe";
import { stageQueuedAffixReview } from "@/lib/teaching-dictionary-manager/lesson-review-affix";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { loadCanonicalWordSkillRelationshipAuthority } from "@/lib/adle/word-skill-relationships/repository";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { candidatePreviewAssociations, isUuid, reviewPairReadiness } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { loadPublishedWritingAssociations } from "@/lib/writing-engine/whole-writing/knowledge-repository";
import { loadWordSkillReviewControls } from "@/lib/writing-engine/whole-writing/knowledge-review-repository";
import { managerAssignedPairs } from "@/lib/teaching-dictionary-manager/bulk-review";
import { bulkSenseChoiceError } from "@/lib/teaching-dictionary-manager/bulk-sense-approval";
import type { DictionarySenseSet } from "@/lib/teaching-dictionary-manager/senses";
import { evaluateLessonCandidate, hasCandidateRule, IDENTIFY_BASE_SKILL,
  LESSON_CANDIDATE_RULE_REVISION } from "@/lib/teaching-dictionary-manager/lesson-candidate";
import { candidateFactsForSense, type CandidateAnalysisRow, type CandidateLinkRow } from
  "@/lib/teaching-dictionary-manager/candidate-sense-facts";
import { loadTeachingDictionaryEvidenceAuthority, loadTeachingDictionaryEvidenceAuthorityForWords } from "@/lib/teaching-dictionary-manager/evidence-authority";
import type { EnrichmentCandidate } from "@/lib/writing-engine/whole-writing/knowledge";

export type BulkApprovalResult = {
  ok: boolean;
  approvedCount: number;
  alreadyAssignedCount: number;
  excludedCount: number;
  clearedCount: number;
  deassignedCount: number;
  assigned: { id: string; removable: boolean }[];
  excluded: string[];
  readbackRequired?: boolean;
  /** Assignment readback contains only these affected words. */
  readbackWordIds?: string[];
  queuedCount?: number;
  approvedWordIds?: string[];
  blocked: { id: string; word: string; reason: string }[];
  error?: string;
};

const failed = (error: string, blocked: BulkApprovalResult["blocked"] = []): BulkApprovalResult => ({
  ok: false, approvedCount: 0, alreadyAssignedCount: 0, excludedCount: 0, clearedCount: 0,
  deassignedCount: 0, assigned: [], excluded: [], blocked, error,
});

export async function saveBulkSkillApprovalsAsActor(input: {
  microSkillKey: string;
  applyWordIds: string[];
  excludeWordIds: string[];
  clearWordIds: string[];
  deassignWordIds: string[];
  senseIds: Record<string, string>;
  requestId: string;
  workbookReadback?: boolean;
  /** Publishing an old draft must never act as an explicit reassignment. */
  allowReassignment?: boolean;
  queueForReview?: boolean;
  sourceKind?: "teaching_dictionary_bulk" | "teaching_dictionary_word" | "teaching_dictionary_import";
}, actorId: string): Promise<BulkApprovalResult> {
  const actor = { id: actorId };
  const environment = resolveAdleRouteActivationEnvironment();
  if (!environment) return failed("Evidence approval is not configured for this environment.");
  if (!input || typeof input !== "object" || typeof input.microSkillKey !== "string"
    || typeof input.requestId !== "string" || !isUuid(input.requestId)
    || !input.senseIds || typeof input.senseIds !== "object" || Array.isArray(input.senseIds)
    || !Array.isArray(input.applyWordIds) || !Array.isArray(input.excludeWordIds)
    || !Array.isArray(input.clearWordIds) || !Array.isArray(input.deassignWordIds)) {
    return failed("Select between 1 and 100 distinct words.");
  }
  input = { ...input, microSkillKey: baseWordSkillForNewWork(suffixSkillForNewWork(input.microSkillKey)) };
  let { applyWordIds, senseIds } = input;
  const { excludeWordIds, clearWordIds, deassignWordIds } = input;
  const queued: BulkApprovalResult["blocked"] = [];
  if (input.microSkillKey === "D4_SCHWA_MEDIAL_NATURAL_ACTUAL")
    return failed("This micro-skill has been replaced by final -al.");
  const allIds = [...applyWordIds, ...excludeWordIds, ...clearWordIds, ...deassignWordIds];
  if (allIds.length < 1 || allIds.length > 100 || allIds.some((id) => typeof id !== "string" || !isUuid(id))
    || new Set(allIds).size !== allIds.length) return failed("Select between 1 and 100 distinct words.");

  const db = createServiceRoleClient();
  const [skill, words, controls] = await Promise.all([
    db.from("micro_skill_catalog").select("micro_skill_key").eq("micro_skill_key", input.microSkillKey)
      .eq("is_active", true).eq("is_assignable", true).maybeSingle(),
    db.from("canonical_teaching_dictionary_words").select("id,display_word,row_status,review_status,source_name,source_url")
      .in("id", allIds),
    loadWordSkillReviewControls(db, environment),
  ]);
  if (skill.error || !skill.data) return failed("The micro-skill is no longer active and assignable.");
  if (words.error) return failed("Could not check the selected words. Please retry.");
  if (!controls.review_enabled || !controls.publication_enabled || !controls.withdrawal_enabled) {
    return failed("Evidence approval controls are disabled in this environment.");
  }
  const byId = new Map((words.data ?? []).map((word) => [word.id, word]));
  const invalid = allIds.flatMap((id) => {
    const word = byId.get(id);
    return word?.row_status === "active" && word.review_status === "approved_for_first_exposure" ? []
      : [{ id, word: word?.display_word ?? id, reason: "Word is no longer active and approved." }];
  });
  if (invalid.length) return failed("Resolve the blocked words before confirming.", invalid);
  if (Object.keys(input.senseIds).length !== applyWordIds.length
    || applyWordIds.some(id => typeof input.senseIds[id] !== "string"))
    return failed("Choose a reviewed meaning for every word being applied.");
  const hasRule = hasCandidateRule(input.microSkillKey)
    || input.microSkillKey === IDENTIFY_BASE_SKILL &&
      (environment === "staging" || canonicalBaseWordWorkflowEnabled(environment));
  const schwaReapproval = isSchwaWorkbookSkill(input.microSkillKey);
  const rootReview=isRootReviewSkill(input.microSkillKey);
  const snapshotFacts = hasRule || schwaReapproval || rootReview;
  if(input.microSkillKey===GREEK_ROOT_REVIEW_SKILL&&applyWordIds.length){
    const review=await loadGreekRootLessonBulkReview(db,senseIds);
    const blocked=applyWordIds.flatMap(id=>{const row=review.rows.find(r=>r.id===id&&r.senseId===senseIds[id]);const issues=row?.spreadsheetFixes??["Choose a reviewed Greek meaning and exact root-family components."];return issues.length?[{id,word:byId.get(id)?.display_word??id,reason:issues.join(" ")}]:[];});
    if(blocked.length)return failed("Complete the reviewed Greek facts before assigning these words.",blocked);
  } else if(isRootReviewSkill(input.microSkillKey)&&applyWordIds.length){
    const rootSkill=input.microSkillKey;
    const roots=await db.from("teaching_dictionary_root_skill_families").select("family_key").eq("micro_skill_key",input.microSkillKey);
    if(roots.error)return failed("Could not check root family origins.");
    const [facts,bundles]=await Promise.all([loadCanonicalLatinRootFacts(db,roots.data.map(r=>r.family_key),input.microSkillKey),loadReviewedMeaningBundles(db,applyWordIds)]);
    const blocked=applyWordIds.flatMap(id=>{const issues=latinRootReviewIssues(bundles.find(b=>b.wordId===id),senseIds[id],facts.families,rootSkill);return issues.length?[{id,word:byId.get(id)?.display_word??id,reason:issues.join(" ")}]:[];});
    if(blocked.length)return failed("Complete the reviewed root lesson facts before assigning these words.",blocked);
  }
  const expectedFacts: Record<string, { senseId: string; senseSet: DictionarySenseSet;
    morphologyId: string; morphologySource: "legacy" | "sense"; familyLinkIds: string[] }> = {};
  if (applyWordIds.length) {
    const [reviewed, morphology, familyLinks, senseAnalyses, senseFamilyLinks] = await Promise.all([
      db.from("teaching_dictionary_reviewed_sense_sets")
        .select("canonical_word_id,sense_set").in("canonical_word_id", applyWordIds),
      snapshotFacts ? db.from("canonical_teaching_dictionary_word_morphology")
        .select("id,canonical_word_id,morphology_parts,morphology_joins,morphology_transformations,analysis_status,review_status,word_sum,created_at")
        .in("canonical_word_id", applyWordIds).eq("row_status", "active")
        .order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
      snapshotFacts ? db.from("teaching_dictionary_current_sense_family_links")
        .select("id,canonical_word_id,sense_id,family_key,component_part_id,relationship_kind")
        .in("canonical_word_id", applyWordIds) : Promise.resolve({ data: [], error: null }),
      snapshotFacts ? db.from("teaching_dictionary_current_sense_morphology")
        .select("id,canonical_word_id,sense_id,morphology_parts,morphology_joins,morphology_transformations,word_sum")
        .in("canonical_word_id", applyWordIds) : Promise.resolve({ data: [], error: null }),
      snapshotFacts ? reviewedSpellingFamilyMemberships(db, { wordIds: applyWordIds })
        .select("id,canonical_word_id,sense_id,sense_morphology_id,family_key,component_part_id,relationship_kind,base_meaning")
        .in("canonical_word_id", applyWordIds) : Promise.resolve({ data: [], error: null }),
    ]);
    if (reviewed.error || morphology.error || familyLinks.error || senseAnalyses.error || senseFamilyLinks.error)
      return failed("Could not check current reviewed lesson facts. Please retry.");
    const byWord = new Map((reviewed.data ?? []).map(row => [row.canonical_word_id,
      row.sense_set as DictionarySenseSet]));
    const morphologyByWord = new Map<string, NonNullable<typeof morphology.data>[number]>();
    for (const row of morphology.data ?? []) if (!morphologyByWord.has(row.canonical_word_id))
      morphologyByWord.set(row.canonical_word_id, row);
    if (input.queueForReview && (environment === "staging" || environment === "production")) {
      senseIds = Object.fromEntries(applyWordIds.map(id => {
        const senses = byWord.get(id)?.senses ?? [];
        const choice = senses.find(sense => sense.id === senseIds[id])?.id;
        return [id, choice ?? (!senseIds[id] && senses.length === 1 ? senses[0].id : "")];
      }));
      const saved = await db.from("teaching_dictionary_lesson_review_requests").upsert(applyWordIds.map(id => ({
        environment_key: environment, micro_skill_key: input.microSkillKey,
        canonical_word_id: id, sense_id: senseIds[id] || null, request_id: input.requestId, requested_by: actor.id,
      })), { ignoreDuplicates: true, onConflict: "environment_key,micro_skill_key,canonical_word_id,request_id" });
      if (saved.error) return failed("Could not save the lesson selection. Please retry.");
    }
    const nested = await loadNestedSuffixBases(db, input.microSkillKey, (senseAnalyses.data ?? []).flatMap(a =>
      (senseFamilyLinks.data ?? []).filter(l => l.canonical_word_id === a.canonical_word_id && l.sense_id === a.sense_id && l.sense_morphology_id === a.id && l.relationship_kind === "derived").map(l => ({
        wordId: a.canonical_word_id, displayWord: byId.get(a.canonical_word_id)!.display_word, senseId: a.sense_id, parts: a.morphology_parts as import("./canonical-morphology").CanonicalPart[], joins: a.morphology_joins as unknown[], familyKey: l.family_key, componentPartId: l.component_part_id }))));
    const blocked = applyWordIds.flatMap(id => {
      const word = byId.get(id)!;
      const selected = morphologyByWord.get(id);
      const facts = candidateFactsForSense({ wordId: id, senseId: senseIds[id],
        senseSet: byWord.get(id) ?? null,
        legacyMorphology: selected ? { id: selected.id, parts: selected.morphology_parts,
          joins: selected.morphology_joins, transformations: selected.morphology_transformations ?? [], analysisStatus: selected.analysis_status,
          reviewStatus: selected.review_status, wordSum: selected.word_sum } : null,
        legacyLinks: (familyLinks.data ?? []) as CandidateLinkRow[],
        senseAnalyses: (senseAnalyses.data ?? []) as CandidateAnalysisRow[],
        senseLinks: (senseFamilyLinks.data ?? []) as CandidateLinkRow[] });
      const candidateInput = {
        suffixNestedBase: nested.get(nestedSuffixKey({ wordId: id, senseId: senseIds[id] })),
        wordId: id, displayWord: word.display_word, skillKey: input.microSkillKey,
        senseId: senseIds[id], senseSet: byWord.get(id) ?? null,
        morphology: facts.morphology, familyLinks: facts.familyLinks,
      };
      const candidate = input.sourceKind === "teaching_dictionary_import" && usesIngOverviewRecipe(input.microSkillKey)
        ? generateIngWordFromOverview({ ...candidateInput,
            provenance: { sourceName: word.source_name, sourceUrl: word.source_url } })
        : hasRule ? evaluateLessonCandidate(candidateInput) : null;
      const reason = candidate && candidate.status !== "ready"
        ? candidate.issues[0]?.message ?? "This word does not match this lesson rule."
        : bulkSenseChoiceError({ wordId: id, displayWord: word.display_word,
          senseSet: byWord.get(id) ?? null, senseId: senseIds[id] });
      if (reason) return [{ id, word: word.display_word, reason }];
      if (schwaReapproval && !facts.morphologyId) return [{ id, word: word.display_word, reason: "Approve the selected meaning’s word parts before publishing." }];
      if ((candidate || schwaReapproval || rootReview) && facts.morphologyId && byWord.has(id)) expectedFacts[id] = {
        senseId: senseIds[id], senseSet: byWord.get(id)!,
        morphologyId: facts.morphologyId, morphologySource: facts.source,
        familyLinkIds: facts.familyLinkIds,
      };
      return [];
    });
    if (blocked.length) {
      if (!input.queueForReview || (environment !== "staging" && environment !== "production"))
        return failed("Review the selected meanings before confirming.", blocked);
      queued.push(...blocked);
      const blockedIds = new Set(blocked.map(row => row.id));
      applyWordIds = applyWordIds.filter(id => !blockedIds.has(id));
      senseIds = Object.fromEntries(applyWordIds.map(id => [id, senseIds[id]]));
    }
  }

  try {
    // Imports apply explicit word–skill pairs. The scoped authority still
    // checks their identity, historical sources, withdrawals and deassignments.
    const scopedIds = input.queueForReview || input.workbookReadback && (input.sourceKind === "teaching_dictionary_import" || input.sourceKind === "teaching_dictionary_word") ? allIds : undefined;
    const [existing, decisions] = await Promise.all([
      loadPublishedWritingAssociations(db, environment, scopedIds),
      db.from("teaching_dictionary_pair_latest_decisions")
        .select("id,canonical_word_id,micro_skill_key,action,sequence_number").eq("environment_key", environment)
        .in("micro_skill_key", suffixSkillReadKeys(input.microSkillKey)).in("canonical_word_id", allIds),
    ]);
    const effective = new Set<string>();
    if (deassignWordIds.length || excludeWordIds.length) {
      const current = await loadCanonicalWordSkillRelationshipAuthority({
        client: db, environmentKey: environment, suffixProjection: "authoring", explicitReviewedAssociations: existing, canonicalWordIds: scopedIds,
      });
      for (const row of current.relationships)
        if (row.microSkillKey === input.microSkillKey) effective.add(row.canonicalWordId);
    }
    if (deassignWordIds.some(id => !effective.has(id))) return failed("A selected word is no longer assigned. Reload and retry.");
    if (decisions.error) return failed("Could not check saved de-assignments. Please retry.");
    const suppressed = new Set(mergeSuffixAuthorityInputs([], (decisions.data ?? []).map(row => ({
      id: row.id, canonicalWordId: row.canonical_word_id, microSkillKey: row.micro_skill_key,
      action: row.action as "deassign" | "restore", sequenceNumber: row.sequence_number,
    }))).decisions.filter(row => row.action === "deassign").map(row => row.canonicalWordId));
    if (input.allowReassignment === false && applyWordIds.some(id => suppressed.has(id)))
      return failed("This word was de-assigned from this lesson. Explicitly assign it again before publishing.");
    let restoreIds = input.allowReassignment === false ? [] : applyWordIds.filter((id) => suppressed.has(id));
    const activeReviewedPairs = new Set(existing.filter((row) => row.microSkillKey === input.microSkillKey
      && row.relationshipRole === "demonstrates" && row.rowStatus === "active")
      .map((row) => row.canonicalWordId));
    // A historical effective word–skill relationship without an active reviewed
    // release still needs one governed publication before its sense can bind.
    let newIds = applyWordIds.filter((id) => !activeReviewedPairs.has(id));
    const deassignIds = [...new Set([...deassignWordIds, ...excludeWordIds.filter((id) => effective.has(id))])];
    let authorityFingerprint: string | null = null;
    if (newIds.length) {
      const prepared = await db.rpc("prepare_teaching_dictionary_bulk_skill_approvals", {
        p_environment: environment, p_skill_key: input.microSkillKey,
        p_word_ids: newIds, p_actor: actor.id, p_request_id: input.requestId,
      });
      if (prepared.error || !Array.isArray(prepared.data) || prepared.data.length !== newIds.length) {
        return failed("Could not prepare the approval batch. No words were approved.");
      }
      const packageByWord = new Map((prepared.data as { canonical_word_id: string; package_id: string }[])
        .map((row) => [row.canonical_word_id, row.package_id]));
      const candidates: EnrichmentCandidate[] = newIds.map((id) => ({
        canonicalWordId: id, microSkillKey: input.microSkillKey, relationshipRole: "demonstrates",
        method: "deterministic_candidate",
        sourceReference: `Teaching Dictionary Manager human bulk approval: ${id}:${input.microSkillKey}`,
        licenceReference: "internal_authored",
      }));
      const previewAssociations = candidates.flatMap((candidate) => {
        const packageId = packageByWord.get(candidate.canonicalWordId);
        return packageId ? candidatePreviewAssociations(packageId, [candidate]) : [];
      });
      if (previewAssociations.length !== newIds.length) return failed("Could not verify the approval batch. No words were approved.");
      const previewFor = (associations: typeof previewAssociations) => loadCanonicalWordSkillRelationshipAuthority({
        client: db, environmentKey: environment, suffixProjection: "authoring",
        explicitReviewedAssociations: [...existing, ...associations], canonicalWordIds: scopedIds,
        ignorePairDecisionsFor: restoreIds.map((id) => ({ canonicalWordId: id, microSkillKey: input.microSkillKey })),
      });
      const preview = await previewFor(previewAssociations);
      const blocked = candidates.flatMap((candidate) => {
        const packageId = packageByWord.get(candidate.canonicalWordId)!;
        const result = reviewPairReadiness(preview, packageId, candidate, 0);
        return result.ready ? [] : [{ id: candidate.canonicalWordId,
          word: byId.get(candidate.canonicalWordId)?.display_word ?? candidate.canonicalWordId,
          reason: result.reasons.join(", ").replaceAll("_", " ") }];
      });
      if (blocked.length) {
        if (!input.queueForReview) return failed("Resolve the blocked words before confirming. No words were approved.", blocked);
        queued.push(...blocked);
        const blockedIds = new Set(blocked.map(row => row.id));
        applyWordIds = applyWordIds.filter(id => !blockedIds.has(id));
        newIds = newIds.filter(id => !blockedIds.has(id));
        restoreIds = restoreIds.filter(id => !blockedIds.has(id));
        senseIds = Object.fromEntries(applyWordIds.map(id => [id, senseIds[id]]));
        for (const id of blockedIds) delete expectedFacts[id];
        if (newIds.length) authorityFingerprint = (await previewFor(previewAssociations.filter(
          row => row.canonicalWordId !== null && !blockedIds.has(row.canonicalWordId)))).reconciliation.sourceFingerprint;
      } else authorityFingerprint = preview.reconciliation.sourceFingerprint;
    }

    const reconciled = applyWordIds.length || excludeWordIds.length || clearWordIds.length || deassignWordIds.length
      ? await db.rpc("reconcile_teaching_dictionary_bulk_review_v6", {
      p_environment: environment, p_skill_key: input.microSkillKey,
      p_publish_ids: newIds, p_exclude_ids: excludeWordIds,
      p_clear_ids: [...clearWordIds, ...applyWordIds],
      p_deassign_ids: deassignIds, p_restore_ids: restoreIds,
      p_sense_ids: senseIds,
      p_actor: actor.id, p_request_id: input.requestId,
      p_authority_fingerprint: authorityFingerprint,
      p_rule_revision: LESSON_CANDIDATE_RULE_REVISION,
      p_expected_facts: expectedFacts,
      p_source_kind: input.sourceKind ?? "teaching_dictionary_bulk",
    }) : { error: null, data: 0 };
    if (reconciled.error || reconciled.data !== newIds.length) {
      return failed("The batch result could not be confirmed. Retry with the same selection.");
    }
    if (input.queueForReview && applyWordIds.length) {
      queued.push(...await stageQueuedAffixReview(db, actor.id, input.microSkillKey, senseIds, byId));
    }
    const summary = { ok: true, approvedCount: newIds.length, alreadyAssignedCount: applyWordIds.length - newIds.length,
      excludedCount: excludeWordIds.length, clearedCount: clearWordIds.length,
      deassignedCount: deassignIds.length, blocked: queued, queuedCount: queued.length, approvedWordIds: applyWordIds };
    // The workbook returns its affected words' release status separately.
    if (scopedIds && !input.queueForReview) return { ...summary, assigned: [], excluded: [] };
    try {
      const saved = scopedIds
        ? await loadTeachingDictionaryEvidenceAuthorityForWords(db, environment, scopedIds)
        : await loadTeachingDictionaryEvidenceAuthority(db, environment);
      const excluded: string[] = [];
      for (let start = 0; ; start += 500) {
        const query = db.from("teaching_dictionary_bulk_review_exclusions")
          .select("canonical_word_id").eq("environment_key", environment).in("micro_skill_key", suffixSkillReadKeys(input.microSkillKey))
          .order("canonical_word_id").range(start, start + 499);
        const page = await (scopedIds ? query.in("canonical_word_id", scopedIds) : query);
        if (page.error) throw page.error;
        excluded.push(...(page.data ?? []).map((row) => row.canonical_word_id));
        if ((page.data?.length ?? 0) < 500) break;
      }
      const vetoes = await loadCurrentPairDeassignments({ client: db, environmentKey: environment,
        pairs: excluded.map(canonicalWordId => ({ canonicalWordId, microSkillKey: input.microSkillKey })) });
      return { ...summary, ...(scopedIds ? { readbackWordIds: scopedIds } : {}),
        assigned: managerAssignedPairs(saved.relationships).filter((pair) => pair.microSkillKey === input.microSkillKey)
          .map((pair) => ({ id: pair.wordId, removable: pair.removable })),
        excluded: [...new Set(excluded)].filter(id => vetoes.has(canonicalPairKey(id, input.microSkillKey))) };
    } catch {
      return { ...summary, assigned: [], excluded: [], readbackRequired: true };
    }
  } catch {
    return failed("The approval check failed. No new approvals were saved.");
  }
}
