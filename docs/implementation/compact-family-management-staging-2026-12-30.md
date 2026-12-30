# Condensed family management — staging

The owner authorised the condensed family list in staging, with member controls,
exact removals and links to saved lesson tasks, preserving workbook keys, existing
lessons and levelling. Production release is held for owner review.

Authority: [canonical word map](../contracts/canonical-spelling-word-map-contract.md).
The existing [shared relationship reader](shared-family-relationship-production-release-2026-12-30.md)
supplies exact meanings and components. The existing Base Word families page stays
a lesson-coverage view; this catalogue is the broader Dictionary management view.

The admin-only `/admin/teaching-dictionary/families` route is enabled explicitly by
`ADLE_FAMILY_MANAGEMENT=enabled`. It provides current/review/history filters,
search by family/meaning/older key or exact member spelling, and bounded pages.
Latest revisions are grouped by key; historical records remain separate. Review
flags identify missing free-base meaning anchors, draft revisions and competing
meaning identities. They are not automatic duplicate or lesson-failure decisions.

Rows show exact reviewed members, with multiple meanings/components retained.
Older membership sources remain visible under History for review; they are not
silently promoted into new current approvals. The expanded row reads saved task
records and links to the same task ID under its lesson, including tasks older
than its normal page limit. Deassigned lesson words stay excluded using the
existing review visibility rules. Ready, unresolved and published remain separate.

The × control asks for confirmation of one exact meaning/component membership.
Migration `20261230215505` adds a backend-only atomic wrapper around the existing
membership withdrawal authority. The wrapper locks the original sense/family,
checks the selected approval is still current, protects base anchors and saved
grammatical links, and uses the existing idempotent request event. It preserves
other meanings, components, aliases, grammatical provenance and raw levelling
membership. Historical-source links use Dictionary review rather than a broad
word/family removal. The control runs no task worker, assignment or publication.
Saved task statuses remain saved statuses; future lesson readiness may need a
separate recheck after a deliberate content change.

The initial staging census is 805 family keys: 772 current and 33 historical,
with 48 current records flagged for meaning/identity review. This is staging
data, not a refreshed Production census. Existing staged Cry noun/meaning work
remains staging-only and is not part of a Production release.

Eight grouped rollback database checks pass: exact removal, idempotent retry,
stale selection, protected base/grammar links, Bookshelf's independent Shelf
component, the other Looks meaning, backend-only execution and unchanged saved
snapshots/levelling membership. Native Preview and final preservation receipts
are recorded separately in `outputs/adle-family-alignment/compact-family-list-staging/`.

The three other-thread documents remain untouched and excluded from commits.

The first native Preview passed removal, exact request retry/reload, task-ID
navigation, workbook compatibility and completed-lesson reload. Its screenshot
also reproduced repeated word chips for distinct retained meaning IDs. A bounded
display repair groups each word into one chip without collapsing its approvals.
If several removable links exist, × requires an explicit meaning/component
choice; no link is preselected. The regression retains both Cry meaning sources
and both component sources while displaying one word. Exact base/member matches
also sort ahead of incidental definition matches in search. The new Preview
repeats the full native admin endpoint proof after this repair.

## Verified staging result

The fresh Preview at application SHA
`1eb27738b43cc9027631fc1fa361594108b4b543` passes eleven native headless browser
checks: real removal review/cancel, exact whole-word multi-family search, base
and grammatical protection, both Looks meanings, History/review filters, one
word chip with an explicit unselected meaning/component choice, real Cry task
states, exact saved-task navigation/reload, disposable native removal with an
identical POST retry/reload, and an existing completed lesson reopening/reloading.
The repeated request creates one withdrawal audit event per decision. The
disposable membership is restored through the existing approval authority.

Four complete native workbook imports pass with all writes rolled back: current
and older-layout fifteen-word irregular-plural files, and current/older-key
four-word -s files. Reviewed meanings/pronunciations and published releases stay
unchanged. Five plural lesson compilations and the irregular-past review pool
match the before baseline. All 180,096 original word/skill group resolutions and
four fixed-evidence/date proficiency calculations match. The two labelled QA
words are excluded from that original-input comparison.

All pre-existing rows in fifteen teaching/task projections, all 422 saved
assignment snapshot values, 54 route heads/scopes/currentness results and seven
original learner projections are preserved. The proof adds only one labelled
QA family, two QA words with reviewed parts/meanings, their membership audit
events, and one QA saved dependency task. No learner assignment, attempt,
progress or proficiency evidence is added. No original teaching membership is
edited by the browser proof; real meaning/component removals are tested inside
rollback transactions.

Real Love expands with its existing outstanding saved lesson task. Cry uses its
actual saved state, without inventing the three illustrative tasks from the
mock-up. The layout passes native checks at 1380, 1040, 390 and 320 pixels.
TypeScript, scoped lint, the member-display regression and authority-document
checks pass. The staging critical security check completes without findings;
the repaired Preview's error/fatal query returns no groups in the verification
window.

Production remains at application SHA
`bb305143c33bc9f9420874c30607892f400b1efd`; its scheduler remains enabled on that
SHA. The new writer is absent there. A read-only comparison preserves thirteen
Production fact projections, 2,146 spelling memberships, 280 saved snapshots,
116 route heads/scopes/currentness checks and all original learner evidence.
Main remains at documentation SHA `79562c6870cfe6e0dc7ecb1ccf2f7ce59ab57534`.
No Production migration, deployment, promotion, policy/control change or Git push
is performed for this trial.

Preview: https://scarletts-spells-m1416vlvy-leesanderson1992-hashs-projects.vercel.app/admin/teaching-dictionary/families

Local review starts at
`outputs/adle-family-alignment/compact-family-list-staging/review-summary.md`.
The three other-thread document hashes remain unchanged and excluded from commits.

## Direct links from review issues

The owner requested direct links beside the review problems. Missing anchors now
offer **Review base meaning**; competing identities offer **Compare families**.
The comparison scopes the same exact base-word/meaning identity, retaining each
record's members and base/root role, and gives each row its own **Review this
family** link. It does not infer that the records are duplicates or merge them.

Dictionary links carry the exact existing family key and anchored sense when
present. The server validates that the requested family belongs to this base
word before showing review context. An unanchored family does not invent a sense
ID. The Family tab opens at its existing controls; one matching reviewed part
can preselect the requested family, while multiple components still require a
choice. The reviewer selects the correct meaning before confirming. Meaning,
word-part and return links remain directly available. No approval, creation or
other save occurs just by following the link.

This follow-up changes navigation and initial display state only. Existing
membership writers, workbook contracts, lessons, snapshots, levelling, and the
staging-only release boundary remain unchanged.

The direct-link Preview is verified at application SHA
`87ebeb6b1566a9bca9524ed81cafc441b6a0e4d4`:
https://scarletts-spells-i0xiu4ms4-leesanderson1992-hashs-projects.vercel.app/admin/teaching-dictionary/families?filter=review

Fresh headless browser checks cover every staged review row (48), Access's
direct family/meaning/parts/return navigation, Buy's two-record comparison and
exact selected family, the shared reviewed sense, rejected cross-word review
context, narrow layout and an existing completed lesson reopening/reloading.
The proof observes zero browser POSTs and no client errors. It performs no save,
approval or family/meaning edit. An exact HTML-label locator was corrected in
the proof harness; the inspected page already had the correct selected controls.
The complete read-only proof then passed from its start.

The fifteen original teaching/task projections, 422 saved snapshots, 54 route
heads/scopes/currentness checks and seven learner projections remain preserved.
The earlier QA fixture is unchanged. The repaired Preview's error/fatal log query
returns no groups. TypeScript, scoped lint, resolution-link/member regressions
and authority documentation checks pass. This is still staging-only, with no
new migration, Production change or Git push for the navigation follow-up.

Evidence: `resolution-links-browser-proof.json`, `review-issues-with-direct-links.png`,
`access-direct-family-review.png`, `buy-family-comparison.png` and
`final-preservation.json` in the same local receipt directory.

## Subsequent owner-authorised Production release

The owner subsequently authorised this list and its direct review links for
Production. Application SHA `2c1e756e57a29ae0eb2de692f183f833638c5488` is
released; the app/migration files match the final staging build above. See the
[Production receipt](compact-family-management-production-release-2026-12-30.md)
for promotion, preservation, live checks and runtime observations. The earlier
staging-only statements above describe that trial's boundary at the time.
