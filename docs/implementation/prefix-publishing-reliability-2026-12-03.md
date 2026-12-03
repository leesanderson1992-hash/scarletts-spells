# Prefix publishing reliability — 3 December 2026

The owner reported that un- Bulk review crashes after every Publish. Production was b4140710c2b81c1726d2f6f37fbf050a90ef3990.

## Findings

The prefix form still called a synchronous server action. It prepared/reprepared every selected word, reviewed and assigned the group, compiled preflight, launched, verified, invalidated evidence and redirected into another expensive server render. It did not use the resumable publisher previously implemented for compounds.

The preview render called loadSpecialistBulkReview (including full lesson readiness) and separately loaded the pending prefix queue again. An authenticated fresh Production preview stalled on Loading words while an already-loaded tab displayed successful publication and subsequent review controls. No matching preview exception was returned by the runtime-log query. ROOT_LANGUAGE_ASSIGNMENTS_READ_FAILED was logged on a separate word editor; that is not established as the preview failure's cause. The precise historical failing database request remains unproven.

## Implementation

Prefixes now follow the existing compound publisher's saved-job architecture, with one word per checking/assignment request and separate launch/verification requests. The native compiler and launch gates remain in place. The old server-action export starts a saved job rather than running a publication synchronously.

The staging and launch RPCs save their receipts atomically with their writes. Job leases prevent concurrent processing; a partial unique index prevents simultaneous jobs for the same lesson. Stable approval request IDs make approval retries idempotent. Lost preparation or launch replies resume from saved state. Transient verification errors retain the committed release for retry; successful reads showing mismatched facts roll back.

The client displays progress, Pause and Resume. Errors stay inside the publishing panel. Completion does not automatically refresh the heavy review page. A separate /admin/teaching-dictionary/lesson-updates/publish?skill=... recovery page loads saved progress without the review queue.

Audited canonical prefix status renders use native selectable words, assignments, pending drafts and staged-only words without running compiler preflight. The pending queue is reused by the page. Publication still runs full readiness and refuses unrelated reviewed candidates. Unreviewed facts, selected meanings and deliberate deassignments keep their existing checks.

## Verification

- TypeScript and targeted ESLint passed.
- Processor regression: 30-word job, one-word steps, interrupted checks, ownership, changed facts, unrelated candidates, lost preparation response, lost launch response, transient verification retry, mismatch rollback and no duplicate launch.
- API regression: admin access, same-origin writes, validation, actor/environment scope and recoverable non-leaking error response.
- Real staging SQL transaction: atomic preparation/retry, ownership, lease exclusion, exact selected versions, atomic launch receipt and duplicate-launch guard. The native launch was isolated for this transaction regression; all transaction changes rolled back.
- Native staging proof: disposable existing unclip fixture received a changed approved meaning, then the actual processor completed checking, assignment, native preflight, launch and runtime verification. Step durations were approximately 2.1s, 1.4s, 1.6s and 0.8s. Saved readback and completion retry retained the same launch receipt. The synthetic launch was rolled back and original approved fixture facts and native meaning restored.
- Existing un- canonical/example, unchanged Active import and workbook identity regressions passed.
- Read-only staging comparison retained identical Active and review word IDs after preserving staged-only words. Specialist review requests decreased from 161 to 144 and response bytes from about 2.25MB to 2.01MB; this excludes the additional duplicate queue load removed from the old page. Wall-clock results varied and do not establish a latency improvement.

The native proof used actual staging database and application functions in a CLI harness with Next cache hooks stubbed. It was not browser-driven publishing, learner Finish evidence or audio playback testing. Production has not been migrated or deployed by these tests. The staging migration is applied.

## Follow-up found during Production verification

The first release was promoted as 43119d8f. A real authenticated browser publication of seven already reviewed updates completed after Pause, full recovery-page reload and Resume. The database held one launch receipt and seven published versions. Reloading completion and returning to Preview succeeded without a crash. There were 12 selectable words and three remaining review entries.

A subsequent Export check exposed equivalent drafts created after that publication. Direct read-only comparison confirmed that all seven published snapshots and copied member fields matched the current approved facts exactly. The shared assignment path unconditionally called stagePrefixWorkbookDraft even when an approved prefix word was already Active, creating fresh transport/profile tokens and making equivalent drafts look unpublished.

The follow-up reuses the Active-import check in assignment preparation. Pending prefix drafts are compared with the current published snapshot and approved canonical facts. Only profile/review transport tokens are ignored; changed facts, teaching choices, missing publications and copied-member mismatches remain visible. A stale Publish request for equivalent already Active facts becomes a blocked, recoverable job instead of launching again. Publication inputs are limited to the selected words when loading snapshot payloads.

Typecheck, targeted lint, assignment continuity, equivalent-draft/current-fact comparisons, API, interrupted/resumed publication and canonical un- regressions passed. A read-only check against the actual seven redundant Production drafts confirmed that the follow-up removes them from the pending queue without changing or deleting word data. The real disposable unclip staging publication/restore proof was repeated successfully with the follow-up code.
