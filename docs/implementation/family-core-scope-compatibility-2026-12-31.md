# Retaining reviewed family scope when the base meaning is confirmed

The 287-case Production rehearsal caught two existing links disappearing from
both the shared spelling reader and its older view: Painter under Paint and
Especial's own base link. The data transaction rolled back. No family cleanup
rows from that rehearsal were committed.

Both families had older approvals made against their legacy declared meaning.
Confirming the missing precise base-meaning reference activated an old
meaning-change timestamp guard. That guard did not account for the fresh named
core review certifying the unchanged scope. Paint's reviewed common core
includes painting a surface and making a picture; no extra context family or
Dictionary meaning is needed to retain Painter's original declared scope.

This follows REVIEWED_CORE_FAMILIES_V1 in
[the canonical word-map contract](../contracts/canonical-spelling-word-map-contract.md).
Precise Dictionary meanings, component applicability, lesson use and proficiency
group identity remain separate.

The migration adds one service-only coverage predicate, used by both readers.
For a whole-word self link it requires the same precise word/sense, current
analysis, a whole free-base component, the unchanged legacy declaration and a
current named core review made after the meaning change. For a retained alias
it requires the versioned reviewed related-core equivalence, the exact legacy
meaning stored with the original approval and a review made after the change.
Current accepted meaning snapshots must still validate.

The existing guards for latest approval/withdrawal, current analysis, explicit
removal, grammatical classification, approved family status and alias validity
remain in place. An unrelated later meaning edit is still blocked. This is not
a general unhide operation and creates no word, family, lesson assignment or
proficiency group.

The rollback-only Stage regression first reproduces both missing links, then
verifies retention of the same approval IDs through both readers. Negative
cases cover withdrawal, a later meaning change and grammatical classification.
All fixtures roll back. Stage security, performance and health checks and the
TypeScript/proficiency regression checks accompany the proof. A fresh Preview
continues the native family Save, reload/retry and old completed-lesson readback
before the Production rollout resumes.

Evidence is stored under
`outputs/adle-family-alignment/batch-cleanup-release-20261231/`.
