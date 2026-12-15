/** Scope inspection-summary invalidation to one parent's child. */
export function adleReviewWorkCacheTag(parentUserId: string, childId: string) {
  return `adle-review-inspection:${parentUserId}:${childId}`;
}
