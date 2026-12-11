/** A rejected browser intent is not a saved publication plan. */
export class SuffixPreviewConflict extends Error {
  readonly name = "SuffixPreviewConflict";
  readonly code = "SUFFIX_PREVIEW_CHANGED";
  constructor(readonly submittedFingerprint: string, readonly currentFingerprint: string,
    readonly readyWords: number, readonly status: string) {
    super("The ready word selection has changed. Updating word status; saved approvals are retained.");
  }
}
