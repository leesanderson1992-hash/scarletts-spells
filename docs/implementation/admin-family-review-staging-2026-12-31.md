# Compact family review controls — staging proof

The owner authorised building controls in the existing compact family list,
refreshing the 344-record queue under the reviewed core-meaning rule, testing
in staging and showing the result before release. Production deployment,
schema changes and data changes are outside this task's authority.

The existing family row, member chips, exact-member × controls and linked
lesson tasks remain the operational surface. “Review this core” opens a small
inline decision form: Keep and confirm, Merge, Retire unused, or Add an existing
word/component. Each decision requires a review note, dependency preview and
explicit confirmation. The existing History section records new decisions as
well as earlier family records and older workbook mappings.

Policy remains `REVIEWED_CORE_FAMILIES_V1` in the canonical word-map contract.
Related core meanings may share a family across word classes and contexts.
Precise Dictionary meanings and morphology stay separate. Different roots and
unrelated meanings do not merge. Missing facts and uncertain equivalence remain
review tasks. A family does not grant lesson eligibility or alter proficiency.

Keep preserves accepted meanings and approved self-memberships. Merge is
restricted to current approved free-base records for the same written base;
earlier keys and approved relationship IDs are retained through the existing
reviewed succession mechanism. A record already retaining older keys remains
the retained destination, preventing alias chains. Retire is restricted to
empty unreferenced records; existing mappings, members, lessons, snapshots or
core reviews block it and point to the reviewed History workflow. Member add
requires an existing approved exact word, meaning, analysis and base component;
it delegates to the shared approval writer. No meaning, component or spelling
analysis is inferred from the family name.

Writes use server-side admin authentication, a service-only database API,
immutable audit, a dependency fingerprint checked under locks, and an
idempotent request identity. The feature flag is
`ADLE_FAMILY_REVIEW_CONTROLS=enabled`; this task enables it only in the staging
Preview. The existing Production release guards remain in place.

The refreshed read-only Production inventory contains 344 missing
defining-meaning references: 167 need fresh named approval review, 139 need
Dictionary facts checked, 24 need shared-core review and 14 can proceed to
core confirmation. 108 have related lesson links. These are screening
categories, not duplicate counts or automatic teaching decisions. The staging
catalogue differs; the staging queue is computed from staging facts and is
explicitly labelled. The full Production CSV retains direct family and
Dictionary review links.

Evidence directory:
`outputs/adle-family-alignment/admin-family-review-staging-20261231/`.
Integration fixtures are labelled synthetic staging-only QA records with no
lesson assignments or proficiency mapping. Full rollback tests precede the
fresh Preview and native browser proof. The final staging summary records the
exact commit, Preview, save/reload checks, queue export, workbook/lesson checks
and preservation results. The three other-thread dirty documents are excluded
from this change and preserved verbatim.

## Completed staging proof

Tested application: `1a79fa8d6e5ebb96b27d0adf57b51847ca816633`.
Preview deployment: `dpl_7tPdDxRfxSrrtHQfhrKT3Xnc8DS6`.
[Open the protected staging list](https://scarletts-spells-rkc1q0129-leesanderson1992-hashs-projects.vercel.app/admin/teaching-dictionary/families?filter=review).
The Preview uses the staging database and keeps the AI release hold enabled.
No main push or Production schema/data/application change is part of this task.

The installed transactional regression passes for Keep, Merge, unused Retire
and exact member add, request replay, stale-preview rejection, request reuse,
cross-base merge rejection, accepted-meaning protection and private database
access. Native browser checks complete save, reload and retry. Four saved
decisions yield four audit records. Referenced retirement is blocked with its
resolution link. The queue refresh and CSV download work. A real Love task
opens its precise saved review in the past-tense lesson. The compact list and
review screenshots show the existing row layout and inline controls.

The Stage queue has 22 records (10 named-review, 8 shared-core, 3 Dictionary-fact,
1 core-confirmation); the refreshed Production inventory remains 344 and is
provided separately with absolute family/Dictionary links. No queue screening
category is a teaching decision or automatic approval.

All original facts, approval IDs, workbook keys, drafts and learner-evidence
hashes are preserved. The 422 saved snapshots and 54 release heads/currentness
values are unchanged. All 75 staged readiness results match the previous
verified inventory, including 71 released lessons across 17 route types; only
exact duplicate content-preview entries are ignored, following the existing
comparison. All 181,272 original word–skill mappings remain identical. Fixed
nonempty synthetic evidence (1,134 events) produces identical proficiency
results across 84 skills. The supporting workbook imports twice with eight
words and twelve meanings and no redundant approval events; both trials roll
back. Six native lesson previews/workbook exports and an older completed
lesson reload pass. Ice cream retains both component approval IDs.

QA records model a duplicate and an unused family without deciding real
unreviewed meanings. The synthetic testcream word has no lesson assignment.
These fixtures remain staging-only. Typecheck, targeted ESLint, the exact-SHA
Preview build and completed critical security/performance/health checks pass.
The three other-thread document hashes remain unchanged.

Production readback still resolves to application
`90662b62893b6fbf697dc7b48b5a58c05606f45b` and deployment
`dpl_HuF7Pew7L7Zz1byyZoqjEyz5hJjy`. The release guard controls are preserved.
The complete receipts are `staging-summary.md` and `staging-summary.json` in
the evidence directory above. Hold release for the owner's staging review.
