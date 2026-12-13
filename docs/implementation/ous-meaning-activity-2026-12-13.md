# OUS meaning activity decisions — 13 December 2026

Scope: D4_MOR_SUFFIXES_OUS_IOUS_EOUS only. This is a code change; it does not approve proposed roots, change assignments, publish owner words or activate the revised lesson.

## Admin workflow

Native blank, review and full-pool workbooks include a Meaning activity dropdown: Meaning change / Meaning Match. The hidden Meaning activity revision protects a newer decision from an old workbook. Legacy workbooks and the owner's current 70-column Google export remain accepted. A blank retains an existing choice; a missing choice can be resolved after upload.

The importer saves the choice per word and sense before family readiness checks. Partial family reviews retain their suffix context. Bulk review shows the same editable control after upload (Workbook / Families / Preview views); the individual Dictionary word page provides the same control under Meaning activity, linked from Micro-skills. Shared definitions, parts, pronunciations and approvals are not rewritten by this control. De-assignment is still governed by the assigner.

The service-only choice table is editable authoring state. Staging a ready word freezes meaningActivity and meaningActivitySenseId into its lesson route. Unchanged choices preserve Active status; changed choices require a new publication. Learner readers consume the frozen route, never the editable choice table.

## ADLE

New snapshots reuse MeaningConnectionActivity for selected Meaning Match words. One matching board covers those words, using their canonical whole-word definitions; remaining Meaning change cards keep their individual turns. Connection progress and misses participate in existing lesson resume state. Old snapshots without the optional choice retain their existing rendering. Build, Cleaver, assignment bindings and the named Finish action are unchanged.

## Validation and release boundary

Focused native workbook, save-action, SQL migration/optimistic concurrency, both compiler paths, server-rendered controls and resume regressions are in scripts/ous-meaning-*. Production and the owner's Google facts have not been mutated by this implementation. Local SQL proof uses PGlite; it is not a staging learner Finish proof or a browser interaction proof.

Before deployment: apply and verify 20261213120000_ous_meaning_activity.sql in staging, complete authenticated Preview checks and the guarded disposable importer/Publish/Finish/retry proof, then prepare the exact-SHA Production candidate under AGENTS.md. OUS must remain inactive. Root/whole-word eligibility work and approval of the owner's proposed supporting entries remain separate outstanding work; this dropdown does not resolve those facts automatically.

Validation completed: twelve focused/shared regressions passed, the owner’s native Google XLSX parses as 38 saved bundles with 15 family tasks, tsc --noEmit passed, and lint/diff whitespace checks passed. Controls were server-rendered; no browser interaction, audible playback, staging Finish or Production proof is claimed.

## Owner follow-up: one-way matching and complete-base families

The owner’s current Sheet has 18 Meaning change / 10 Meaning Match choices. No Sheet choice or Production fact was changed during this follow-up. Match-only cards never render the literal activity. When a matching board is needed, already-selected Meaning change words may fill it; these keep their individual meaning-change turns too.

The OUS publisher now prefers a complete free-base family only when it is an approved current connection for the selected derived meaning, its exact spelling is the approved stem before the suffix, its canonical base word/sense exists, and that source has an approved family/morphology binding. The approved family description is frozen with the selected base meaning. Missing, unapproved, unconnected or ambiguous sources retain the canonical base/root gloss. Read failures remain errors rather than masquerading as missing facts.

The deeper canonical analysis is unchanged (e.g. in + fect + ious), even when the semantic teaching base is infect. New OUS Meet the Words uses the frozen canonical sum independently of the layout of the teaching pages. Root-family candidates are admitted by the scoped OUS eligibility check, with all existing family approval requirements intact. Existing frozen lessons remain immutable.

Read-only Production audit found infectious, but no approved infect Dictionary entry or current/compatibility infect family connection in the checked sources. No infect facts were invented or created. The current owner Sheet remains the review source, not an automatic Production approval.

## Whole-word ending support

Approved single-base adjective analyses ending in ous/ious/eous can now use spelling-ending practice only, with Meaning Match mandatory. The learner’s two letter chunks are explicitly separate from the one canonical word part. Dictionary parts and published word sums remain whole. Both compilers, the canonical publisher, native runtime and family eligibility retain strict checks; other lessons retain their previous decomposition requirements.
