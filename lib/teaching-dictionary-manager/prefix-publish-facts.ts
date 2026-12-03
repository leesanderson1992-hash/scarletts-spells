import "server-only";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { loadPrefixWorkbookQueue } from "./prefix-bulk-review";
import { canonicalPrefixRevalidationEnabled } from "./lesson-revalidation-scope";
import { loadLessonRevalidationBundles } from "./lesson-revalidation-source";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { revalidateLessonFacts } from "./lesson-fact-revalidation";
import { NEGATIVE_PREFIX_SKILL, prefixMeaningFromParts, prefixWorkbookChoice, prefixWorkbookChoiceForPart, type PrefixWorkbookSkill } from "./prefix-workbook";
type Db = ReturnType<typeof createServiceRoleClient>;
type QueueRow = Pick<Awaited<ReturnType<typeof loadPrefixWorkbookQueue>>[number], "id" | "wordId" | "payload" | "blockers">;
export async function currentPrefixBundle(db: Db, skill: PrefixWorkbookSkill, row: QueueRow) {
  const revalidate = canonicalPrefixRevalidationEnabled(skill);
  const [bundle] = await (revalidate ? loadLessonRevalidationBundles(db, [row.wordId]) : loadReviewedMeaningBundles(db, [row.wordId]));
  const route = row.payload.routeContents.find(route => route.microSkillKey === skill);
  const senseId = row.payload.skillSenseIds?.[skill];
  const meaning = revalidate ? prefixWorkbookChoiceForPart(skill,
    bundle?.analyses.find(analysis => analysis.senseId === senseId)?.parts[0])?.id : skill === NEGATIVE_PREFIX_SKILL
    ? prefixMeaningFromParts(bundle?.analyses.find(analysis => analysis.senseId === senseId)?.parts ?? [])?.id
    : route?.content.meaningBinKey;
  if (!bundle || !senseId || !route || typeof meaning !== "string" || !prefixWorkbookChoice(skill, meaning)
    || !revalidate && route.content.workbookSenseRevision !== bundle.sourceSenseReviewedAt)
    throw new Error("The reviewed word changed. Download a fresh workbook for this meaning.");
  if (revalidate) {
    const check = revalidateLessonFacts({ bundle, skill, selectedSenseId: senseId });
    if (check.status === "needs_facts") throw new Error(check.issues.join(" "));
  }
  return { bundle, senseId, meaning };
}
