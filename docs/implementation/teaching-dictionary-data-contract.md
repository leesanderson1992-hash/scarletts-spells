# Teaching Dictionary Data and Release Contract

## Authority

This document is the implementation contract for Teaching Dictionary content
packages. It supersedes the import/package portions of the historical Phase 5A,
5B and implementation-order documents.

The operating principle is:

```text
human-approved workbook
→ deterministic immutable package
→ validated staging release
→ same-package production release
```

The workbook is the human review surface. The immutable package is the only
database input. Candidate folders and generated SQL are never database inputs.

## Separate content layers

### Canonical word readiness

`canonical_word_batch_v1` makes factual word capability available:

- en-GB identity and display spelling;
- frequency, curriculum/age and complexity bands;
- pronunciation metadata;
- reviewed linguistic morphology and child-facing word sum;
- contextual dictation;
- provenance, source and licence decisions.

It does not diagnose a child, prescribe a micro-skill or create a
word-to-micro-skill support link. A canonical word is used only when a later
approved correction and active teaching route activate it.

### Micro-skill teaching content

`micro_skill_content_batch_v1` is independently governed content for a
micro-skill, including teaching-content versions, field reviews and
transfer-selector profiles. It is not part of a canonical-word batch.

### Factual repairs

`canonical_word_repair_v1`, or an optional
`canonical_word_repairs.csv` within a word batch, must include explicit current
value preconditions and complete reviewed replacement values. A repair
intention without the factual replacement data is retained as a deferred
worklist and is not imported.

A repair-only package contains only `release-manifest.json` and
`canonical_word_repairs.csv`. It has zero word, morphology, dictation and
source rows; its approved repair workbook and the CSV are both hash-verified.
For the supported `metadata_add` repair, the word key must resolve to exactly
one active canonical word and `expected_active_metadata_count` must be `0`.
The transaction adds an approved metadata row and never changes the word
identity or creates teaching, learner or runtime records.

`metadata_replace` is reserved for review-provenance completion. It requires
one active metadata row and a SHA-256 fingerprint of every current factual,
source, status and reviewer value. The release rejects any factual difference,
supersedes the prior metadata row for audit, and inserts its identical factual
replacement with the reviewed-by/date fields completed.

When production genuinely lacks a factual row already present in staging, a
reviewed repair may declare `productionBaselineReconciliation`. This exception
is production-only. Its factual, source, licence and approval fields must match
an immutable repair package that is already applied and verified in staging;
only the environment-specific repair type and current-state precondition may
differ. The evidence release ID, evidence hash, approver, date and justification
are hash-covered in the production package and persisted in its ledger proof.

## Canonical package format v2

Required files:

```text
release-manifest.json
canonical_words.csv
canonical_word_metadata.csv
canonical_word_morphology.csv
dictation_sentences.csv
teaching_content_sources.csv
```

Optional:

```text
canonical_word_repairs.csv
```

The package contains no empty placeholder teaching-content files. Unknown files
are rejected.

The manifest records the release ID, package type/schema version, workbook and
file hashes, composite package hash, source commit, required migration
versions, reviewed row counts, reviewer/source approval summaries, expected
target tables and prohibited table families.

The composite SHA-256 is calculated from every release-authorising manifest
field: release ID, package type/schema, workbook and CSV hashes, deferred
repair hash, source commit, migration requirements, counts, review and source
approval summaries, and allowed/prohibited target policy. The approved workbook
and any deferred-repair file are hashed again when the package is loaded. The
same reviewed inputs and release ID must produce the same package hash.

## Review and validation gates

Every promoted word must have exactly one active approved row in each factual
file. Validation fails when:

- an identity is duplicated or is not active en-GB;
- frequency, age or complexity banding is missing;
- British IPA, syllable count, stress or schwa status is incomplete;
- morphology is unresolved or an approved analysis has no structured parts or
  child-facing word sum;
- dictation does not contain the target exactly once at the zero-based token
  index, or audio text differs;
- named review is missing;
- a source is not `importable` or its legal status is not `passed` or
  `not_required`;
- a repair lacks its expected current state or reviewed replacement fields.

MorphoLex segmentation is linguistic evidence. It never automatically becomes
a word sum or lesson route.

Transfer selectors use normalised `type:surface` keys derived from the reviewed
structured parts, for example `suffix:ing` and `root:vis`. Coarse source labels
such as `SUFFIX` are retained as evidence but cannot activate a selector by
themselves.

## Shared affix compiler projection

The shared affix compiler is a read-only consumer of facts already accepted by
the current Dynamic Prefix V2 and Dynamic Affix V3 profile loaders. Selection
remains outside compilation. The projection preserves reviewed semantic base,
teaching surface, form, meanings, child decomposition, true morphology,
transformations, provenance and dictation. It does not write a Teaching
Dictionary table, add a column, loosen loader readiness, activate a profile or
author a missing transformation.

The select-only staging proof uses the pinned staging project and permits only
GET/HEAD. It creates no learner fixture or assignment and records only redacted
hashes and counts. Production access is rejected. Its receipt is
`docs/implementation/qa/adle-shared-affix-staging-proof-2026-08-01.json`.

The exact approved `D4_MOR_PREFIXES_UN` profile/member projection is governed
by immutable release `adle_dynamic_prefix_un_profile_staging_v1_2026_08_02`.
That staging-only release resolves the seven existing canonical identities by
`word_key`, inserts one disabled profile and seven members, and fingerprints
the protected dictionary before and after. It must create or update zero
canonical word, metadata, morphology, dictation or learner/runtime rows.

The five-profile child-facing Prefix catalog is governed by immutable staging
release `adle_dynamic_prefix_pedagogy_staging_v1_2026_08_03_r2`. It updates only
existing active reviewed profile JSONB fields (`meaning_bins`,
`prefix_choices`, and `intro_content`). The package contains all 12 definitions,
ordered pools, selected-category mappings, and a seven-member validity audit per
profile. Each member audit is a complete choice-verdict matrix: every selectable
form is explicitly accepted or rejected and exactly one declared target is
accepted. JSONB key order is ignored; the separate choice array retains the
reviewed learner-facing order. The guarded transaction captures the previous profile
projections and must leave learner, assignment, attempt, schedule, and reward
counts unchanged.

The separately governed production release ID is
`adle_dynamic_prefix_pedagogy_production_v1_2026_08_03`, with accepted package
SHA-256
`9890cf6149b3a411b2ea1aa4cd097b1727fa12678b72a52d3d36572c9f400a10`.
Its Teaching Dictionary ledger package type is
`micro_skill_content_batch_v1`. Because this reviewed micro-skill package has
no separate workbook, the immutable human-reviewed manifest is the review
surface and its accepted SHA is persisted as both the required workbook/source
fingerprint and package fingerprint, with that basis recorded in receipt
metadata. The 2026-08-03 production content transaction verified, but the
later live QA-route activation gate failed; guarded deactivation restored the
prior profile projection and marked the batch `deactivated`. Renewed authority
used a fresh plan-bound `reactivate` command against that same deterministic
receipt—no second catalog or batch—to republish only `meaning_bins`,
`prefix_choices`, and `intro_content`. The batch is now `applied`, accepted
profile projection SHA-256 is
`1abb9e9332cf947ae67cb020eb0cf05bc2c793f061096a1a991e88ddce2e0384`,
and the retained rollback and protected snapshots remain exact. Natural
production observation began on 2026-08-03 after shared-authoritative and live
route verification. See the
[production rollback receipt](qa/adle-dynamic-prefix-pedagogy-production-rollback-receipt-2026-08-03.md).

## Database release invariants

- Canonical batches contain 1–1,000 reviewed canonical entries.
- Repairs and reused sources do not count toward the batch limit.
- A conflicting active identity fails closed. An exact existing `word_key` may
  be refreshed only when preflight resolves one active en-GB row. Its canonical
  ID is retained, prior factual rows and the complete before-state are
  preserved, and target-specific new/reused counts are receipted.
- An existing source key is reused only when all factual and legal fields match.
- Exact-package reruns are verified no-ops.
- A reused release ID with different content is rejected.
- The importer writes in one serializable transaction under an advisory lock.
- Inserts are parameterised and chunked; generated literal bulk SQL is not a
  supported release format.
- The transaction assumes `teaching_dictionary_releaser`, which has no write
  rights to learner, assignment, evidence, proficiency, reward or Word Treasure
  tables.
- Verification compares persisted canonical row digests as well as counts.
- Production requires the exact package to be applied and verified in staging.

Canonical releases must create zero support links, teaching-content versions,
learning items, assignments, evidence, proficiency, rewards and Word Treasure
rows.

## Deactivation

Release data is never destructively deleted. Guarded deactivation may supersede
an unused release’s wholly new factual rows. It must block when any runtime
table references a released word. A release that refreshed an existing
canonical identity requires a reviewed restoration or repair release rather
than generic deactivation.

## Canonical-intake teaching demand (2026-08-04)

A reviewed resolver-visible mapping establishes the target token before
Teaching Dictionary existence is tested. When the exact word row or another
route-required reviewed dependency is missing, the intake candidate is
`pending_content` and links to one stable Teaching Content Demand. It is not a
Resolver Demand.

Teaching facts remain solely in governed dictionary sources. Intake stores
only evidence references, demand workflow, reconciliation work, and history.
Creating a canonical row attaches its ID to the existing token-keyed demand; it
does not duplicate or complete it. Governed word and Prefix releases enqueue
affected targets when the queue contract is available.

The mapping `urnlocked -> unlocked` remains exact while the missing reviewed
`unlocked` package is reported as `canonical_word_missing`,
`teaching_content`, and `pending_content`. Runtime code must not substitute
`unlock` or infer missing teaching facts.

### Root teaching reference examples

Reviewed root revisions may include `teaching_examples` alongside their origin
and short root meaning. These are display references: they do not create a
word, approve a family membership, or admit an ordinary spelling target.
Existing member and variant snapshots remain governed separately. Revision
writers that omit examples inherit the preceding revision's references;
explicit `[]` removes them. Earlier origins and definitions remain in immutable
family revisions. Mixed entries retain their independently reviewed ordinary
senses when a root sense is edited.

The owner-approved 2026-11-27 wording package covers all 36 current production
root families. Its first 13 rows reproduce the supplied teaching table; the
remaining rows simplify existing reviewed meanings and cite existing member
words as examples. The later owner-approved root-language policy classifies
`chem` as Greek. `pose` displays `Latin-derived`, with its earlier
Latin-via-French provenance retained in history.

### Root micro-skills from historical language

Only `D4_MOR_ROOTS_COMMON_LATIN_ROOTS` and
`D4_MOR_ROOTS_COMMON_GREEK_ROOTS` remain active in the Roots cluster.
Root-family spelling and science/maths root keys are retired from new work;
old mappings, support rows and learner history remain immutable evidence.

The latest approved root-family historical language owns automatic assignment.
Latin and Latin-derived map to Common Latin roots; Greek maps to Common Greek
roots. Unknown languages remain unassigned. The owner explicitly classified
chem as Greek on 2026-11-27. All 36 production root families therefore classify
as 22 Latin and 14 Greek. Changing language creates an immutable family revision
and recalculates the root and reviewed member-word grouping immediately.

`teaching_dictionary_root_language_assignments` distinguishes root teaching
support from whole-word family members. Only member words enter the lesson
review queue. Reference examples confer no membership. Automatic assignment
does not publish a lesson, approve evidence, or make a root sense a spelling
target. Mixed entries such as Port keep root support separate from their noun
meaning. The existing ordinary-target guards remain authoritative.

### Prepared dia- review support (not released)

The inactive dia- uploader preparation uses the shared workbook, importer and
supporting-entry workflow. Its proposed additive
`teaching_dictionary_prefix_lesson_choices` table stores only a selected
meaning group and historical explanation, scoped by environment, canonical
word, micro-skill and sense. These choices do not approve canonical word
parts, create families, change assignments or activate a lesson. Supporting
bound elements remain support records. Existing approved whole-word analyses
are preserved until an explicit Dictionary review replaces them. Both starting
and processing dia publication are held pending owner word-part review and a
separate release. See [the implementation and verification record](dia-prefix-uploader-2026-12-14.md).

The prepared dia Forge uses its published sense definition and exact canonical
parts, with the separately reviewed historical/meaning connection frozen from
the lesson route. Connection prose cannot replace a canonical definition or part
gloss. New unpublished origin choices do not change an issued lesson. Missing
or mismatching parts/connection block the activity; this preparation grants no
publication, assignment or activation approval.
