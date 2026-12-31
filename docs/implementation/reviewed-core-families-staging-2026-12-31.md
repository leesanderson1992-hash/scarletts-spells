# Reviewed core families: Apply, Operate and Cream

## Authority and environment

The owner approved a staging trial of one shared core family for related uses of
Apply, Operate and Cream, preserving workbook keys, lessons and levelling and
bringing back results before release. This supersedes the earlier proposal to
split these examples by contextual use. Policy identifier:
`REVIEWED_CORE_FAMILIES_V1_STAGING`. The owner subsequently approved the
Production release under `REVIEWED_CORE_FAMILIES_V1`; see the
[Production release record](core-family-production-release-2026-12-31.md).
This document retains the earlier staging model and proof history.

A complete meaningful base may have deeper canonical morphology. Related uses,
changes of word class and lesson examples do not each require a family. Genuine
unrelated homonyms and roots retain their separate reviewed identities. The
canonical word-map contract remains the authority for relationships, spelling
eligibility, lesson admission and the separate proficiency system.

## Model and implementation

An immutable, versioned core review records a family summary and the explicitly
accepted base-meaning references. Each reference pins its current Dictionary
meaning, pronunciation and canonical morphology. This is a decision that the
meanings belong to a shared core, not a claim that their definitions or examples
are interchangeable. A primary base meaning remains available for compatibility.

The shared resolver reuses the core family for an accepted meaning. An unknown
or changed meaning needs review rather than silently generating another family.
Existing independently reviewed homonyms and bound roots remain separate.
Backend-only functions, fixed search paths, RLS, expected-review checks and the
existing admin allowlist retain the authoring boundary. No meaning similarity
heuristic, spelling-only match or global unhide is introduced.

Reviewed successions put older keys under History. Current spelling readers
project accepted older approvals to the canonical core key while preserving
their original event IDs, meaning/component facts and withdrawal source. The
shared relationship reader retains the source key for audit and exact removal.
The × writer rechecks the core review before accepting withdrawal from such a
source. Other historical or grammatical sources keep their earlier restrictions.

Family management, Dictionary family selection/search and workbook choices show
the reviewed core summary. The summary does not replace saved word definitions,
word-part glosses or issued lesson content. A related base meaning already
reviewed into the core is shown as confirmed; it is not asked to establish a
second contextual family.

Migrations:

- `20261231150004_reviewed_core_family_meanings.sql`
- `20261231154244_preserve_independent_core_family_meanings.sql`
- `20261231161620_bound_requested_inflection_authorities.sql`
- `20261231170236_bound_core_family_alias_projection.sql`

The second migration preserves an already approved independent homonym while
retaining the review requirement for an unknown or changed core meaning.
The third migration bounds inflection authority fingerprint work to authorities
containing the requested words. A native Dictionary refresh exposed statement
timeouts in the existing unscoped hash work. Null scopes retain the full read;
all activation, manifest, fingerprint and member validation remains in place.
A transactional parity regression covers all 447 released members and 27 word
and skill scopes in both RPC versions.
The fourth migration first rejects ordinary non-alias keys, validates each
scoped core History key once in the shared reader, and reuses that trusted result
in the spelling projection. It preserves every field for all 1,550 words with
saved family events and all six named workbook keys. This addresses the second
Dictionary refresh timeout observed on R2. The installed authoring/import
regression is rerun after this repair.
Production must receive the reviewed schema before any separately approved
application deployment that reads the new summary view.

## Named staging mapping

| Core family | Canonical key | Historical keys retained |
| --- | --- | --- |
| Apply | `apply_verb_base_family` | `apply_verb_y_ed_base_apply_verb_1_base_family` |
| Operate | `operate_verb_base_family` | `operate_verb_ion_machine_base_family`; `operate_verb_legacy_sense_ca506c2f_f9ba_5e9c_beab_5356e8a05331_base_family` |
| Cream | `cream_noun_base_family` | No additional family merged; older revisions remain readable. |

Apply retains apply, applied and applicable. Operate retains operate, both
reviewed operation meanings and co-operate. Cream retains cream and its reviewed
ice cream component, alongside ice cream's separate Ice link. No new standalone
skin cream entry or plausible extra family member is inserted.

Staging initially had the newer Apply family, two Apply meanings, cream without
a reviewed sense family, and an existing ice cream → Ice link. Operate,
operation, co-operate and applicable were absent. Labelled mirrors of their
existing Production words, meanings and parts supply the named trial. Existing
staged meanings are retained; the third Production Apply review meaning is
tested as an additional related-meaning review inside a rolled-back trial.
Original raw-member provenance is retained in the source inventory; it is not
forged against different staged global morphology IDs. No word–skill binding,
learner assignment or proficiency registry group is created by the mirrors.

## Verification and current checkpoint

The disposable full rehearsal preserves all original staged facts and approval
IDs, 422 compiled snapshots, 54 release heads/currentness values, learner-evidence
hashes and existing word–skill/group mappings. It saves accepted base meanings
through the individual editor and workbook creator, resolves all six named
keys, and round-trips the complete eight-word/twelve-meaning support workbook
twice without redundant approvals. Exact removal/retry keeps Operation's other
meaning. Changed facts and unreviewed meanings fail closed; the separate Ice
component remains present.

Numerical checks compare all 180,936 existing staged word–skill mappings and
fixed evidence/date results across 84 skills. Every skill comparison has
nonempty synthetic evidence: 1,134 events in total. They remain unchanged,
including after the four labelled missing-word mirrors are added. These
comparisons do not write authentic learner evidence. The read-only runner is
`scripts/core-family-levelling-regression.cjs`; it requires the frozen pre-change
inventory and report path.

Evidence directory:
`outputs/adle-family-alignment/core-meaning-staging-20261231/`.
The installed-stage integration runner is
`scripts/core-family-meaning-regression.cjs`; supply the prepared staging manifest
and output directory. Its authoring, workbook and removal trials roll back.

## Completed staging proof

Final Preview R3 is application SHA
`1149e8b5389f3cb315506786686290b9b1fe6759`, deployment
`dpl_9pVCLhBKcE5oVZ67tqL6rwirx6nY`. All three family pages, six base-meaning
Dictionary panels, native related-meaning Save/retry/reload and the complete
eight-word/twelve-meaning workbook save/reload pass. Six relevant lesson
previews and native workbook exports pass; an older completed lesson reopens
and reloads. No lesson publication or new learner evidence is created.

The final live audit preserves all existing facts and approval IDs, 422 compiled
snapshots, 54 release heads/currentness values, drafts, learner-evidence hashes
and word–skill/group mappings. Native saving adds only the previously missing
Apply request-meaning base link, reusing the existing core. Repeating Save and
the workbook creates no additional family or approval event.

All 75 effective lesson readiness results across 17 released route types match
the baseline. Only exact duplicate display-preview entries in the baseline are
normalised; content hashes and every other field match. The final R3 runtime
error-log readback returns no errors; critical health, security and performance
checks are complete with no findings. Earlier R1/R2 read timeouts and the two
bounded repairs remain documented in the evidence.

The [final trial receipt](../../outputs/adle-family-alignment/core-meaning-staging-20261231/trial-summary.md)
includes direct staging links for each family, Dictionary entry, workbook and
lesson preview, plus preservation and regression receipts. This is a staging
trial subsequently reviewed and approved by the owner. It is not a fresh child
Finish playthrough of every lesson. At this staging checkpoint Production was
`d80f489f90b8075af649fd350b411596be0e8b20`; the subsequent activation and live
checks are recorded in the Production release record above.
