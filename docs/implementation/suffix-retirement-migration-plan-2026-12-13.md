# Suffix retirement and resolver migration plan

Prepared 13 December 2026. Status: planning only; no Production writes, code deployment or retirement performed by this task.

## Objective and current baseline

All fifteen revised suffix lessons are enabled in Production. Finish retiring superseded catalogue identities and reconcile new-work resolver/learner routing without changing approved Dictionary facts, resurrecting assignments or rewriting issued lessons.

Production baseline from the preceding live audit: be213ed8f5ce381a8eb9dc25604e6462574e263a, deployment dpl_7RK3HQXiavrMwsQSf7QRTCSevduZ. Recheck the alias and flags immediately before implementation and cutover; these are dated observations, not a future release authority.

The four predecessor catalogue entries are still active and assignable. The successor table exists, but there are no resolver-mapping merge receipts. Current active/visible legacy resolver rows:

| Legacy identity | Default successor | Resolver records |
| --- | --- | ---: |
| D4_MOR_SUFFIXES_LY | D4_MOR_SUFFIXES_LY_ALLY | 4 |
| D4_MOR_SUFFIXES_OUS | D4_MOR_SUFFIXES_OUS_IOUS_EOUS | 8 |
| D4_MOR_SUFFIXES_TION | D4_MOR_SUFFIXES_ION_NOUNS | 5 |
| D4_MOR_SUFFIXES_SION | D4_MOR_SUFFIXES_ION_NOUNS | 4 |

These 21 records have visibility-enabled evidence events but no automatic_detection_eligibility metadata. A direct read through the Production token-safe resolver RPC returned none of the 21. This establishes a gap in that automatic-detection path; it does not establish that every other resolver path is broken. Renaming the keys alone will not address eligibility. Do not label every spelling token_safe without examining ambiguity and the existing governed classification path.

Additional fresh, aggregate Production inventory:

- 16 active learner needs retain predecessor keys: 12 awaiting_review_outcome and four pending (OUS one, SION one, TION two).
- 16 intake candidates on predecessor keys are already activated. They are provenance, not an unactivated queue to replay.
- Two active legacy OUS level-allocation rows remain.
- Twelve awaiting-review needs must keep their issued contract. Check assignment references on all four pending needs before deciding whether any may move.

The most recent native pool evidence totals 325 word–skill memberships across all fifteen lessons; regenerate exact identities and queue/export comparisons for the migration rather than treating this historical count as a new proof.

## Assignment authority and exceptions

Retirement means unavailable for new catalogue assignment/selection, with a readable successor link. It does not delete historical identities, old lesson payloads or evidence. All fifteen current keys stay active. Aliases must remain usable for historical lookup without appearing as assignable lessons.

The assigner and latest per-word decisions govern teaching eligibility. No blanket spelling-ending ban, forced restore, new approval or automatic expansion of a lesson pool.

Two verified exceptions require explicit handling in the migration design:

- information has an explicit Production deassignment from ION_NOUNS (sequence 1692), and the latest published native pool places it in ATION. Its old TION resolver record needs a word-specific destination consistent with that assignment, not a mechanical TION-to-ION conversion. Preserve the ION deassignment.
- happily has an explicit legacy LY deassignment (sequence 160), and is absent from the latest LY_ALLY native pool. Preserve its spelling-correction evidence, but do not create a LY_ALLY teaching target or restore the word. Its teaching route must remain withdrawn unless the owner explicitly reassigns it.

The other legacy resolver words are equally, quickly, slowly; dangerous, famous, mysterious, nervous, poisonous; confusion, decision, division; action, education and invention. Some have multiple spelling records. Verify each record against current selected meaning, assignment and published native availability. Do not infer destination from spelling alone; education is currently in the ION native pool under the later canonical-word-sum decisions.

## Proposed implementation sequence

1. Create a private, bounded read-only inventory and exact before-state manifest. Include all four predecessor and fifteen current keys, all mapping IDs/eligibility/visibility/events, affected relationship decisions, sense bindings, learner needs and sources, intake state, allocations, published content versions, and assigned/native/export identities. Keep authentic misspellings, learner IDs and credentials out of public reports. Record schema, indexes, unique constraints, exact SHA, timestamps and fingerprints. Bound queries by affected keys/word IDs; measure reads, duration and payload size.
2. Produce a per-record disposition manifest: default successor, approved word-specific destination, correction-only due to deassignment, or blocked for genuine ambiguity. Include the current assignment decision sequence and content identity as preconditions. Review automatic-detection eligibility using the existing governed API/event mechanism; separate token-safe typos from contextual cases and disabled cases. Missing classification is not permission to bypass the detector guard. Only request a new editorial decision if the existing evidence cannot settle it.
3. Prepare a bounded migration change from the live source. Reuse scripts/refactor-suffix-curriculum.mts safeguards, but do not run it unchanged: its fixed successor update would misroute information and it does not resolve automatic-detection eligibility. Avoid rerunning its broad profile/bootstrap/levelling work blindly. Scope the retirement pass to affected identities/records, with an exact-SHA authority manifest and explicit row preconditions. Use transactions, a migration advisory lock, lock/statement deadlines, idempotent event keys and before/after receipts. Abort on unexpected concurrent changes instead of overwriting them.
4. Move eligible active mapping records while retaining IDs, correction text, status, visibility, evidence events, creators and provenance. Handle collisions before writing. A spelling correction may remain valid when teaching is withdrawn; preserve that distinction. Detect inactive/hidden historical records too, and prove they cannot be reactivated onto a retired teaching identity accidentally. Retain historical rows when appropriate, with new-work successor projection.
5. Reconcile only genuinely unissued pending needs and unactivated intake. Preserve demand/source references, parent holds and reteach state. Merge duplicate child–word–skill needs deterministically without discarding evidence, duplicating attempts or manufacturing mastery. Never replay the 16 already-activated intakes. Leave issued/in-progress/awaiting-review records and their completion contracts unchanged. Verify later new work uses the destination after old work finishes.
6. Reconcile relationship authority, selected senses and levelling only where required. Existing canonical facts and approved parts/family links stay unchanged. Preserve all deassignments and explicit later restores. Rebuild affected allocations from distinct approved ordinary words at their effective levels; do not add overlapping legacy counts. Retire/supersede the two legacy OUS allocation rows only with equivalent current allocation evidence.
7. Retire the four catalogue entries for new work in the same controlled cutover as mapping migration. Preserve successor metadata, historical lookup and provenance. Test that resolver SQL still returns eligible migrated mappings after retirement; it currently joins active/assignable catalogue records, so retiring first could suppress unmigrated records. Check admin selectors, assigner, intake, scheduler/new assignments and dated lesson reopening.
8. Run staging rollback and applied/repeated-migration proofs before Production authority. Use disposable fixtures for old/new duplicate needs, parent holds, awaiting-review/in-progress lessons, mapping collisions, hidden and context-required mappings, information’s cross-lesson destination, happily’s withdrawal, and concurrent assignment edits. Include actual governed resolver reads and assignment/Finish/reload/retry on the resulting lessons. Use the shared_authoritative compiler. Report synthetic CLI hooks separately from real browser interaction; do not claim audible testing unless performed.
9. Prepare the exact, reviewable Production row-change manifest, code diff if required, verification receipts and rollback instructions. Request task-specific Production migration/deployment authority only at this point. The current request authorises planning, not the data cutover. Follow AGENTS.md exact-SHA candidate/public readbacks and AI policy/scheduler gates if a code release is needed. Preserve project future-release hold and disabled main auto-deployment.
10. Perform the authorised cutover, then compare all fifteen native pools and exports, queues, assignment decisions, actual resolver results, new-work identities and protected historical fingerprints. Check runtime errors, safety monitor and fresh scheduled delivery when affected. Publish a concise completion matrix and evidence paths, including any genuine unresolved classifications rather than calling partial work complete.

## Release acceptance criteria

- All fifteen revised lessons remain enabled; four predecessor entries are inactive and non-assignable for new work, with correct successor metadata and working historical lookup.
- Every one of the 21 mapping records has a documented disposition. All eligible automatic-detection records are returned by the actual governed detector with the correct correction/teaching route. Context-required, disabled and deliberately deassigned cases retain their intended restrictions.
- information routes only to its approved teaching assignment; happily is not silently restored. No hidden mapping becomes visible as a side effect.
- No unissued eligible need remains stranded on a retired identity. No duplicate active successor need, duplicated intake processing or loss of source evidence. Parent holds and reteach state survive.
- The 12 awaiting-review needs, their issued payloads, attempts, reflections and rewards remain unchanged. Old lessons can finish/reload/retry; later work uses the revised identities.
- Approved meanings, pronunciations, sentences, morphology, families, selected senses and published snapshots have matching before/after fingerprints. No repeat owner approval.
- Every assigned non-Active word remains visible in Bulk review with a real reason; Active export equals native selectable IDs for each lesson. A migration does not silently expand or shrink pools.
- Effective levelling uses distinct eligible words and preserves overrides; no invented progress or mastery.
- Staging apply, rollback and repeat-run proofs pass. Production changes have exact receipts and bounded read/write/egress measurements.

## Rollback and stop conditions

Capture a reversible, per-row before/after journal for every changed table, including governed eligibility events, intake demands/links and allocation changes. The existing migrator rolls back an uncommitted proof but is not by itself a complete post-commit reversal procedure. Prepare and test a separate guarded reversal before cutover.

Before commit, abort atomically on stale preconditions, missing authority, ambiguous routing, uniqueness conflicts, unexpected pool changes or any preservation failure. After commit, reverse only unchanged migration-owned state using the receipt/precondition journal; do not overwrite subsequent real learner work or new admin decisions. If new work has already occurred, retain successor compatibility and use a targeted repair instead of a blind database rewind. Follow the existing AI/scheduler failure procedure if a code release readback or cutover fails.

## Evidence and source references

- docs/implementation/suffix-curriculum-refactor-2026-12-06.md, final original-chat handover; later owner decisions and canonical-word-sum assignments supersede old spelling-only boundaries.
- scripts/refactor-suffix-curriculum.mts: existing transactional migration, authority gates and protected-history checks; requires the bounded adaptations described above.
- lib/adle/morphology/suffix-curriculum.ts: successor projections and activation flags.
- lib/adle/word-skill-relationships/suffix-skill-merge.ts: assignment decision merging and veto preservation.
- lib/writing-engine/persistence/spelling-canonical-mappings.ts: governed eligibility and resolver projection.
- supabase/migrations/20261205233000_suffix_curriculum_identity.sql: successor/receipt schema and resolver scope.
- outputs/ous-definitions-20261213/: most recent all-lesson pool, Production activation and release evidence (private ignored local outputs).

No implementation, staging execution or Production migration is claimed by this plan.
