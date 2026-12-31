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
in staging and Production. It creates one read-only backend function, with bounded scopes and
revoked public/anonymous/authenticated execution. It changes no view predicate,
relationship classification or route policy. Production rollback installation
returns all 2,158 original spelling rows exactly, keeping fourteen grammatical
facts separate. Staging returns its 1,783 original spelling rows exactly. Real
Stage PostgREST reads verify selection, filtering and array-return behaviour.

The migration tool assigned different local history timestamps. After verifying
identical installed function definitions, only this migration's new Production
history entry was aligned to the repository's canonical `20261231130110` version.
No earlier history entries were changed; the receipt records the exact hash.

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

The released batch resolves **206 cases**: those 205 approved legacy fact
carry-forwards, plus Bird's reference to its existing exact approved noun meaning.
Bird gained no invented membership. These are representation/reference repairs,
not 206 duplicate merges. Existing family keys and source approvals are retained.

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

## Released and verified

Application SHA `d80f489f90b8075af649fd350b411596be0e8b20` is live at
[Scarlett's Spells](https://scarletts-spells.vercel.app), deployment
`dpl_BJxpySPy262di7qxoie6w4HFbzf8`. The Production data apply and final read-only
verification passed. All 138 scoped Production readiness entries match before
code, after code and after data, including the 134 released entries across
eighteen route types. The four existing paused/noncurrent heads stay unchanged.
All 280 saved snapshots, 116 release heads, source approvals and learner-evidence
hashes are preserved. All 410,172 word–skill mappings and 133 fixed-evidence/date
proficiency comparisons are unchanged.

Headless native browser checks passed seventeen staged and eighteen public
lesson types, including page reloads and 34 staged / 36 public XLSX downloads.
Empty review queues use the native blank template. A full 205-word / 205-meaning
Dictionary-support workbook import passed in staging with all trial writes
rolled back and original IDs/keys preserved. Air's family and saved relationship
feedback are visible, older History workbook review works, and an existing
completed staged lesson reopens and reloads. These readiness/snapshot checks are
not fresh child Finish playthroughs of every lesson.

The exact-SHA candidate/public authenticated HEAD checks, policy/scheduler
cutover, natural scheduler 200 response, safety monitor and zero unrecorded
sends passed. Existing AI terms, rate/spend limits, project hold and disabled
main auto-deployment remain intact. One candidate workbook GET hit an auth
transport timeout/503 and succeeded on retry; its error window is retained.
The full public browser pass needed no retry and recorded no client errors or
writes. Runtime error/fatal logs were empty between promotion and final checks.

**347 missing defining-meaning references remain**, including 167 whose legacy
metadata lacks an original reviewer. Fresh review is required for those facts;
historic approval provenance is not invented. The review packet prioritises 110
families linked through existing Production lesson bindings or their source
members. Mixed meanings, word-class/example conflicts and grammatical decisions
remain held. Operate, Meter and the Poten draft retain their existing holds.
These figures are not duplicate counts or counts of broken lessons. Phase 5
retirement of compatibility paths remains later work within the agreed roadmap.

Final evidence: `release-summary.md` / `.json`, `production-browser-proof.json`,
`production-legacy-live-verify.json`, `production-readiness-after-data.json`,
`production-groups-after-data.json`, `guard-release/live-safety.json` and
`teaching-review-packet.md` in the evidence directory above. Source changes and
the two regression scripts are committed separately from this documentation
readback; a subsequent docs-only commit does not replace the deployed app SHA.
