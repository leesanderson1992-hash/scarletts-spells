import { suffixSkillForNewWork } from "@/lib/adle/morphology/suffix-curriculum";
import { mergeSuffixAuthorityInputs } from "@/lib/adle/word-skill-relationships/suffix-skill-merge";
import {isRootReviewSkill} from "./root-workflow";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { loadRootBulkReview } from "./root-bulk-workflow";
import { latinRootReviewFeedback } from "./latin-root-review";
import { wordLessonProgress } from "./word-lesson-progress";
import type { WordRouteStatus } from "./word-route-status";

export async function loadWordLessonProgress(input: {
  db: SupabaseClient; environment: "staging" | "production"; wordId: string;
  assignedSkillKeys: string[]; routes: WordRouteStatus[];
}) {
  const { db, environment, wordId } = input;
  const [bundles, roots, requests, exclusions, decisions, bindings] = await Promise.all([
    loadReviewedMeaningBundles(db, [wordId]),
    db.from("teaching_dictionary_root_language_assignments").select("micro_skill_key,sense_id,assignment_role").eq("canonical_word_id", wordId),
    db.from("teaching_dictionary_lesson_review_requests").select("micro_skill_key").eq("environment_key", environment).eq("canonical_word_id", wordId),
    db.from("teaching_dictionary_bulk_review_exclusions").select("micro_skill_key").eq("environment_key", environment).eq("canonical_word_id", wordId),
    db.from("teaching_dictionary_pair_latest_decisions").select("id,micro_skill_key,action,sequence_number").eq("environment_key", environment).eq("canonical_word_id", wordId),
    db.from("teaching_dictionary_effective_lesson_sense_bindings").select("micro_skill_key,sense_id").eq("environment_key", environment).eq("canonical_word_id", wordId),
  ]);
  for (const result of [roots, requests, exclusions, decisions, bindings])
    if (result.error) throw new Error("Could not read this word’s lesson assignments.");
  const effectiveDecisions = mergeSuffixAuthorityInputs([], decisions.data!.map(row => ({
    id: row.id, canonicalWordId: wordId, microSkillKey: row.micro_skill_key,
    action: row.action, sequenceNumber: row.sequence_number,
  }))).decisions;
  for (const result of [requests, exclusions, bindings])
    for (const row of result.data ?? []) row.micro_skill_key = suffixSkillForNewWork(row.micro_skill_key);
  const pending = (requests.data ?? []) as { micro_skill_key: string }[];
  const keys = [...new Set([...input.assignedSkillKeys.map(suffixSkillForNewWork), ...roots.data!.map(r => r.micro_skill_key),
    ...pending.map(r => r.micro_skill_key), ...exclusions.data!.map(r => r.micro_skill_key),
    ...effectiveDecisions.filter(r => r.action === "deassign").map(r => r.microSkillKey)])];
  const rootReviews=new Map(await Promise.all(keys.filter(isRootReviewSkill).map(async skill=>[skill,await loadRootBulkReview(db,skill,wordId)] as const)));
  const bundle = bundles[0];
  return keys.flatMap(skillKey => (bundle?.senseSet.senses ?? [{ id: "" }]).map(sense => {
    const latin=isRootReviewSkill(skillKey)?rootReviews.get(skillKey):undefined;
    const latinRow=latin?.rows.find(r=>r.id===wordId);
    const group=latin?.reviewGroups.find(g=>g.rows.some(r=>r.id===wordId));
    const groupRow=group?.rows.find(r=>r.id===wordId);
    const excluded = exclusions.data!.some(r => r.micro_skill_key === skillKey) ||
      effectiveDecisions.some(r => r.microSkillKey === skillKey && r.action === "deassign");
    const feedback = isRootReviewSkill(skillKey) && latin && "facts" in latin
      ? latinRootReviewFeedback(bundle, sense.id, latin.facts.families,skillKey) : null;
    return wordLessonProgress({ skillKey, senseId: sense.id, bundle, excluded,
      assigned: input.assignedSkillKeys.some(key => suffixSkillForNewWork(key) === skillKey),
      boundSenseIds: bindings.data!.filter(r => r.micro_skill_key === skillKey).map(r => r.sense_id),
      route: input.routes.find(r => r.microSkillKey === skillKey),
      latinFamilies: latin && "facts" in latin ? latin.facts.families : undefined,
      nativeRootFacts: latinRow?.senseId === sense.id && "partsVerified" in latinRow ? {parts:latinRow.partsVerified,family:latinRow.familiesVerified,label:latinRow.families.map(f=>`${f.root} — ${f.meaning}`).join(" / ")} : undefined,
      latinStatus: latinRow?.senseId === sense.id ? group?.key : undefined,
      latinIssues: feedback ? [...feedback.spreadsheetFixes, ...feedback.lessonDevelopment] : latinRow?.issues ?? [],
      publicationIssues: isRootReviewSkill(skillKey) ? groupRow?.publicationRequirements : [],
      activated: latin && "headStatus" in latin ? latin.headStatus === "enabled" : Boolean(latin?.current.length),
    });
  }));
}
