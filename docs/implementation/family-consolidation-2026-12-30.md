# Family consolidation — 30 December 2026

Owner direction: work through the approved consolidation plan autonomously,
pausing for substantive teaching decisions, unverified preservation risks or
unavailable verification access. Keep lesson building moving. Do not replace the
microskill hierarchy or globally unhide grammatical relationships.

Authority: [canonical word-map contract](../contracts/canonical-spelling-word-map-contract.md).
Review: outputs/adle-family-alignment/system-consolidation-review-20261230/review.md.

## First slice: shared identity

Status: shared identity, access repair, stable reads and compact task navigation
and the legacy-meaning creation guard are released in Production at application
4022b7152f66994246e9d11d8f91bf6fe31d3be0. Both environments preserve backend
access; existing lessons and proficiency grouping remain intact. The earlier full
Cry proposal is on a separate branch and is not included in this slice.

The editor, suggestion wrapper, root creation and complete noun/verb adapters
now share one transaction lock and reviewed identity resolver. Existing keys are
reused. Unchanged membership retries do not add another approval. Conflicting
identities, different meaning IDs without reviewed equivalence, stale morphology
and incompatible base/root kinds produce explicit review feedback. Existing
recorded meaning equivalence remains supported. Native workbook and individual
feedback use the same wording.

The old CSV compatibility constructor remains available for its existing
publisher, but cannot create a parallel family where an exact current identity
already exists. Older signatures and historical references remain supported.

Migration: 20261230091024_shared_reviewed_family_identity.sql. The file was first
created with the Supabase CLI, then aligned to the actual staging migration
version returned by the connected migration tool.

## Verification so far

- Reproduced the pre-change native retry failure: SENSE_FREE_BASE_ALREADY_EXISTS.
- Rollback-only staging regression passes native creation/retry, suggestion
  convergence, complete noun/verb reuse, root reuse, legacy creation guard,
  conflicting identities, stale morphology, kind conflicts and explicit Cry
  meaning equivalence. Fixtures are fully rolled back.
- The resolver is executable only by the service role; anonymous and ordinary
  authenticated roles cannot call it.
- After staging installation and regression, fingerprints of twelve existing
  fact/registry/activation/draft/binding projections are identical. All 419 saved
  assignment snapshots are identical. No learner attempt was created by these
  checks.
- TypeScript and scoped ESLint passed before the final documentation update.
- A two-connection staging check confirmed competing authoring waits on the
  shared identity lock, then reuses the original family after retry. All changes
  were rolled back.

The later native proof and release results below close this initial verification
list. Remaining phased work includes route-by-route relationship access,
dependency-led semantic cleanup and retirement of compatibility logic. Meter and ambiguous
meaning/classification cases remain editorial holds, not automatic merges.

Native Preview checks subsequently passed two existing-family creation retries,
a native workbook download and two saved completed-lesson reloads. Full native
workbook imports with both Actual keys passed in rollback transactions. The
Preview also exposed known expensive inflection/root-language reads timing out.
The bounded follow-up, 20261230094442_scope_family_dictionary_reads.sql, disables
JIT only for the two existing inflection read functions and adds a backend-only,
word-scoped root-language read over the unchanged view. It was first installed in
staging and subsequently included in the guarded Production release below. Exact old/new projection comparisons and real API reads pass;
the two measured API reads completed in 845 ms and 717 ms. No predicates,
eligibility rules, relationship facts or global database settings were changed.
The restarted native proof on the repaired application build is recorded below.

The three other-thread dirty documents, including docs/decision-log.md, are
preserved. This receipt records the approved decision without editing that
concurrently owned decision log.

## Serious concern: existing internal-view access

The staging security advisory reported eight existing definer views with public
access. Read-only Production checks found anonymous and ordinary authenticated
SELECT grants on four of those views. Executing count-only queries as the
anonymous database role succeeded: writing_enrichment_replay_status and
writing_enrichment_event_resolution_metrics each contain 3,181 rows;
writing_current_occurrence_interpretations and writing_enrichment_rejection_metrics
are currently empty. No row contents were retrieved. A staging anonymous HTTP
HEAD also succeeded for the interpretation view; Production HTTP verification
was not completed because the cached publishable key was unavailable. The
database-role access is independently confirmed. This is an access exposure,
not evidence that a third party has used it.

The family migration creates no views or view grants; this issue predates it.
At that assessment, no Production access, application, scheduler or AI control
had been changed.

The owner subsequently explicitly authorised applying and verifying the access
repair in both environments, then continuing consolidation autonomously.
Migration 20261230093015_restrict_internal_writing_view_access.sql is applied in
staging and Production. Anonymous and ordinary authenticated SELECT are denied
on all eight views; backend service-role SELECT succeeds on all eight. Existing
view definitions, route heads and registry membership fingerprints are unchanged,
as are all 419 staging and 280 Production saved assignment snapshots. Anonymous
staging HTTP access is denied. Both environments now report no critical security
advisories. No application, scheduler, AI control, lesson or learner record changed.

The rollout hold for this issue is cleared. The original proposed SQL patch is
stored outside the deployable migrations
directory at outputs/adle-family-alignment/shared-identity-20261230/
proposed-internal-view-access-repair.sql. It removes anonymous and ordinary
authenticated view access while explicitly preserving backend service-role
SELECT. A staging transaction proved all eight role boundaries and backend
SELECT, then rolled back. After owner approval, the versioned migration above
was applied and independently verified in both environments.

Supabase advisory explanation:
https://supabase.com/docs/guides/database/database-linter?lint=0010_security_definer_view

## Native proof and stable root reads

The repaired c185322 application passed the full native irregular-plural lesson
through Finish, stale-tab retry, reload and summary reload. The verifier confirms
one completion, 28 attempt events, 12 individual-skill routes, one reflection,
no duplicate progress/rewards, and an unchanged compiled snapshot. Teeth was the
deliberately incorrect first target; feet was answered correctly. These are
explicit disposable staging fixtures, not an ordinary parent-review proof.

Concurrent editor reads still exposed a reusable-plan timeout. Follow-ups
20261230100045_stable_word_root_read_plan.sql and
20261230100710_avoid_unrelated_root_graph_reads.sql retain the authoritative view
for every positive root case, with a historical-source superset precheck for
unrelated words. All 181 current root-assigned staging words pass that precheck;
none is omitted. Six-word old/new read comparisons and the native editor retry,
workbook download and saved-lesson reload checks pass. These migrations were installed in
staging first, then included in the guarded Production release below. No global planner setting
or teaching eligibility has changed.

## Compact Family-to-lesson task navigation

The existing member chips and removal controls are retained. A lazy, admin-only
read in Family shows outstanding saved review tasks for the selected word meaning.
Each links to the same saved dependency ID under its lesson, including older
tasks outside the latest 100. The existing lesson review queue separates
relationships to resolve, outstanding lesson information, and ready-for-review
items using stored family-resolution and readiness states. Exact task detail
remains visible; this does not infer new eligibility or publish readiness.
Existing Schwa component-family choices and explicit assignment/recheck controls
remain in place. No new task store, background writer or learner policy is added.

TypeScript, scoped lint and authority-document checks passed. The protected
Preview and public navigation proofs below complete this workflow verification.

The navigation proof exposed a slow generic plan in the existing lexical-member
RPC on a multi-family word. 20261230102653_stable_lexical_member_read_plan.sql
separates its existing word and bounded-family scopes into dynamic reads over
the unchanged view. Staging comparisons cover both scopes, the 500-key bound
and null scope. This remains a backend-only, read-only function. The same proof
also found that a cached client transition could retain a hidden editor panel;
new exact-meaning word links use ordinary page navigation so the existing hash
reveal runs on arrival. The subsequent fresh Preview proof passed for these repairs.

The navigation runtime-log review then identified an existing fatal omission in
routeContentContractFor: newer plural and irregular-past routes were registered
but absent from its admin readiness-description switch. The existing regression
reproduced ROUTE_READINESS_CONTRACT_MISSING:irregular_past_word_lab; the native
endpoint logged the same failure for plural_s_word_lab. Six native inflection
routes now receive the existing governed/released-member description. This
changes no compiler, release admission or child eligibility. Default (135),
staging (140) and Production-environment (140) contract inventories pass. The
native navigation proof now explicitly requires a 200 lesson-readiness response,
rather than treating a visible panel as sufficient.

## First Production release and exact-meaning alignment

Production application bb9c78d652a755575c827edaaff52a1d7d1abc74 was promoted
with exact-SHA provider approval, authenticated candidate/public readbacks,
preserved terms and limits, and successful natural scheduler delivery. The
safety monitor passed with zero unrecorded sends. Native public admin navigation
preserves the exact meaning and saved task, opens lesson information and reloads
successfully. Task records did not change during navigation.

All 280 existing Production saved assignments and twelve fact/registry/lesson
projections were preserved through the application/database release. The original
419 staging snapshots are unchanged; one labelled disposable QA assignment was
added. Its temporary child scope was restored to the original eight-child scope.
The project hold and disabled automatic main deployment remain intact.

Of 89 exact-meaning legacy candidates, conservative screening held 43 (including
competing same-role families and combined definitions). Forty-six were aligned
to their unique already-approved complete-base meaning in Production. No family
key, family revision, definition, word membership, workbook alias, assignment or
lesson was added, merged or removed by this metadata alignment. The evidence
is in outputs/adle-family-alignment/shared-identity-20261230/.

Staging lacks matching current reviews for those Production records. Isolated
staging mirrors tested all 46 definition/role cases and rolled back every fixture;
no existing staging review was overwritten. An exact Production rollback
rehearsal then checked the real records. Post-apply verification confirms fourteen
fact projections, 280 snapshots, all 116 activation heads (112 current, four
already paused), and actual proficiency grouping results are unchanged. Grouping
inputs and word/skill group results match for 3,084 words and 133 skills. This
preserves outcomes for the same evidence/date without changing proficiency policy.

## Final prevention guard

The new rollback regression reproduced a gap: newer wording could create a
parallel family while a same-role legacy family lacked an explicit current
meaning. 20261230111203_require_review_before_replacing_unanchored_family.sql
requires meaning review in that case, or when an existing anchor's meaning was
removed. Exact existing retries still reuse their key. Once the older meaning is
confirmed and present, a genuinely different reviewed meaning may still have
its own family. No automatic meaning equivalence or merge is introduced.
The shared individual/workbook feedback now explains this review requirement
without assuming the definitions are identical. All thirteen staging regression
checks pass and fixture writes roll back. Production rollback rehearsal, final Preview/native checks, authenticated
candidate/public readbacks, and the exact-SHA guarded release passed. The safety
monitor and natural scheduler delivery passed with zero unrecorded sends.
Production native task navigation and reload passed on the released build.

## Second safe batch and current boundary

A closer review cleared 22 of the initially held definition-alternative cases:
the alternatives name examples, media, recipients, functions or synonymous
wording within one meaning (for example, a camera taking photographs or videos).
Definitions and approved parts were preserved. The same isolated staging proof,
exact Production rollback rehearsal and post-apply checks passed for this batch.

There are now 68 exact-meaning anchors aligned across both batches. Combined
post-apply verification confirms fourteen fact projections, all 280 original
Production snapshots, 116 activation heads and actual proficiency grouping
inputs/results are unchanged. The final staging readback preserves all original
419 snapshots and the original child scope; the single additional snapshot is
the labelled disposable native proof. Both environments report no critical
security issues after the release. All three other-thread dirty documents
remain unchanged and excluded from these commits.

Twenty-one candidate words remain held, plus Meter's existing classification
case. A fresh read-only dependency trace is at
outputs/adle-family-alignment/shared-identity-20261230/held-family-dependency-trace.json.
The review packet next-meaning-review.md describes the first bounded batch.
At this checkpoint Book, Car, Cat and Dog had distinct saved meaning/pronunciation
records that the exact-facts guard could not merge. The owner subsequently
approved an explicit reviewed-equivalence decision, tested it in staging and
released the four merges to Production. See the
[four-noun release receipt](four-noun-family-production-release-2026-12-30.md).
Their original meaning/pronunciation records remain intact; the original strict
exact-facts path is retained. Ignore
and Star also expose substantive meaning distinctions. Bookshelf remains a
valid Book + Shelf component-family example.

A final census leaves 721 approved current free-base families without explicit
meaning anchors: 543 have no reviewed meaning for that stored family role, 123
need a comparison between existing and reviewed wording, and 55 have an exact
meaning but still need part/overlap/editorial review. These are review categories,
not counts of duplicate families or broken lessons. Existing lesson building
continues; no bulk new assignments, task records or dictionary reviews were
created for this remainder. The wider relationship-reader consolidation and
retirement of compatibility paths remain phased work; their route-specific
admission and saved-source boundaries are unchanged.
