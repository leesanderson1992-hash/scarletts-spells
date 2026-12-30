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
