# Historical ADLE archive and release

Archival is separate from completion. The parent can archive an older untouched
Review or an older Word Lab that has not progressed beyond its introduction.
The current session and any session containing in-progress answers or writing
are protected. An older completed Review's writing, outcomes and receipt remain
unchanged when its untouched Word Lab is archived.

`daily_assignments.archived_at` and the append-only
`adle_session_archive_receipts` record this decision. No completion timestamp,
assignment status, issued snapshot, draft, attempt, learning item, schedule,
score or reward is changed. The archive action awards nothing.

Archived sessions no longer reserve Review words or lesson skills. Due Review
words become eligible for ordinary scheduling; pending learning needs remain
available to the existing canonical feeder. Eligibility, prioritisation,
review cadence and graduation still follow the existing
[progression contract](../contracts/adle-word-progression-and-review-contract.md).
Archive does not promise immediate selection or change the Schwa feeder.

The authenticated server action verifies parent/child ownership before using
the service-only RPC. The RPC locks the generation scope, Review and header,
validates eligibility, writes a scoped receipt and sets only `archived_at`.
A repeat returns the same receipt. Database guards reject subsequent writes to
archived sessions, including stale Review, checkpoint and attempt writes.
Normal generation and SQL reservation checks both exclude archived headers.

The dashboard retains archived history with an explicit label. Opening an
archived lesson shows a read-only explanation and a route to the current lesson.
Saved work remains stored; archival does not replay completion or rewards.

## Verification

Run the focused presentation regression, typecheck and lint. The disposable
staging proof is `scripts/adle-session-archive-staging-proof.mts`, supplied the
private fixture manifest. It refuses a non-staging project or an unexpected
fixture. Its mutations are rolled back. Browser proof must additionally archive
both historical cases, reload/retry, check the current session, compare saved
rows and reward ledgers, and prove ordinary scheduling can select released work.
Production deployment and real-learner archival require a separate release gate.
