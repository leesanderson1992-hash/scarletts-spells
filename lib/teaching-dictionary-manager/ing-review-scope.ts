/** Published examples and complete bases support teaching without becoming targets.
 * Explicit review requests and assignments always retain their candidate review. */
export function groupIngReviewWords<T extends {
  wordId: string; displayWord: string; reviewRequested?: boolean;
  status: { relationshipApproved: boolean };
}>(input: {
  rows: readonly T[];
  targets: readonly { canonicalWordId: string; base: string }[];
  examples: readonly { canonicalWordId: string }[];
  excludedIds?: ReadonlySet<string>;
}) {
  const targetIds = new Set(input.targets.map(word => word.canonicalWordId));
  const baseNames = new Set(input.targets.map(word => word.base));
  const exampleIds = new Set(input.examples.map(word => word.canonicalWordId));
  const targets: T[] = [], supporting: T[] = [], outsideRoster: T[] = [];
  for (const row of input.rows) {
    // An old request cannot revive an owner's current Doesn't Apply choice.
    // Keep a still-published target visible until its removal is published.
    if (input.excludedIds?.has(row.wordId) && !targetIds.has(row.wordId)) continue;
    if (targetIds.has(row.wordId)) targets.push(row);
    else if ((exampleIds.has(row.wordId) || baseNames.has(row.displayWord))
      && !row.reviewRequested && !row.status.relationshipApproved) supporting.push(row);
    else outsideRoster.push(row);
  }
  return { targets, supporting, outsideRoster };
}
