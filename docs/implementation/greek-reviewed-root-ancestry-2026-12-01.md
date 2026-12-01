# Reviewed Greek root ancestry inside an English base

Candidate implementation, not deployed. Owner authority: `owner-2026-12-01-techn-three-approved-remove-technic` from the PM receipt in `outputs/greek-techn-approved-20261201/owner-approval.json` in the PM checkout. The owner includes technician, technology and technical in TECHN/Greek and removes standalone technic. The previous technician sum remains `technic + ian → technician`.

## Capability and scope

Existing Greek admission supported literal direct root parts only. This candidate adds one reviewed root inside one unchanged base component. It does not create a technic dictionary word, ordinary sense, pronunciation, target, or standalone assignment. The reference-only component analysis is `technic = techn [root: Skill, craft] + ic [suffix: relating to]`; the existing technician base gloss remains its whole practical-skills/methods meaning.

The primary canonical parts, kinds, word sum, oracle table and forge remain `technic [base] + ian [suffix]`. Tree/highlighting projections expose the independently reviewed inner root. A nested membership uses `<base-part-id>/<inner-root-id>`, never the base part ID alone. Ancestry paths are reserved for this one-level projection; `/` is forbidden in referenced part IDs. This slice supports one proof/focus family per word, with no spelling transformations, nested recursion or implicit spelling-based inference.

## Guarded content handoff

Dictionary chat owns all content writes. After staging the code and migration, the content sequence is:

1. Import the approved ordinary technician sense, pronunciation, sentence, bands and unchanged `technic + ian` primary analysis. Preserve saved metadata, independent associations and history. Do not put TECHN against the base in the ordinary component-membership field. Do not create an ordinary technic support entry/family merely to satisfy an importer field; reference-only analysis needs neither.
2. Read back the exact current word ID, selected sense ID, morphology UUID, full-precision sense reviewed timestamp and current TECHN revision. Review the inner `techn + ic` reference facts with the owner approval reference. Call `teaching_dictionary_review_root_ancestry_v1` through the service role, passing those exact guards, actual primary base part ID, chosen inner root ID, exact saved base gloss, full inner typed parts/ranges and one explicit `none` join, reviewer UUID and approval/source reference. The procedure computes the proof ID, timestamp and fingerprint; do not fabricate those.
3. Keep the approved microskill request and bind technician's ordinary teaching sense through the existing governed assignment flow. The new current-ancestry view contributes a genuine TECHN family-member association and the admin readiness/preflight uses the nested path. The existing root registry remains exact TECHN, Skill, craft, Greek.
4. The native closure includes the proof and ancestry membership alongside all original memberships. Publication, assignment and session freshness compare the full closure/hash. Verify all three TECHN words and existing practice pool on staging, including actual lesson Finish and reload/retry, before a coordinated Production gate.

RPC parameters, in order:

`p_word_id, p_sense_id, p_morphology_id, p_expected_sense_reviewed_at, p_family_key, p_expected_family_revision, p_base_part_id, p_root_part_id, p_component_meaning, p_parts, p_joins, p_actor, p_source_reference`.

The example inner ranges are TECHN `[0,5)` and IC `[5,7)` within TECHNIC. Root gloss must exactly match current TECHN authority. Base meaning must exactly match the parent base part. Primary IDs, sense and morphology must come from fresh readback, not this example.

## Authority and failure behavior

The review RPC serializes on the parent reviewed sense, checks its exact reviewed timestamp and current morphology, validates current root registry identity/revision/origin/meaning, and accepts only a complete contiguous reference decomposition with explicit joins. It rejects direct root binding on a base. The append-only proof ledger is unavailable to anon/authenticated and service role has no direct insert/update permission. Dedicated review and withdrawal RPCs require reviewer/source authority. Withdrawal records its reviewer/reference and invalidates fresh closure reads.

The current proof view fails closed on changed parent sense timestamp, morphology, base role/text/meaning, family revision/root/meaning, withdrawal, or malformed proof/hash. Runtime TS and SQL independently verify the exact proof, parent/root identities and nested path. An unproven or base-only word remains ineligible; this is not a general Greek admission exception. Unknown, duplicate or ambiguous proof/path data is rejected. Original direct-root closure/package bytes remain unchanged.

## Verification and release boundary

Focused regression: `PGLITE_MODULE_PATH=<installed @electric-sql/pglite> node --import tsx scripts/greek-root-ancestry-regression.mjs`. It executes the migration and governed review RPC in isolated PGlite, compares SQL/TS dictionary validators, teaching factories and component projections, compiles a synthetic five-word/two-family snapshot and initializes/resumes its checkpoint. It covers negative ancestry cases, stale source guards, withdrawal and ACLs. Three approved historical closure/package fixtures retain their semantic hashes and file hashes. No real learner reads or live writes are involved.

Also run `tsc --noEmit`, scoped ESLint and `git diff --check`. Results are in ignored `outputs/techn-root-ancestry/`.

Staging DB migration/application and browser Finish/reload proof are still required. No staging or Production deployment or content write was performed by this candidate. The candidate base is `4bd1a8b4c0780dda54c01e946a42a22f1c9c0553`, including the scoped Greek dictionary read improvements; the single ancestry commit can be reviewed/cherry-picked onto the coordinated release checkout, resolving against that current source. PM owns exact-SHA deployment/AI gates. Do not activate an ancestry pool on an older app that cannot parse it. Roll back an ancestry content pool to the prior compatible pool before rolling back application support; do not drop its proof/history ledger as routine rollback.
