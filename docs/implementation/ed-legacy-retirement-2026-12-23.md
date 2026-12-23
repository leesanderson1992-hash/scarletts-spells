# Legacy -ed umbrella skill retirement

The owner requested retirement of `D4_INF_PAST_TENSE_ED_SOUND_VARIANTS` and
`D4_INF_PAST_TENSE_ED_SPELLING_CHANGES` on 23 December 2026.

Production inspection found SOUND_VARIANTS already inactive/non-assignable,
while SPELLING_CHANGES remained active. A scoped audit of all 79 base tables
with a `micro_skill_key` found no resolver mappings, pending learner work,
intake, scoring, progress, route allocations or activation heads for either
key. Checks of issued assignment/review snapshots, item metadata and known
spelling finding arrays found no references either. Only the two catalogue
records, eight seed word-support rows, three seed levelling allocations and
two old teaching-content records remain.

Both catalogue identities are retained but inactive/non-assignable. Metadata
records their specific successors: /t/, /d/ and /ɪd/ for SOUND_VARIANTS;
Drop-e, double-final-consonant and Y-to-I for SPELLING_CHANGES. The eight seed
word links and three old allocations become superseded without changing
their IDs, counts, provenance or approvals. The two old content records
become inactive/superseded. No Dictionary fact, word assignment, scoring or
resolver evidence is migrated, deleted or rewritten.

The seven specific -ed skills and their published lesson pools are protected.
Every old seed example already exists in the appropriate published successor.
Current successor levelling remains unchanged; obsolete umbrella counts are
not copied into it. Bulk assignment and lesson review already filter active,
assignable catalogue records, so this requires no application change.

The migration is bounded and idempotent. It refuses to proceed if successors
are unavailable or legacy resolver/pending/activation work appears. The
runner records before/after images and checks protected data for concurrent
changes before commit. Dry runs exercise mutation, zero-write repeat,
transaction rollback to exact originals and reapplication. Native pools are
read through the actual application loaders before and after. Thirty-one
protected data sets cover learner work, mappings/events, history, current
lesson heads, approved facts, current assignments and other catalogue data.

Staging lacked both legacy catalogue identities. Scoped copies of their
Production seed records were created as staging fixtures, mapping seed word
IDs to the corresponding existing staging words. Production fixture access
was read-only. Staging and Production dry runs each changed exactly 15 rows
and passed rollback/retry and native-pool preservation. The staging rehearsal
used 1,018 bounded queries / 4.46 MB readback; Production used 1,054 / 4.91 MB.

Receipts and rollback before-images are in
`outputs/ed-legacy-retirement-20261223` (ignored local evidence). This is a
database-only retirement. The deployed application remains
`084482b32b8c9564eb6c4710b528335f71ec5055`; its provider approval, policy,
scheduler, future release hold and disabled automatic main deployment remain
in place. No new application deployment or AI-policy cutover is required.


## Completion

Staging and Production application succeeded. Each changed exactly 15 legacy
rows and repeat execution wrote zero rows. A fresh post-commit Production
read confirmed all 31 protected data sets unchanged. Authenticated Bulk
assignment and Lesson review now omit both old keys and retain all seven
specific skills. No learner or resolver migration was necessary.

The existing public deployment was confirmed unchanged and READY. The fresh
natural scheduler delivery after retirement returned HTTP 200 without timeout;
the monitor passed and unrecorded sends were zero. No application deployment,
AI-provider approval replacement or policy/scheduler cutover occurred.
