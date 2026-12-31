# Family consolidation across completed lessons

This continues phases 3 and 4 of the agreed family consolidation roadmap. The
owner authorised larger batches, staging tests and release of passing cases,
preserving lessons and levelling and holding substantive teaching decisions.
Operate remains held. The three other-thread dirty documents are excluded.

The existing shared reviewed relationship reader now supplies a bounded spelling
adapter with the exact row shape of the earlier spelling-membership view.
Grammatical-only facts remain separate. The application uses this adapter in
Dictionary, workbooks, review tasks, base-word, comparison, ending, compound,
root, affix and optional family-exploration consumers. Exact word/meaning/part
selection and each route's admission rules remain at their existing owners.
Publication/intake predicates retain the spelling projection; the adapter's
full-corpus equality tests check that application and SQL eligibility agree.
Older readers remain compatibility authorities pending phase 5 adoption work.

Migration `20261231130110_shared_spelling_family_read_adapter.sql` is installed
in staging. It creates one read-only backend function, with bounded scopes and
revoked public/anonymous/authenticated execution. It changes no view predicate,
relationship classification or route policy. Production rollback installation
returns all 2,158 original spelling rows exactly, keeping fourteen grammatical
facts separate. Staging returns its 1,783 original spelling rows exactly. Real
Stage PostgREST reads verify selection, filtering and array-return behaviour.

The scoped Production baseline covers 138 lesson entries, including 134 released
entries across eighteen route types. Prefix and suffix profiles are included
alongside route activation heads. Staging has 75 entries, 71 released, across
seventeen types; its older homophone route has no active staged head. All 75
staged readiness results are identical before and after the reader change.
The earlier broad read exceeded a dependency-read timeout; the final proofs
read each existing lesson scope through the real API instead. Failed harness
and broad-read attempts are retained separately from passing proof receipts.

The legacy census found 510 unanchored families whose base lacks a current
reviewed sense set. The existing guarded legacy-reuse routine screened approved
definitions, sound metadata, examples, canonical parts and family choices.
Editorial review selected 205 clear cases for representation carry-forward.
Alternative senses, word-class/example mismatches, incomplete approvals and
grammatical cases remain held. These are not 510 duplicate families.

Both staging and actual Production rollback rehearsals pass the 205 cases.
Definitions, pronunciation, examples and underlying approved global analyses
are reused. Existing current meanings, analyses, membership IDs, source records,
word-skill decisions, registry groups and aliases are preserved. Each clear case
gains its current representation and defining-meaning reference. No word-skill
assignment, lesson release or proficiency group is created. All 280 Production
snapshots and 116 release heads/currentness results are unchanged. Stage uses
192 actual-spelling mirrors and thirteen labelled synthetic mirrors where its
independent existing words must remain untouched; all trial writes roll back.

Evidence directory: `outputs/adle-family-alignment/all-completed-lessons-20261231/`.
Production deployment and public verification remain pending at this checkpoint.
