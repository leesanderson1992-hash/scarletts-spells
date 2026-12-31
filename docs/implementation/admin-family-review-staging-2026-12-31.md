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
