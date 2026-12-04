# Four hyphenated re-/pre- words — 4 December 2026

Owner requested publication of re-elect, re-enter, re-escape and re-examine after the application fix at a8ebd4f35721e9e0e65d8bb7fe15773e513741b1.

Two final publication gaps were exposed:

1. Their drafts referenced the prefix profile before the earlier 22-word release. Prepared fresh lesson drafts from the current approved Dictionary bundles; verified the sense sets and canonical morphology were identical. Under a locked, unlaunched four-word job, replaced only its draft references and reset processing counters. Same job ID and selected words were retained; no approved facts were edited.
2. The SQL prefix publishers still concatenated surface letters without joins. Added a shared immutable join-aware surface function and replaced only that expression in both publisher functions. Existing review, source identity, profile, choice audit and fact gates remain intact. Invalid join count, identity, type and duplicate part IDs are rejected.

The SQL migration was tested transactionally in staging, including idempotency. The exact saved Production four-word job was then exercised with the migration inside a transaction: publish, runtime verification and retry all passed, then the transaction was rolled back. Applied the tested migration to staging and Production. No application rebuild or provider policy change was required; the live app deployment remains a8ebd4f3.

Actual authenticated Production API publication completed job 18ff135a-fd56-4785-ae98-3d46f3808868 with launch d8fc9ade-613c-498e-8fc3-504575b9a4a7. Reload and retry returned the same receipt. All four saved sense sets and morphological analyses remained identical.

Final native runtime proof: 32 Active/selectable words, all 32 compile as authentic targets in shared_authoritative mode. Each of the four hyphenated words also compiles as a practice transfer, preserves its hyphenated spelling and approved dictation target, and adapts to the lesson runtime. Bulk review and its pending publish queue are empty. Authenticated public checks passed: the Active export exactly matches all 32 native IDs; blank and review exports remain available with dropdowns, and the review export contains zero words.

Evidence: ignored outputs/re-pre-final-four-20261204/. This was authenticated HTTP and synthetic read-only compiler verification, not browser-driven learner interaction or audible playback. No new learner assignment or Finish was performed.
