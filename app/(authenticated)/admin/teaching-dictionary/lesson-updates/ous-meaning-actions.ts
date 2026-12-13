"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadPublishedWritingAssociations } from "@/lib/writing-engine/whole-writing/knowledge-repository";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { loadAbleIbleWorkbook, stageAbleIbleWord } from "@/lib/teaching-dictionary-manager/able-ible-review";
import { OUS_SKILL } from "@/lib/teaching-dictionary-manager/ous-meaning-activity";
import { saveOusMeaningChoice, loadOusMeaningActivityRows } from "@/lib/teaching-dictionary-manager/ous-meaning-choices";
import { loadLessonReviewRequests } from "@/lib/teaching-dictionary-manager/lesson-review-requests";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";

export async function saveOusMeaningActivity(form: FormData): Promise<{ ok: boolean; message: string; revision?: string }> {
  const actor = await requireAdminUser();
  try {
    const wordId = String(form.get("word_id") ?? ""), senseId = String(form.get("sense_id") ?? "");
    if (!isUuid(wordId) || !senseId) throw new Error("Choose a saved Dictionary meaning first.");
    const environment = ingReviewEnvironment();
    if (!environment) throw new Error("Lesson review is unavailable.");
    const db = createServiceRoleClient();
    const [requests, associations, vetoes, exclusion] = await Promise.all([
      loadLessonReviewRequests(db, OUS_SKILL), loadPublishedWritingAssociations(db, environment, [wordId]),
      loadCurrentPairDeassignments({ client: db, environmentKey: environment, pairs: [{ canonicalWordId: wordId, microSkillKey: OUS_SKILL }] }),
      db.from("teaching_dictionary_bulk_review_exclusions").select("canonical_word_id").eq("environment_key", environment).eq("micro_skill_key", OUS_SKILL).eq("canonical_word_id", wordId).maybeSingle(),
    ]);
    if (exclusion.error) throw new Error("Could not check this word’s assignment. Retry without changing your saved facts.");
    if (exclusion.data || vetoes.has(canonicalPairKey(wordId, OUS_SKILL)) || (!requests.has(wordId)
      && !associations.some(row => row.canonicalWordId === wordId && row.microSkillKey === OUS_SKILL && row.relationshipRole === "demonstrates" && row.rowStatus === "active")))
      throw new Error("Assign this word to -ous/-ious/-eous first. Saving a choice cannot restore a de-assigned word.");
    const rows = await loadOusMeaningActivityRows(db, [{ id: wordId, word: wordId }]);
    if (!rows.some(row => row.senseId === senseId)) throw new Error("Choose the current Dictionary teaching meaning. Your saved facts are retained.");
    const saved = await saveOusMeaningChoice(db, actor.id, { wordId, senseId, activity: form.get("meaning_activity"), expectedRevision: String(form.get("revision") ?? "") });
    let message = "Meaning activity saved. Dictionary approvals are unchanged. Publish applies the choice to new lessons.";
    try {
      const data = await loadAbleIbleWorkbook(db, [wordId], OUS_SKILL);
      const bundle = data.bundles.find(row => row.wordId === wordId), facts = data.suffixFacts.get(wordId);
      if (!bundle || !facts) throw new Error("Complete the missing Dictionary facts before publishing.");
      await stageAbleIbleWord(db, actor.id, bundle, senseId, facts, OUS_SKILL, true);
    } catch (error) {
      message = "Meaning activity saved; approvals retained. Before publishing: " + (error instanceof Error ? error.message : "resolve the remaining Dictionary facts in Bulk review.");
    }
    updateTag(TEACHING_DICTIONARY_EVIDENCE_TAG);
    revalidatePath("/admin/teaching-dictionary/lesson-updates");
    revalidatePath("/admin/teaching-dictionary/" + wordId);
    return { ok: true, revision: saved.revision, message };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not save this choice. Your facts are retained." };
  }
}
