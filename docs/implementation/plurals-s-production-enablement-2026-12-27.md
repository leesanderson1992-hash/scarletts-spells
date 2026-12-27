# Regular -s: Production-enablement preparation

The owner authorised Production-capable preparation and testing, while retaining
separate authority for every Production write and release. Production is
untouched. This follows the
[approved staging review](plurals-s-final-staging-readiness-2026-12-27.md).

## Prepared boundary

The regular-s workbook, selected noun choices, complete noun families, pending
family resolution, publisher, release loader, assignment/Finish authority and
source-scoped intake now support the configured staging or Production database.
The application checks the exact environment/URL pair. Other plural skills
remain outside this native route. Staging retains owned disposable-child scope;
Production publication requires the standard all-eligible scope, current facts,
assignment vetoes and exact release authority. No scope bypass is introduced.

The follow-up migration
`20261227223000_plural_s_environment_bound_enablement.sql` was applied to staging
only. It parameterises environment constraints and locks, preserves issued work,
and adds three service-only v2 RPCs. Existing staging RPCs remain narrow wrappers.
The shared SQL intake function changes only its explicit regular-s branch.
Canonical facts, approvals, resolver records and activation heads are not seeded
by this migration.

The eleven-file schema chain (the nine earlier plural migrations and two follow-ups)
was rehearsed against actual read-only Production function/constraint preimages
inside a disposable staging transaction. It passed, then rolled back; original
function definitions, plural tables and activation heads were restored exactly.
This verifies the planned installation path without applying it to Production.

The first candidate's browser Publish caught a private-table permission error:
the new actor check read `auth.users` from an invoker function. The failed Publish
left the activation head unchanged. The bounded repair,
`20261227224500_plural_s_governed_publication_boundary.sql`, uses the established
governed -ed pattern: a private checked definer function, fixed search path,
explicit service-role requirement and service-only public wrapper. It preserves
actor, environment, package, scope and concurrent-head checks without adding
direct users/authority-table grants. The updated rollback proof runs the
publisher with the actual database service role and rejects non-service calls.
The eleven-file installation rehearsal passes after this repair. Failed Preview
evidence remains retained; a fresh exact-SHA Preview/full browser proof follows.

## Current data and prepared change set

Read-only reconciliation covers the approved 52 entries: 25 targets and 27
necessary supports. Production has 39 entries; 13 are missing. Nine existing
canonical approvals can be reused unchanged, 20 existing entries need their
approved canonical facts completed, and ten need the approved revision. All
currently approved Production sense IDs remain in the proposed facts.

The missing spellings are bananas, cards, customers, ideas, instruments, numbers,
banana, card, customer, descendant, idea, instrument and number. Existing
Production identities differ from staging for 19 spellings. The prepared native
workbook uses current Production IDs for the 39 existing entries and blank IDs
for native creation of the 13 new ones; it does not copy staging word UUIDs.
Its native writer/reader round trip verifies 52 entries, 25 targets and all
lesson decisions. Reviewed supporting revisions use the standard explicit action.
Missing Production families must be resolved through normal native family controls.

Production currently assigns the twelve retained words plus scissors. The
approved change retains those twelve, removes scissors from future regular-s
work, and adds the thirteen approved targets including equity stocks. Preserve
scissors' Dictionary entry, historical evidence and issued snapshots. Preserve
the existing fries withdrawal and all 560 exclusions, including singular sign
and school as lesson targets. Dictionary-only supports are not pending targets.
No optional slide-support entries, other plural lessons or irregular-plural
identity changes belong to this release.

Local preparation artifacts are in `outputs/plurals-s-enablement-20261227/`:
`data-change-plan.md`, `regular-s-prepared-production.xlsx`,
`prepared-workbook.json`, `reconciliation.json` and
`production-schema-preflight.json`. Private before images and exact facts remain
in restricted local receipts. Existing approval timestamps must remain unchanged
for reused facts; all writes later require fresh current-revision/concurrency
checks and reconciliation of current native identities.

## Validation

`scripts/adle-plural-enablement-staging-regression.cjs` executes Production
branches against a staging adapter inside rollback: review/choice reuse,
publication and retry under the actual service role, all-eligible admission, all 25 atomic word admissions,
snapshot persistence, issued Finish authority, exclusion/withdrawal vetoes,
pause/restore and real parent-capture/source-scoped application plus atomic intake
with a legacy British mapping and deduplicated retry. Mismatched URL/environment,
unsupported scopes and other plural routes reject. Disposable environment/control
rows are test fixtures inside that transaction, not deployed settings. CLI Next
hooks adapt server modules; this does not claim a browser parent-review journey.

`scripts/adle-plural-schema-chain-staging-regression.cjs` covers the complete
installation rehearsal above. Both scripts assert the staging connection and
never connect to Production. Updated choice/family regressions reject unsupported
environments while accepting guarded Production support. Compiler coverage,
native workbook equality/authoring, pure progress tests, typecheck and focused
lint pass. Exact-SHA Preview and fresh browser Finish/reload/stale-tab proof are
required after this implementation; the completed receipts are recorded below
when available.

## Separate Production release gate

No Production candidate has been deployed and no Production data/control has
changed. Before a later approved release, refresh the data/schema before images,
reconcile current identities/revisions, apply only the reviewed schema/data set,
resolve native families, publish the 25 ready targets and prove native/export
equality and preservation. Retain resolver/source IDs, pending allocations,
distinct-word levelling and old issued lessons. Stop on unexpected conflicts.

Then stage and test the exact-SHA Production candidate with fresh provider
approval and side-effect-free authenticated HEAD readbacks. Promotion requires
the owner's separate release approval and all AGENTS gates: public identity,
policy/scheduler cutover, safety monitor, natural scheduler delivery and send
ledger. Keep the future-release hold enabled and main auto-deployment disabled.
Rollback pauses only regular-s with expected-head checks and preserves issued
work; restore the verified revision/previous alias, following AGENTS if an AI
binding/readback/cutover fails.
