import "server-only";
import { randomUUID } from "node:crypto";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WordDraftPayload } from "./contracts";
import type { DictionarySenseSet } from "./senses";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";

type Scope = { actor: string; skill: string; environment: "staging" | "production" };
type Selection = { wordId: string; payload: WordDraftPayload };

/** Persist the lesson meaning already selected in an approved suffix review.
 * A single approved meaning can be selected automatically in Preview, but the
 * atomic publisher and canonical runtime also require its durable connection.
 * Never restore a removed assignment or substitute changed Dictionary facts.
 */
export async function connectReviewedSuffixLessonSenses(db: SupabaseClient, scope: Scope, selections: Selection[]) {
  if (!selections.length) return;
  const ids = [...new Set(selections.map(item => item.wordId))];
  const [bindings, decisions, vetoes, facts] = await Promise.all([
    db.from("teaching_dictionary_effective_lesson_sense_bindings").select("canonical_word_id,sense_id")
      .eq("environment_key", scope.environment).eq("micro_skill_key", scope.skill).in("canonical_word_id", ids),
    db.from("teaching_dictionary_current_candidate_decisions").select("canonical_word_id,sense_id,action")
      .eq("environment_key", scope.environment).eq("micro_skill_key", scope.skill).in("canonical_word_id", ids),
    db.from("teaching_dictionary_pair_latest_decisions").select("canonical_word_id,action")
      .eq("environment_key", scope.environment).eq("micro_skill_key", scope.skill).in("canonical_word_id", ids),
    db.from("teaching_dictionary_reviewed_sense_sets").select("canonical_word_id,sense_set").in("canonical_word_id", ids),
  ]);
  if ([bindings, decisions, vetoes, facts].some(result => result.error))
    throw new Error("Could not check the saved lesson meaning connections. Your reviews are retained; retry.");
  const missing: Record<string, string> = {};
  for (const { wordId, payload } of selections) {
    const senseId = payload.skillSenseIds?.[scope.skill];
    const chosen = payload.senseSet?.senses.find(sense => sense.id === senseId);
    const current = facts.data?.find(row => row.canonical_word_id === wordId)?.sense_set as DictionarySenseSet | undefined;
    const approved = current?.senses.find(sense => sense.id === senseId);
    const pronunciation = payload.senseSet?.pronunciations.find(p => p.id === chosen?.pronunciationId) ?? null;
    const approvedPronunciation = current?.pronunciations.find(p => p.id === approved?.pronunciationId) ?? null;
    if (!senseId || !chosen || !approved || fingerprintSnapshotValue(chosen) !== fingerprintSnapshotValue(approved)
      || fingerprintSnapshotValue(pronunciation) !== fingerprintSnapshotValue(approvedPronunciation))
      throw new Error("The approved Dictionary meaning changed. Refresh Preview; saved approvals are retained.");
    if (vetoes.data?.some(row => row.canonical_word_id === wordId && row.action === "deassign")
      || decisions.data?.some(row => row.canonical_word_id === wordId && row.sense_id === senseId && row.action !== "approve"))
      throw new Error("This lesson assignment was removed. Assign the word again before publishing.");
    const existing = bindings.data?.filter(row => row.canonical_word_id === wordId) ?? [];
    if (existing.some(row => row.sense_id === senseId)) continue;
    if (existing.length)
      throw new Error("The selected lesson meaning changed. Refresh Preview before publishing.");
    missing[wordId] = senseId;
  }
  if (!Object.keys(missing).length) return;
  // Historical lesson membership and a saved draft do not establish a governed
  // assignment release. Reuse the normal assigner to establish both the pair
  // and selected meaning, under its fact, withdrawal and deassignment gates.
  const saved = await saveBulkSkillApprovalsAsActor({
    microSkillKey: scope.skill, applyWordIds: Object.keys(missing), senseIds: missing,
    excludeWordIds: [], clearWordIds: [], deassignWordIds: [],
    requestId: randomUUID(), allowReassignment: false, workbookReadback: true,
    sourceKind: "teaching_dictionary_word",
  }, scope.actor);
  if (!saved.ok || saved.blocked.length)
    throw new Error(saved.blocked[0]?.reason ?? saved.error ?? "Could not connect the saved lesson assignments. Your reviews are retained; retry.");
}
