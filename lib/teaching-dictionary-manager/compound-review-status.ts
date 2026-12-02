/** A saved, valid draft needs publication, not another facts review. */
export function compoundReviewStatusGroups<T extends { id: string; reviewStatus?: string }>(rows: readonly T[]) {
  return { ready: rows.filter(row => row.reviewStatus === "ready_to_publish"),
    needsInformation: rows.filter(row => row.reviewStatus !== "ready_to_publish") };
}
