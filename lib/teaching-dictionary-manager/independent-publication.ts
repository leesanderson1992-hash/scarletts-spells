/** Continue independent words or complete teaching groups after a rejection. */
export async function publishIndependentReviews<T>(items: readonly T[], publish: (item: T) => Promise<void>) {
  const published: T[] = [], blocked: { item: T; reason: string }[] = [];
  for (const item of items) {
    try { await publish(item); published.push(item); }
    catch (error) { blocked.push({ item, reason: error instanceof Error ? error.message : "This review could not publish. Its saved facts are retained." }); }
  }
  return { published, blocked };
}
export class BlockedPublicationReviews extends Error {
  constructor(message: string, readonly draftIds: readonly string[]) { super(message); }
}
export type BlockedReview = { draftId: string; reason: string };
/** Counters describe retained positions, so removing a rejected review cannot
 * skip or repeat a different word when a durable job resumes. */
export function retainPassingJobReviews(job: { draft_ids: string[]; word_ids?: string[]; checked_count: number;
  assigned_count: number; blocked_reviews?: BlockedReview[] }, rejected: readonly string[], reason: string) {
  const blocked = new Set(rejected);
  const indices = job.draft_ids.flatMap((id, index) => blocked.has(id) ? [] : [index]);
  const blocked_reviews = [...job.blocked_reviews ?? [], ...job.draft_ids.filter(id => blocked.has(id))
    .map(draftId => ({ draftId, reason }))];
  if (!indices.length) return { phase: "blocked", blocked_reviews, error: "No selected words are ready. Their saved reviews remain in Bulk review." };
  const checked_count = indices.filter(index => index < job.checked_count).length;
  const assigned_count = indices.filter(index => index < job.assigned_count).length;
  return { draft_ids: indices.map(index => job.draft_ids[index]),
    ...(job.word_ids ? { word_ids: indices.map(index => job.word_ids![index]) } : {}),
    checked_count, assigned_count, blocked_reviews, error: null,
    phase: checked_count < indices.length ? "checking" : assigned_count < indices.length ? "assigning" : "publishing" };
}
