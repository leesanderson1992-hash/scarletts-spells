# Regular plural -s: final staging review and proposed release scope

Subsequent owner-approved Production-enablement preparation and the repaired
candidate's completed staging proof are recorded in the
[Production-enablement release review](plurals-s-production-enablement-2026-12-27.md).
This document retains the earlier staging-only build's evidence and approval boundary.

Staging validation passed on application commit
`fe01bda84a89b644986be5fc79c456153efec71e`, deployment
`dpl_GtMGvc4MmVWZZdhn6QGpVjsxbeYr`:
[tested Preview](https://scarletts-spells-7rvs3y9xy-leesanderson1992-hashs-projects.vercel.app).
This is a staging-only build, not a candidate that can be promoted directly to
Production. Production-enablement changes and a fresh candidate proof remain
necessary. No Production writes, deployment, promotion, merge or control changes
were performed. The public deployment still resolves to
`dpl_4t3osKhmraYVt8iSanDF9MhHzw1e`, SHA
`ab47cdb3cb5de5038ee7eccb7cd51959789d0f54` (read-only check at 22:11 UTC).

## Content proposed for release

Only `D4_INF_PLURALS_S`, with these 25 approved targets:
books, boys, cars, cats, descendants, dogs, girls, immigrants, ingredients,
keys, monkeys, parents, heads, schools, signs, toys, friends, games, bananas,
cards, customers, ideas, numbers, instruments and stocks.

Use the approved noun meanings, including company-equity stock/stocks,
lock-key and the reviewed ancestry relationship. Stock is not used as a
countable singular sorting example. Preserve complete noun bases and deeper
canonical analyses. Remove scissors from future regular-s eligibility, retaining
its Dictionary facts and historical/issued work. Other plural lessons and the
historical irregular-plural microskill are outside this release scope.

The lesson contains the four approved centred teaching slides and Meet the Words,
Singular/Plural Bin Sort, singular-to-plural Match, untimed Archery, Cover Check,
whole-sentence Dictation and scrollable Reflection. Archery has one round,
400 ms feedback for both correct and incorrect answers, ADIE's side-panel advice,
and a summary retaining the original answer and correct plural. There is no
second round. Teaching-slide examples are coded content as requested; assessed
words and activities consume approved published Dictionary facts. The optional
24 slide-support spellings are not runtime prerequisites or extra lesson targets.

## Coverage and evidence

Receipts below are in ignored local directories
`outputs/plurals-s-readiness-20261227/` (R) and
`outputs/plurals-s-staging-20261227/` (S). Private receipts are not a public export
and must not be printed indiscriminately. Earlier evidence remains intact.

| Coverage | Result and practical boundary |
| --- | --- |
| Native workbook | Original browser upload saved 25 targets plus 27 necessary supports. Invalid choices, supporting facts and family controls covered by native/atomic regressions. |
| Canonical target, practice, base and activity coverage | All 25 words compile through five six-word cases, 22 activity declarations and 23 assignment items; actual SQL snapshot validation passes (R `canonical-coverage.json`). |
| Teaching examples | Authored teaching content is release-bound; no Dictionary dependency for introductory examples. |
| Families and lesson decisions | Existing approved facts reused; selected meanings, noun bases, family identity, deeper parts and route choices validated. Wrong/stale/fact-changing choices rejected (R choice/family/approval-reuse receipts). |
| Blank and Full Active exports | Actual repaired-Preview browser downloads; all 25 word AND selected-meaning identities, facts and decisions match publication. Editorial queue empty (S `readiness-repaired-exports.json`). |
| Unchanged import; upload pause/resume | Full Active saved in 23 bounded browser batches, interrupted after three words and resumed after reload: 25 saved, zero issues/errors, zero new canonical approvals (S `readiness-repaired-active-reimport.private.json`). |
| Partial Publish and retry | Earlier real native publication admitted 23 ready words while two remained blocked, then all 25. Repaired-Preview scoped Publish/retry also passes without duplicate revision (S `readiness-repaired-scope-publish.json`). |
| Rollback/republish and concurrency | Actual staging activation pause/restore in a rolled-back transaction; existing issued work remains eligible, repeat restore is idempotent, stale head rejected, other 49 heads intact (R `resolver-alias-proof.json`). No destructive operational rollback was applied. |
| Finish/reload/stale retry | Fresh full browser lesson on repaired exact SHA: all four slides/seven stages, incorrect and correct responses, one Archery round and summary reload, both 400 ms timers, Cover, Dictation, Reflection, Finish, stale-tab Finish and completed-page reload pass (S `readiness-final-native-lesson.json`). |
| Scoring and independent attempts | One Finish, 22 attempt events, 12 individual skill routes, one reflection, six taught words, five correct-word schedules. Incorrect target remains pending; punctuation-only error retains target credit. First answers/snapshot unchanged; retry/reload adds no duplicate progress or rewards (S `readiness-final-native-lesson-verification.json`). |
| Resolver, intake and levelling | All 25 admissions and ten invalid-authority cases tested. Real parent manual capture, source-scoped application intake and atomic SQL insert/retry executed within rollback. Existing source/mapping identity, exclusions, allocation and historical records retained. Wrong child/parent, hidden mapping and draft/excluded words reject (R `resolver-alias-proof.json`). |
| British lookup repair | Exact-pair resolver and recommendation readers accept both en-GB/en_gb while returning original raw mapping identity; explicit withdrawal and non-British isolation pass. Token-safe automatic detection is separate and unchanged. |
| Preservation | All 21 protected original-table digests unchanged, excluding only the newly added disposable proof child's records. Other 49 activation heads unchanged. Regular-s scope adds only that proof child; all 25 published facts and teaching content unchanged. No new approvals or CSV requests (R `final-repaired-preservation.json`). |
| Security | Sixteen plural functions retain service-only execution; three plural tables retain RLS/no public reads. The three advisor INFO entries describe these intentionally service-only tables without policies (R `security-grants.json`). |
| Checks | Focused compiler/progress, workbook, resolver storage/visibility/runtime/bulk and choice/family/reuse regressions pass. Application typecheck, focused lint and authority-documentation check pass. |
| Preview errors | Error/fatal scan 21:11–22:11 UTC found one expected stale-checkpoint answer-lock rejection during the deliberately stale retry. The retry completed and database verification passed. No other errors/fatals returned; this is a bounded scan, not a zero-error claim. |
| Production | Identity readback only; no Production release proof or writes under staging authority. |

The final audit repaired a real legacy British-dialect lookup gap in
`lib/writing-engine/persistence/spelling-canonical-mappings.ts`. Queries use a
bounded indexable dialect set and preserve raw IDs/evidence. The new actual
function/SQL proof is `scripts/adle-plural-readiness-staging-regression.cjs`.
The fresh Finish proof above follows that repair and supersedes earlier Preview
proofs for the current application. No existing owner progress was reset.

## Limits of the proof

Parent capture and source-scoped intake were actual function/database tests in
rollback, with CLI Next hooks; they were not a browser parent-review journey.
The Preview does not exercise natural deployed intake cron: the intake feature
flag was enabled only in the proof process, and current Vercel metadata lists
the deployed intake flag for Production only. Future release checks must verify
the intended deployed worker configuration and natural scheduling separately.

Disposable children had no existing treasures. Retry deduplication and absence
of accidental reward writes passed; acquisition through the full Golden Nugget
journey was not independently proved. Native layout was exercised at 1440×900;
Reflection deliberately scrolls. Playback controls and British speech requests
were exercised, but audible quality was not independently heard by the agent.
Owner listening/design review remains distinct from those technical checks.

Three unnecessary early staging revisions for cars/cats/heads remain preserved
as recorded history. The approved-fact reuse repair and subsequent full unchanged
imports create no further approvals. This report does not erase that earlier
behaviour or extend the final preservation baseline back across approved edits.

## Next approval: prepare Production enablement

The concrete next scope is to make this approved regular-s lesson releasable,
then present its exact candidate and release receipts for final Production
approval. Approval of this preparation does not itself authorise Production
writes or promotion.

1. Replace the explicit staging-only application boundaries in plural workbook,
   roster/choices/family/publisher helpers, the readiness loader and specialist
   intake facts with correctly environment-bound Production-capable contracts.
   Preserve private grants, ownership, current selected facts, assignment vetoes,
   current release membership and source authority. Do not remove environment
   checks or enable other plural routes.
2. Prepare reviewed follow-up SQL for the nine staging migration contracts.
   Current choice/current-head constraints, noun review, publisher, assignment,
   Finish and atomic intake boundaries are staging-only. Do not blindly replay
   staging DDL or copy staging UUIDs into Production.
3. Build a scoped, read-only Production reconciliation/dry run: current word and
   selected-meaning identities, existing approved bases/parts/families, current
   assignments/exclusions, resolver and pending intake, activation heads and
   protected history. Reuse exact existing approvals. Show any conflict with
   approved facts before a mutation is proposed; never restore withdrawals.
4. Prove the Production-capable code/schema on staging, including a fresh
   exact-SHA complete browser Finish/reload/stale-tab journey after changes,
   real workbook export/upload/Publish equality, source-scoped intake, scoring,
   partial readiness/retry, concurrency and preservation. Retain old issued
   snapshots and distinct-word levelling; no inferred family migration.
5. Present the exact-SHA candidate plan and bounded data change set for separate
   Production approval. Only then stage a Production candidate, verify private
   authenticated pages/workbooks, exact-SHA provider approval and side-effect-free
   HEAD readbacks, and promote only the tested candidate. Complete policy and
   scheduler binding, safety monitor, natural scheduler delivery and send-ledger
   checks. Keep the future-release hold enabled and main auto-deploy disabled.
6. Rollback uses the expected activation head to pause only regular-s while
   preserving issued work, then restores the verified revision/previous alias.
   Follow AGENTS for failed AI binding/readback/cutover: disable AI control and
   scheduler as required and restore the previous alias. No stale SHA approval
   or global bypass is permitted.

This plan leaves Production untouched until its separate approval. It does not
authorise -es/-ies/-ves, irregular-plural moves, unrelated Dictionary revisions,
learner resets, or global release-control changes. The existing
[staging implementation record](plurals-s-staging-2026-12-27.md),
[AGENTS release gate](../../AGENTS.md) and
[ADLE authority map](../architecture/adle-authority-map.md) remain applicable.
