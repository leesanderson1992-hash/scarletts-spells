# Reconcile shared -ed sounds using existing approvals

The owner authorised a staging-only repair of the shared sounds queue and a
staging reproduction of heard's intake recheck. Production remains read-only.
Assignments, scoring, resolver identities and level allocations are preserved.

The Production audit found 20 selected-choice checks blocked after later
approved Dictionary edits and 28 current changes awaiting publication. Nineteen
blocked meanings already have matching current -ed approvals for their exact
meaning, complete base and grammatical function. The twentieth, cried, retains
a legacy meaning ID whose definition, word type, pronunciation selection and
dictation context exactly match the separately approved tears meaning. The
calling-out meaning remains distinct.

The shared loader and native workbook prefill now use one typed approval-reuse
helper. A current explicit lesson decision wins. A stale decision can reuse a
current reviewed -ed approval only while preserving its explicit base and
function; implicit legacy bases require a unique approved predecessor. Missing
approvals, changed functions or bases, and ambiguous replacements remain
blocked. The helper does not write approvals during reads.

An exactly equivalent canonical meaning may be prefilled in a workbook, but
the live loader cannot select an unbound replacement. The native upload must
actually select that meaning first. Historical duplicate bindings remain in
storage; once both are selected, the loader teaches the equivalent canonical
context once. Different meanings and contexts are never deduplicated.

Where older staging data links two approved families, a reviewed explicit
complete-base choice can select its exact linked family. No family is created,
deleted or rewritten. Complete-base teaching remains separate from deeper
canonical morphology.

The repair uses the native workbook importer and shared publisher. It keeps the
80-word roster and three separate sound allocations. New publication freezes
the current approved facts; existing issued snapshots remain immutable.

Validation and before/after receipts are recorded in
`outputs/ed-shared-reuse-staging-20261224` (ignored local evidence). They cover
focused reuse/ambiguity regressions, unchanged facts and approval timestamps,
native upload/Publish retry and rollback, a scoped rollback-only heard source
recheck, and a disposable browser lesson through named Finish, reload and retry.
The heard proof reproduces the earlier hidden-mapping outcome before applying
the already-approved visibility state in its disposable transaction. It does
not recheck or change the actual Production intake row.
