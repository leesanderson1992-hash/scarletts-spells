/** Canonical review replaces the older draft's repeat editorial sign-off.
 * Publication still performs its governed reviews and runtime checks. */
export function canonicalPrefixReviewMessages(input: {
  state: "needs_facts" | "ready_to_publish" | "current";
  issues: readonly string[];
  legacyBlockers: readonly string[];
  pending: boolean;
  pendingBlockers: readonly string[];
}) {
  const blockers = input.legacyBlockers.filter(message =>
    message !== "Editorial sign-off missing or stale");
  const facts = input.state === "needs_facts" ? input.issues : [];
  const ready = input.state === "ready_to_publish" || input.pending;
  return [...new Set([...facts, ...input.pendingBlockers, ...blockers,
    ...(input.state !== "needs_facts" && !input.pendingBlockers.length && !blockers.length && ready
      ? ["Approved Dictionary facts are ready. Publish the updated lesson version; no repeat fact approval is needed."] : []),
  ])];
}
