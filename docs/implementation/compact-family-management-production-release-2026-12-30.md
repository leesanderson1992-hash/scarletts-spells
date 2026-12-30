# Condensed family management — Production release

The owner authorised releasing the condensed family list and direct review links,
preserving workbook keys, existing lessons, separate meanings, component links
and levelling. The authority is the
[canonical word map](../contracts/canonical-spelling-word-map-contract.md);
the [staging receipt](compact-family-management-staging-2026-12-30.md) records
the earlier exact-removal, retry, workbook and native lesson proof.

Application SHA `2c1e756e57a29ae0eb2de692f183f833638c5488` is released at
[Production family management](https://scarletts-spells.vercel.app/admin/teaching-dictionary/families).
Deployment `dpl_G5G33TboA2KqeAG6ubLPu7FMYjXP` was built for Production without
assigning domains, checked, then promoted without rebuilding. Its app and
migration files match tested staging SHA
`87ebeb6b1566a9bca9524ed81cafc441b6a0e4d4`; their difference is documentation.
`ADLE_FAMILY_MANAGEMENT=enabled` is supplied at build and runtime.

Migration `20261230215505` adds only the backend exact-membership withdrawal
function. It locks the selected original meaning/family, validates currentness
under the lock and delegates to the existing reviewed-event authority. Exact
retries are idempotent. Base anchors, grammatical facts and older source links
remain protected. Execution is granted only to `service_role`, with a fixed
search path and JIT disabled. No family data, tables, views, aliases, assignments
or proficiency groups are migrated. The tool-generated history version was
aligned to the committed migration version after application.

The list provides Current, Needs review and History, whole-member search,
condensed word chips and explicit meaning/component choices when several links
exist. The × control opens a confirmation for one exact approval. Opening a row
or following its links saves nothing. Outstanding saved tasks are grouped under
their lesson and link directly to the same saved task ID in lesson management.
Base-meaning review opens the existing Dictionary family controls with validated
family/meaning context, meaning/parts links and a return path. Comparison retains
the base/root roles and independent records; it makes no merge decision.

The Production census is 1,645 source keys: 1,569 current records and 76 under
History. Needs review contains 720 records: 717 missing base-meaning anchors,
one family revision awaiting review and two Meter records sharing an anchored
meaning. These flags describe review work; duplicate decisions remain separate.
No family consolidation or meaning cleanup is performed by this release.

Eight grouped database checks pass before and after migration, with all trial
writes rolled back: exact removal/retry, stale selection, base/grammar guards,
Bookshelf's separate Shelf component, Looks's other meaning, a newer approval
invalidating an old selection, backend grants and snapshot/group preservation.
The full staging proof additionally exercised native removal/retry/reload on a
labelled disposable fixture and restored its current membership. That fixture
was not copied to Production, and no Production member is removed by the proof.

The public native family checks pass for the first/last review pages, Access's
family/meaning/parts/return links, Meter's exact family and sense, Actually's
confirmation/cancel/reload, Book/Shelf member search, protected Feet, Love's same
saved lesson task with reload, the older Book key in History and rejected
cross-word review context. Every indexed review record has a resolution URL.
The proof observes zero browser POSTs and no client errors, and checks widths
1,040, 390 and 320 pixels. Screenshots and detailed receipts are in the local
Production evidence directory.

Nine public meaning-specific Dictionary views and their native lesson-readiness
reads return 200 and survive reload: Actual, Actually, Books, Bookshelf, Feet,
Teeth, Women and both Looks meanings. The live irregular workbook download
retains the same Feet/Teeth/Women relationship feedback. Eight complete native
workbook-service imports pass with every trial write rolled back: five current
plural-route workbooks, the older irregular layout, older Book/Car/Cat/Dog keys
and an irregular-past workbook. Meaning/pronunciation and current releases stay
unchanged. These are native import-service proofs, not committed browser uploads.

The release-window log scan records two Meter root-language read timeouts and
one Looks lesson-readiness scope timeout. Subsequent current and previous app
Meter reads succeed, a fresh full public family proof opens Meter's exact family
and sense, and a fresh nine-meaning/readiness proof passes. No timeout is hidden
by describing the window as error-free, and no root/lesson data is changed to
make a check pass. Initial strict-selector/loading-deadline errors in the
headless harness were also corrected before the successful full proof. The
Production critical security/performance/health check coverage is complete with
no findings. TypeScript, member-display/resolution regressions and authority
documentation checks pass.

Fourteen original dictionary, word, registry and lesson projections remain
byte-for-byte identical. They include all 2,146 spelling memberships, separate
meanings, morphology, component links, workbook aliases, bindings and drafts.
All 280 saved-snapshot values, all 116 route heads/scopes/currentness results and
seven original learner projections remain unchanged. Five plural pools and
compiled lessons remain identical: irregular 15, -s 55, -es 20, -ies 32 and
-ves 20. The irregular-past pool remains 32. All 410,172 word/skill group
resolutions and four same-evidence/date proficiency results remain identical.
No Production learner assignment, evidence, progress or account is created or
rewritten by the checks.

The timestamp-inclusive hash of the 569 saved task records changed during the
release window: the existing worker retried an existing Opposite schwa error
task, refreshing `checked_at` and its processing lease. Its editorial
`updated_at` remains 2026-11-29. This whole-row task hash is **not** reported as
unchanged. Task count, the pre-release indexed family details/saved-task examples
and all task content excluding the two processing timestamps are separately
verified; the latter comparison covers the post-cutover verification window.
No task repair or worker/scheduler change was made for this observation.

Candidate and public authenticated identity HEAD checks pass. The owner's
2026-10-09 standing permission covers the exact-SHA provider approval, preserving
AI project/model/terms, fingerprints, rate card, limits and learner authority.
Main was fast-forwarded and pushed with automatic deployment still disabled.
Policy and scheduler changed together at 22:53:03 UTC; the natural 22:55 delivery
returned HTTP 200 on the released SHA. The safety monitor passes with zero
unrecorded sends. The project-level hold and deployment protection remain intact.

Evidence: `outputs/adle-family-alignment/compact-family-list-production/`.
Start with `review-summary.md` and `review-summary.json`. The three other-thread
dirty documents remain byte-identical and excluded from release commits:
`adle-daily-assignment-composer-contract.md`, `decision-log.md` and
`adle-ready-lesson-selection-fix-2026-12-28.md`.
