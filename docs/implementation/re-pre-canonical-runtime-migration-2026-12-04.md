# Re-/pre- canonical runtime migration — 4 December 2026

Objective: every word fact used by the re-/pre- ADLE lesson comes from the approved immutable published Dictionary payload for its selected teaching meaning. Target and practice words share this authority. Curriculum instructions remain authored lesson content.

## Scope and implementation

Enable D4_MOR_PREFIXES_RE_PRE in the existing canonical prefix revalidation scope. Read meanings, parts/glosses, base/root facts, prefix groups and dictation from loadPublishedPrefixRuntimeFacts. For re-/pre-, parts and base/root facts are extracted directly from the approved canonicalMorphology block; route fields supply only a validated prefix/group decision. Preserve existing sense-binding, published-version, rollback, association, member-consistency and deassignment checks. Reuse shared typed adapters and importer/publisher.

Introductory cards, introductory examples and build-choice feedback examples now resolve against this same published pool. An unrelated distractor affix retains curriculum rules but has no copied word example. Canonical profiles no longer query mutable metadata or dictation heads; legacy compiler witnesses retain their existing preparation path.

The initial Production audit found 32 native members, with 28 linked published canonical payloads. Predict, preschool, preview and replay had complete approved facts but lacked those publication links. Published their existing approvals through the actual deployed staged publishing API. Their approved sense sets and analyses were preserved. All 32 now have immutable published canonical authority.

## Activity coverage

| Activity | Canonical source checked for targets and practice |
| --- | --- |
| Introduction and prefix cards | Published spelling, meaning, base/root and prefix meaning |
| Discovery | Published whole-word meaning and base/root meaning |
| Split | Canonical parts, visible letters, joins and outer prefix boundary |
| Meaning sort | Published prefix meaning group and whole-word meaning |
| Build and choice feedback | Published remainder, target meaning and examples; curriculum choice rules preserved |
| Controlled spelling | Published spelling and canonical word identity |
| Sentence dictation | Published selected-meaning sentence and exact target token index |
| Reflection and teaching-page reminders | Same published prefix cards and examples |

## Verification

- 32 Production words checked as both target and practice: 64 compilations in shared_authoritative mode. All activity facts and examples equal their immutable published canonical payloads.
- Stale mutable metadata, sentence copies and profile/build examples injected through a read-only test client cannot override published facts. Matching poisoned route/member parts and base meanings also cannot override canonical morphology.
- Wrong teaching sense, missing publication and explicit deassignment each reject the affected word.
- Single-skill runtime loading measured at 11 batched requests and approximately 253 KB for 32 words; no mutable metadata or dictation-head query.
- Staging workbook: existing rewash and genuinely new disposable rewashed/prewashed fixtures imported through the actual shared workbook action. New words linked to the existing approved wash family. Only the selected new fixtures were published; unrelated pending review was preserved.
- Same-workbook resume, invalid prefix choice rejection and repeated unchanged prewashed imports staying Active passed.
- Real approved-but-unpublished staging edit to rewashed did not alter newly read published runtime facts or the existing generated snapshot. Original fixture facts restored afterward.
- Actual rollback removed the two fixture publications; republishing restored the four-word canonical staging pool. Existing generated snapshot stayed immutable.
- Authenticated disposable staging assignment generated through the real writer. Real completeAdleLessonPartAction reached completed status; reload/retry retained 16 attempt rows without duplication. Framework cache/navigation/after hooks were stubbed in the CLI harness.
- Typecheck, focused lint and canonical/example/import/hyphen/runtime regressions pass. Read-only integration script is scripts/re-pre-canonical-runtime-integration.cjs.

Release evidence and exact deployed identity are recorded under ignored outputs/re-pre-canonical-migration-20261204/. No browser-driven learner interaction or audible playback is claimed. Existing generated lessons retain their immutable snapshots.
