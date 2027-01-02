# Isn’t: final family close-out — 2027-01-02

The owner explicitly authorised staging, both older workbook-draft checks,
lesson/levelling comparisons, release of passing corrections and Production
rechecks. Keep Is as the contraction base, with its existing grammatical link
to Be. This completes the last family-meaning review case without merging or
retiring a useful teaching base.

## Applied facts and boundaries

- Retain the existing approved definition: “A short way of saying 'is not'.”
- Retain two spoken syllables and primary–unstressed stress. Replace the incomplete
  sound-list field with careful British `/ˈɪz.ənt/` in a reviewed pronunciation
  record. The existing metadata version is retained as superseded history.
- Add one current reviewed contraction meaning, `isnt-contraction-is-not`, and its
  exact parts: **is + not → isn't**, with **not → n't** recorded as a contraction.
  In the current canonical format both source words are whole-word base parts;
  the explicit contraction transformation carries the shortening. No ordinary
  suffix rule or Not family is created. The older `auxiliary_contraction`
  morphology record remains unchanged.
- Approve Is’s whole-base self-link against its existing `closeout:is-present`
  meaning; confirm the family meaning reference with that approval. The raw
  family revision/key and its older members remain unchanged.
- Add Isn’t’s exact contraction membership under `is_verb_base_family`.
  Is → Be remains a reviewed grammatical relationship, with no change to its
  reviewed facts, fingerprint, lesson choices or levelling group.
- Preserve both original workbook drafts, IDs, payloads and contraction skill.
  The current editor shows the new approved facts when an old draft is opened;
  each original snapshot stays readable under History and cannot overwrite the
  newer facts.
- Preserve the approved sentence recording, “It isn't time to go yet.” No audio
  is generated or reapproved. A separate isolated-word recording is not asserted
  to exist and is not used as a family-review gate.

## Release method

Reviewed data only. Production and the tested staging Preview both run application
`c53dd8676998bc0988c8f38cc5fd4975c6343b79`. No application code, schema, grants,
runtime flags, provider terms, approval bindings or scheduler binding changes
are needed. The current exact-SHA release controls remain active.

Production: `dpl_5yX184K7dsGBDyq4rstcQNZGGrpn` at
<https://scarletts-spells.vercel.app>.
Staging: `dpl_FZjpW4BGhjB7pG9FLhDrQNpZNjYM`.

Staging originally lacked the two older workbook drafts. Their original payloads
were copied into staging under the same IDs with explicit QA provenance; no
Production draft was changed. The IDs are
`857d2e83-a993-46e9-8385-d8222487b5a8` and
`1092935c-378d-4c54-9f24-965ac5b4eecf`.

## Verification

Completed in staging and Production. Evidence is local under
`outputs/adle-family-alignment/isnt-family-closeout-20270102/`.

| Check | Result |
| --- | --- |
| Staging and Production data rehearsals | Exact current facts and links pass; Production rehearsals rolled back before release. Scoped comparison permits only the two new Is/Isn’t memberships, one reviewed Isn’t meaning/parts set, one confirmed Is family meaning reference and the versioned Isn’t pronunciation metadata. Existing facts and immutable history are preserved. |
| Native browser, staging and public Production | Correct pronunciation and two syllables survive reload. Both older drafts display current approved facts and preserve exact original snapshots under History, including after reload. The compact Is family is approved and shows Is and Isn’t; its review flag is absent. No browser writes or client errors. |
| Workbooks | Both original draft payloads and their skill keys remain unchanged and structurally readable. A real XLSX round-trip through the shared workbook parser preserves the Is key, contraction relationship and pronunciation, with zero pending families. No workbook import or lesson assignment was performed; uploader capabilities are unchanged. |
| All lesson readbacks | All 142 scopes / 138 readbacks compare identically before and after, including 134 released lessons across 18 route types. The shared comparator normalises only existing duplicate preview entries; no fact-specific exceptions or field masking. |
| Same learner evidence | Fixed 2027-01-02 and the same 634 attempts: all 297 Parent V2 scored outcomes, 308 older reports, word states and proficiency relationships match, both in the rollback rehearsal and after committed release. Only audit input fingerprints are excluded from scored-outcome comparison. |
| Existing learning and authoring data | All 280 saved lesson snapshots and 116 release heads/currentness preserved. Registry/workbook keys, all older drafts, published sense bindings, word/skill groups, grammatical verb-form versions, past choices, root-only exclusions and recordings unchanged. No merge, retirement, new family, group, publication or assignment. |
| Post-browser integrity | All committed Dictionary/family/lesson/learner state matches the approved after-state. Root variants additionally match the prior verified release checkpoint; they were outside this correction. |
| Live controls | Same exact application SHA/provider approval/runtime; public authenticated HEAD 200; natural scheduler delivery after the data release returned 200; safety monitor true, no unrecorded sends. No error/fatal runtime logs in the observed post-release window. No application redeployment or schema/grant change. |

The final structural audit covers all 1,516 current families and 2,731 reviewed
word/meaning/component links: **zero flagged families, zero missing-meaning
review tasks, zero broken current links and zero root/word meaning-anchor
mismatches**. All 171 History identities, 33 grammatical links and 72 root-only
support-entry exclusions remain. This closes the defined family cleanup review
queue. It does not claim semantic/audio approval of every Dictionary entry or
publish pending lesson-authoring work.

Machine-readable result: `completion-summary.json` in the evidence directory.
Principal receipts: `staging-native.json`, `production-native.json`,
`production-workbook-proof.json`, `production-readiness-comparison.json`,
`learner-after.json`, `production-audit-after.json`, `post-browser-integrity.json`
and `guard-readback/live-safety.json`.

The first staging browser attempt encountered Vercel SSO; the authorised local
OIDC path restored access without changing protection. An early older-draft
assertion targeted a field while the Meaning view was open; opening the existing
Pronunciation view fixed the test, with no app change. The integrity verifier's
initial variant check lacked a captured field; it now compares to the prior
verified release checkpoint explicitly. All final fresh checks pass.

Temporary auth artifacts were removed without signing out the owner; private
learner evidence remains local with restricted permissions. The three unrelated
other-thread dirty documents are unchanged and excluded from the commit.
