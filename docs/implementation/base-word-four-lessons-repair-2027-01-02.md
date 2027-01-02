# Base Word lesson checks and repair — 2 January 2027

The owner authorised testing and repairing all four Base Word lesson paths in staging, including native child completion, workbooks and levelling, followed by release of passing fixes and public Production checks.

## Current lesson structure

There is one current, assignable Base Word lesson: `D4_MOR_BASE_WORDS_IDENTIFY_BASE`, using `base_word_lab:v2`. The three former keys—`D4_MOR_BASE_WORDS_PRESERVE_BASE`, `D4_MOR_BASE_WORDS_BASE_PLUS_PREFIX` and `D4_MOR_BASE_WORDS_BASE_PLUS_SUFFIX`—were deliberately merged into Identify on 1 November 2026. Their historical route ownership and saved snapshots remain valid; their catalogue entries remain inactive and unassignable. This release does not recreate four independent current lessons.

New work from all four historical keys resolves to Identify. Historical rows retain their original identities. The authority distinction is documented in the [ADLE authority map](../architecture/adle-authority-map.md); the lesson merger is implemented in `lib/adle/base-word-skill-merge.ts`.

## Repairs

1. **Distinct teaching bases.** Different saved family keys for the same base could enter the two-family recipe together, duplicating guided words and failing snapshot validation. Selection now requires different structural base words, rejects conflicting mandatory words and shows optional shared members only once. Legitimate memberships in multiple families remain saved.
2. **Exact historical joins.** Approved historical parts sometimes had no stored join objects. The read projection supplies contiguous joins only when the exact surfaces reproduce the spelling and every source-to-surface change has its recorded transformation. It does not rewrite the release, invent spaces or hyphens, or approve missing changes.
3. **Older workbooks.** All four original Base Word workbook identities remain readable. Selected words now request the current Identify lesson at parsing, import and bulk-publication boundaries. Unrelated workbook identities and incorrect headings remain rejected. No retired lesson is reactivated.
4. **Approved ie → y spelling changes.** The snapshot projector and validator now support the exact approved change in dying, tying and vying. The cleaver can restore the original base spelling. Incorrect transformation forms and part references remain rejected.

The existing Base Word assignments for funny, funnier and funniest also had stale lesson-sense bindings. Their current approved Dictionary meanings, parts and transformations were reused through the normal governed publisher. Three existing bindings were refreshed; no new Production word–skill assignments, meanings or families were created. Staging first received the already-approved Production noun-base dictation sentence, which its copy of Fun lacked.

## Evidence and scope

Evidence is under `outputs/base-word-four-repair-20270102/`. Files marked private contain authentic source or account data and must remain private.

- Four disposable staging cases exercised original-key routing into the current lesson. Each completed teaching, both family and cleaver sections, word building, six cover checks, six sentence dictations, reflection and native **Finish Word Lab**. Each produced 18 attempts. Reload preserved completion and added no duplicate attempts. Completed snapshots were unchanged.
- The four completed cases reopened successfully on the workbook-fix build. Additional fresh native journeys covered Fun and the ie-to-y repair, including Finish, reload and the same immutable-snapshot/no-duplicate verifiers. These use synthetic verified-misspelling fixtures and do not prove the ordinary parent-review or Golden Nugget journey.
- Actual XLSX files for all four keys passed the staging importer in rollback-only transactions. Production-approved data also passed read-only workbook parsing and family-key resolution. The existing retired-key catalogue settings and saved lessons remained unchanged.
- Read-only compilation against current Production facts covered every target in the current eligible family-pair pool: **259 distinct authentic targets**, with independent-practice compiler witnesses spanning **297 words**. The public active-pool workbook lists 298 entries, also including Fun as the family base. Funny, funnier, funniest, dying, tying and vying are covered.
- Map and Story currently have only their complete base in this selectable projection. The existing minimum-family-size rule excludes them from new two-family lessons until suitable reviewed members are available. They were not populated with unrelated filler or given new assignments.
- With the same learner evidence and fixed date, all **297 Parent V2 outcomes**, **308 older proficiency reports**, word progression states and learner word–skill relationships remained unchanged. All **280 existing Production snapshots** and **116 release heads** were preserved. The only permitted current-view changes were the three exact Base Word binding/candidate-decision pairs; all other pairs, including other lessons for those words, were checked unchanged.

The generic frozen-package preflight still evaluates the immutable authoring package, including older Fun notation. It is not the current Dictionary-backed runtime pool verdict. This repair leaves those archived package/source facts intact; the current runtime coverage and native journeys above establish the released lesson behaviour. It does not implement the separately owned general composer-ranking proposal.

## Release

Application SHA: `16a5283c65388dfe8faa0c8b990ddd98e1e0195a`.
Production deployment: `dpl_HZbCF7eYqRmzJr9kThVgXvP5tb1v`.
Previous live application: `c53dd8676998bc0988c8f38cc5fd4975c6343b79`.

The exact-SHA provider approval is `9f0288cd-829b-4e69-b777-73d782138793`, recorded under the owner's 9 October 2026 standing permission. Existing provider terms, model, runtime/configuration fingerprints, request/spend limits and control mode were preserved. The candidate was built without assigning domains; its authenticated HEAD passed before promotion. The same public HEAD passed, followed by atomic policy/scheduler cutover. Git auto-deployment remains disabled and the project-level release hold remains enabled.

Final public browser, natural scheduler and preservation receipts are recorded in the release summary and `guard-release-r4/`. The earlier b8661404 candidate was superseded before promotion by the ie-to-y repair; its exact-SHA approval was never bound to the live policy.

Public verification passed for the three refreshed Dictionary pages, the current lesson-management panel, the blank review template and the complete active-pool download. The download contains the Fun and ie-to-y forms. A transient download timeout was retried successfully. Its initial request error printed a temporary proof-session credential; that session was signed out and the error logs were redacted, without signing out the owner's other sessions. Final post-release preservation and natural scheduler receipts passed, with no unrecorded AI sends.
