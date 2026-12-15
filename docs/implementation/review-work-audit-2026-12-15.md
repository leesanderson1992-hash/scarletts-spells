# Review Work audit — 15 December 2026

## Outcome and evidence

Scarlett's consent is saved. The latest parent choice is `approve` (3 December),
and her unrevoked learner authorisation expires on 26 December. Automatic AI
context processing is globally disabled. Asking the parent to press Yes again
will not repair this condition.

Production was inspected read-only. No learner writing was submitted to AI,
no jobs were replayed, and no production setting or database schema was changed.
The local source changes below have not been deployed.
The reviewed review-route, spelling-loader and context-worker files match the
live deployment's Git source before these local changes.

Evidence: [production readback and query probes](../../outputs/review-work-audit-20261215/production-read-only-receipt.json),
[RLS query plans](../../outputs/review-work-audit-20261215/query-plans.json),
and [dependency audit](../../outputs/review-work-audit-20261215/npm-audit.json).
These receipts contain operational metadata and aggregate counts, not learner writing.

## Why AI review is inactive

- `writing_context_advisory_control`: `enabled=false`, `ai_mode=disabled`.
  `enabled=false` alone is normal for this AI mode; the worker specifically needs
  `ai_mode=shadow`. The separate advisory switch must not be indiscriminately enabled.
- Latest recorded stops: `AI_CONFIGURATION_STOP` at 11:14 on 9 December.
  Eight course jobs have `CONTEXT_SHADOW_WORKER_UNAVAILABLE`; another older job
  has `AI_SOURCE_INELIGIBLE`. There are also two failed ADLE context jobs.
- Scheduler job 241 is enabled and runs every five minutes. Its latest HTTP
  response is 200, but its body says `course.status=disabled`. HTTP success is
  therefore insufficient to establish that analysis is functioning.
- The authenticated, side-effect-free HEAD readback passes: live SHA
  `5680cfadbbd2e2a17a12dff15aabeaf277081d29`, identity valid, no identity failures,
  release hold disabled, runtime fingerprint matches the provider approval.
  Approval and scheduler SHA match. Zero requests were admitted on the audit day;
  there are zero unrecorded sends. The current failure is not daily-budget exhaustion.
- The generic error code does not retain the original exception cause. The
  historical configuration trigger cannot be established from these rows alone.
  A passing identity check today does not prove every admission or execution check
  will pass after reactivation.

## Performance findings

| Area | Finding | Action |
| --- | --- | --- |
| N+1 reads | `attachStage2aMicroSkillRecommendationsToUnifiedRows` performs deassignment, canonical, word-map and recommendation reads per eligible row. The recommendation helper reloads the D4 catalog and finalised writing issues per row. | Batch pair inputs; load catalog once per request; scope historical evidence to the learner and relevant pairs. Parallel calls still increase query count. |
| N+1 approval work | `approveSubmissionReview` looks up the latest correction attempt for each finalised issue, then reconciles Word Treasure records serially. Canonical validation and intake add further per-item work. | Batch attempt reads and canonical validations. Keep durable educational decisions atomic; move only recoverable secondary reconciliation to an outbox. |
| Serial query chains | Thread issues and verification reads were awaited one after another. Advisory control and source were read serially. Queue practice-word loading started after the main reads. | Local changes run these independent reads concurrently. This removes dependency barriers, not total query count. |
| Duplicated reads | Detail, passage review, advisory review, occurrence selection, authentic-use preview and spelling review independently load overlapping submission/source facts. Several service clients are created during one render. | Share a scoped request-level read model and service client. Never cache learner data globally or mix parent/child scopes. |
| Over-fetching | The queue loads the child's entire submission/sample/issue/verification history, including writing text and completed archive data, before rendering. Closing the archive does not defer its server work. | Separate live queue and paginated archive. Fetch previews and counts for lists; load full writing on detail. Preserve complete task threads when paginating. |
| Truncation risk | Most list reads have no explicit pagination. PostgREST's configured row cap can silently truncate these growing collections. | Use stable cursors and explicit limits; do not put a blind limit on individual tables and lose issue or retry history. |
| Network placement | Supabase Production is in `eu-west-1`; the inspected Vercel deployment reports `iad1`. Only a dictionary endpoint is explicitly assigned `dub1` in `vercel.json`. | Verify production function placement and benchmark moving review functions near the database. Repeated transatlantic requests can dominate small queries. |
| Connections | Browser/server app access uses the Supabase HTTP client, not a fresh direct Postgres connection per item. Audit snapshot: 17 DB backends, 60 maximum; 14 idle, one active, no lock wait observed. | Reduce HTTP round trips first. Creating a JS client does not itself establish a fresh dedicated Postgres connection. |
| Indexes and RLS | Advisor reports 90 RLS initplan findings and 514 uncovered foreign keys across the whole schema. Review-relevant gaps include verification submission/sample lookups. Task and child/status submission indexes and a unique linked-sample index already exist. | Profile exact access paths; consider verification submission/sample indexes and `(select auth.uid())` RLS expressions without changing ownership semantics. Do not add all suggested indexes blindly. |
| Resource pressure | DB size about 507 MB; 433 submissions, 417 samples, 258 issues, 185 verifications, 11,566 occurrences. No observed lock or connection saturation. | This snapshot does not establish CPU, memory, IOPS or peak-traffic health. Capture those metrics during a slow request before increasing compute. |
| Other DB work | Statement statistics show dictionary family-membership reads averaging about 442 ms over 5,454 calls and some dictionary review RPCs around 1.85 s. | Investigate separately with query plans and time-windowed load metrics; these are shared-load candidates, not proven causes of Review Work latency. |

The first authenticated-role probes of Scarlett's current unpaginated lists returned
307 submissions and 315 writing samples. Execution was about 370 ms and 146 ms,
with end-to-end SQL probe times of 498 ms and 361 ms. Later narrow ID-only probes
fell below 0.3 ms after warming. These are different query shapes and cache states;
they do not demonstrate a production page speedup. No before/after page p95 is claimed.

## Workflow and additional issues

The existing parent workflow remains defined in
[Parent Review Workflow](../workflows/parent-review-workflow.md).
The intended sequence is submission → resolver and context analysis → parent review
and structured feedback → return for correction → child retry → parent decision.

1. The submission worker runs spelling analysis and separately enqueues context work.
   The processing job can be completed while context AI is disabled or unfinished.
   The queue gates ordinary processing and ADLE context readiness, but does not present
   a combined course resolver/context readiness state. “No suggestions” must distinguish
   “completed with no findings” from “analysis unavailable”.
2. Course detail reads current `task_submission_drafts` for structured answer feedback,
   while original writing comes from a linked sample/snapshot. A child editing a shared
   draft can make answer-level feedback refer to a different revision. Prefer the
   immutable submitted payload, with explicit compatibility fallback for legacy data.
3. Approve had no pending-state handling. Send back already used `useFormStatus` in
   source. Native required confirmations, an old deployed bundle, a queued server
   action, or a stale action ID could explain an apparently inert live click; none
   was reproduced on Scarlett's live work during this read-only audit.
4. Required checkboxes prevent submission before any pending state begins. The
   browser must identify missing confirmations clearly. Pending indicators alone
   cannot fix validation or server errors.
5. Several loaders discard query errors and interpret missing `data` as empty rows.
   This can make a failed review-data read look like no work remains. Completion
   loaders should fail closed and render a retryable error. Audit each loader before
   tightening its legacy missing-table fallbacks.
6. Context pending status currently instructs the parent to refresh. Provide bounded
   status refresh with backoff and a visible waiting/failed/paused state. Recovery
   runs one job of each kind per five-minute tick, with shared concurrency one, so a
   backlog can create substantial delay independently of query speed.
7. Approve and Send back are separate forms. A shared decision-level lock would
   prevent opposite actions being queued during a slow request; server checks must
   also reject stale decisions and preserve idempotency.
8. The source test suite contained stale expectations for a prior page layout,
   canonical lookup arguments and parallel completion order. Those expectations were
   refreshed locally; data and recommendation assertions remain in place.
9. Local dependency drift: manifest/lockfile specify Next 16.4.5, but installed
   `node_modules` reports 16.4.3. Align dependencies before a release build. The dev
   runner also emitted a framework security warning; the production dependency audit
   separately reports nine findings (three high, six moderate), including `ws` and
   the ExcelJS/archive chain. Assess reachable use and update in a focused change;
   do not apply the audit's suggested major ExcelJS downgrade automatically.
   References: [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr),
   [unzipper advisory](https://github.com/advisories/GHSA-2756-j7rr-9464).

## Local changes

- Approve and Send back share form pending handling: disabled submit button,
  `aria-busy`, action-specific progress label and live status text.
- Both decisions wait while a newly added review item has not yet been refreshed.
- Added a queue loading screen. Existing detail loading screen remains in place.
- Concurrent reads replace three unnecessary serial waits.
- Context review distinguishes a globally paused processor from an unavailable
  individual submission. An unreadable control now remains a read failure.
- Added isolated desktop/mobile browser coverage using real React form actions.
  The fixture is unavailable in production and writes no data.

## Release and recovery priorities

1. Restore AI operation through the existing exact-SHA release/recovery procedure:
   check the current rate card, approval revocations, learner authorisation,
   execution readiness and safety monitor; verify authenticated HEAD; then perform
   the controlled processing-mode cutover and verify the next scheduler body and
   send ledger. Current HEAD already passes, but full execution is unproven.
2. Inspect failed sources individually before replay. Sources captured during the
   disabled period may not have opted-in capture metadata; simply enabling the
   worker will not necessarily analyse them. Use the existing governed replay
   mechanism and check revision, authorship, authorisation and spend limits.
3. Release pending/status feedback and add semantic health monitoring: HTTP 200
   with `course.status=disabled` must not be reported as healthy AI processing.
4. Batch per-item recommendations and approval lookups; share scoped read facts.
5. Separate/paginate the archive, then profile RLS/indexes and deployment placement.
6. Measure queue/detail p50/p95, query count, response bytes, submit-to-analysis
   latency, and action-to-visible-completion latency against the same seeded workload.

Production writes and activation are outside this audit. Repository `AGENTS.md`
requires explicit production authority and the existing exact-SHA procedure;
standing provider consent does not waive the runtime checks.

## Verification

- `npx tsc --noEmit --pretty false`: passed.
- `context-passage-review-confirmation-regression.ts`: passed, including new paused
  control and unreadable-control cases, existing confirmation persistence,
  source-coordinate checks, replay visibility and proof isolation.
- `whole-writing-context-advisory-regression.ts`: passed.
- `writing-engine-unified-spelling-review-items-regression.ts`: passed after
  refreshing its stale source/lookup expectations; recommendation data assertions
  and completion-blocking checks remain active.
- `course-review-gating-regression.ts`: passed after updating its obsolete split-write assertion
  to check the existing atomic return RPC, payload, issue updates, note and error check.
- `tests/adle/review-decisions.spec.ts`: four browser tests passed, desktop and
  mobile. Verified required confirmation validation, external parent-note capture,
  pending labels, disabled buttons, live status messages, reset after completion
  and waiting for newly added review data to refresh. Fixtures use no real learners.
- Production read-only transaction and authenticated HEAD readback: passed.
- `git diff --check`: passed.

Browser fixture tests do not substitute for a full submitted-work proof against
the production database. No production send-back, approval, provider send or replay
was performed. No production latency improvement is claimed before release and
measurement.
