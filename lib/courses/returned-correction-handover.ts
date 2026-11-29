/** A retry must not disappear when a return-to-child handover is incomplete. */
export function assertReturnedCorrectionHandoverReady(input: {
  issueIds: readonly string[];
  issues: readonly { id: string; issue_status: string }[];
  recordedIssueIds: ReadonlySet<string>;
}): void {
  const byId = new Map(input.issues.map(issue => [issue.id, issue]));
  if (new Set(input.issueIds).size !== input.issueIds.length || input.issueIds.some(id => {
    const issue = byId.get(id);
    return !issue || (issue.issue_status !== "sent_back_to_child" && !input.recordedIssueIds.has(id));
  })) throw new Error("RETURNED_CORRECTION_HANDOVER_INCOMPLETE");
}
