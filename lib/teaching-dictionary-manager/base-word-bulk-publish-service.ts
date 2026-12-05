import "server-only";
import { randomUUID } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { IDENTIFY_BASE_SKILL } from "./bulk-review-scope";
import { loadIdentifyBaseReview } from "./base-word-review";
import { canonicalBaseWordWorkflowEnabled } from "@/lib/adle/base-word-canonical-workflow";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import { loadBaseWordFamilyAnchors } from "@/lib/adle/loaders/base-word-family-anchors";
import { reuseApprovedLegacyDictionaryFacts } from "./reuse-approved-legacy-facts";
import { publishReadyBaseWords, type BasePublishResult } from "./base-word-bulk-publication";

/** Actor must come from admin authentication at the HTTP/action boundary. */
export async function publishReadyBaseWordBatch(choices: unknown, actorId: string): Promise<BasePublishResult> {
  if (!canonicalBaseWordWorkflowEnabled(ingReviewEnvironment()))
    return { publishedWordIds: [], alreadyActiveWordIds: [], blocked: [],
      error: "Canonical Base Word publishing is not enabled for this environment." };
  const db = createServiceRoleClient();
  let bases = new Map<string, string>();
  return publishReadyBaseWords(choices, {
    load: async () => {
      const review = await loadIdentifyBaseReview(db);
      bases = new Map(review.rows.flatMap(row => "baseWordId" in row && typeof row.baseWordId === "string" ? [[row.id, row.baseWordId]] : []));
      return review;
    },
    save: async selected => {
      const baseIds = [...new Set(selected.flatMap(row => bases.has(row.wordId) ? [bases.get(row.wordId)!] : []))];
      const modern = await loadBaseWordFamilyAnchors(db, baseIds);
      for (const id of baseIds.filter(id => !modern.some(anchor => anchor.wordId === id)))
        await reuseApprovedLegacyDictionaryFacts(db, actorId, id);
      return saveBulkSkillApprovalsAsActor({
      microSkillKey: IDENTIFY_BASE_SKILL, applyWordIds: selected.map(row => row.wordId),
      excludeWordIds: [], clearWordIds: [], deassignWordIds: [],
      senseIds: Object.fromEntries(selected.map(row => [row.wordId, row.senseId])),
      requestId: randomUUID(), sourceKind: "teaching_dictionary_word", workbookReadback: true,
      allowReassignment: false,
      }, actorId);
    },
  });
}
