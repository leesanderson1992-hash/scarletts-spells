# -cian teaching examples and complete-base follow-up — 9 December 2026

Owner decisions: teaching-page examples need not be assigned/selectable exercise words; a missing complete teaching base may use the approved suffix and base/root meanings while remaining an editorial follow-up. These decisions supersede the earlier requirement that every CIAN teaching example belongs to the exercise pool.

The seven approved teaching-page examples retain their existing lesson copy and spelling explanations. Named examples prefer published Dictionary pool facts when present; otherwise they use explicit owner-approved teaching content. This does not create Dictionary entries, approvals, assignments, level allocations or exercise eligibility.

Missing or ambiguous same-family complete bases no longer throw or choose an arbitrary sense. The canonical word definition, selected sense, pronunciation, dictation, true parts and family remain required. A component fallback is frozen through both compiler paths; discovery combines approved suffix and base/root meanings. Build displays the actual pre-suffix components and does not invent a root-to-complete-base spelling transformation. Existing issued lesson snapshots remain unchanged.

Bulk review and the Dictionary word readiness display show a non-blocking complete-base follow-up. It is separate from publishing blockers and persists after publication. A later approved complete base is frozen through the normal publication flow.

Publish verification distinguishes an intentionally held revision from a live lesson. Its canonical pool/compiler/head readbacks and exact-fingerprint retry checks remain required; a held first release must not fail merely because it has not yet been activated.

Focused verification: cian-compact-regression.cjs; cian-review-requirements-regression.cjs (four selectable words without the extra teaching examples, both compilers, component fallback, wrong-sense/rollback/invalid-parts rejection); suffix-curriculum-regression.ts; TypeScript and scoped ESLint. End-to-end staging and release evidence is recorded under outputs/cian-activation-20261209. CLI staging proofs use real importer/publisher/assignment/Finish functions and rollback-only synthetic fixtures with adapted Next/admin hooks, not browser learner interaction or audible playback tests.

First-publication follow-up: prospective canonical validation must explicitly permit a disabled profile. This only checks candidates; it does not enable the runtime gate. The staging proof now starts CIAN with production_enabled=false to cover the actual initial Production state.

The atomic database launcher also required an already-enabled suffix profile. The scoped migration permits only the canonical wrapper with its exact expected profile to validate a disabled approved head, then enables only its successfully published replacement. Learner activation remains separately held. Ordinary suffix launches and prefix gates are unchanged; previous-profile rollback flags retain their original values. The staging proof asserts ordinary first publication is still rejected.
