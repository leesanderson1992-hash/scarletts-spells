export type SavedReviewTaskLink = { id: string; skillKey: string; detail: string; familyResolved: boolean };

/** The same saved dependency ID links Family to its lesson's existing review. */
export function savedReviewTaskHref(task: Pick<SavedReviewTaskLink, "id" | "skillKey">) {
  const params = new URLSearchParams({ skill: task.skillKey, view: "families", task: task.id });
  return `/admin/teaching-dictionary/lesson-updates?${params}#saved-review-task-${task.id}`;
}

export function savedReviewWordHref(wordId: string, senseId: string, familyResolved: boolean) {
  return `/admin/teaching-dictionary/${wordId}?sense=${encodeURIComponent(senseId)}#${familyResolved ? "td-skills" : "td-base-family"}`;
}
