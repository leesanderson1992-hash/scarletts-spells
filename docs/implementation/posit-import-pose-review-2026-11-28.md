# Posit import and Pose review — 28 November 2026

The owner approved the eleven-word Posit review and requested the next review
for Pose, with more literal definitions. This pass changes dictionary content
and family membership only. It does not deploy application code or publish a
new Latin lesson pool.

## Approved Posit import

The approved Google Sheet values and original Production snapshot are retained
in `data/teaching-dictionary/posit-family-owner-review-2026-11-28.json`.
Source/completion sheet:
https://docs.google.com/spreadsheets/d/1eBMoLv8vsv1pKLNZdLcQBI2uE9B8ObJPjJkeOogq2uA/edit

Eleven spellings and seventeen meanings were imported and verified in Staging
and Production. Production reuses position and opposite and creates nine
spellings. Existing opposite meaning, pronunciation and word identities are
retained; its supplied adjective meanings are separate senses. All seventeen
meanings have reviewed morphology and root-family membership, with automatic
Common Latin roots assignment.

The existing ordinary verb posit and its approved free-base family are retained.
The previously absent reviewed sense set now contains that ordinary meaning
and the approved separate `posit-bound-root` sense, meaning Put, place. The
ordinary pronunciation and dictation are carried forward without editorial
changes. The root sense has no standalone pronunciation or dictation. The
existing root-sense candidate guard rejects it as an ordinary spelling target;
the ordinary verb is not excluded by that guard.

The canonical `create_reviewed_root_family_from_entry` helper created
`posit_root_posit_bound_root_base_family`, derived from the approved sense ID.
The review's provisional key `posit_bound_root_base_family` is remapped to this
returned canonical key. No custom key-creation path, rename of the ordinary
family, or merge with the existing Pose root was used. The completion sheet
records the actual key; its CSV tabs retain the immutable approval snapshot.

Composite and opposite retain the approved, explained posit → posite spelling
variation; no artificial meaning-bearing final-e suffix is created. The
seventeen meanings retain their separate definitions and dictation sentences.

`scripts/import-reviewed-posit-family-20261128.mts` imports root/word senses,
metadata and memberships through the canonical functions. It checks the
original reviewed facts before a Production overwrite, preserves the ordinary
Posit family and related Pose family, preserves existing affix choices and
related members, and leaves the active Latin lesson head unchanged.

`scripts/publish-reviewed-posit-overviews-20261128.mts` publishes ten shared
Overviews. Opposite's governed shared Overview and route records are retained;
its new canonical sense facts and root links are verified separately. No
publication guard is bypassed and no dependent lesson release is rewritten.

Both phases passed rollback and applied verification in both environments.
Production retry creates zero words and reuses the existing canonical family.
Full application TypeScript, explicit TypeScript coverage of both `.mts` import
scripts, and targeted ESLint passed. The native completion sheet's changed
Overview and Root family tabs were checked visually.

Receipts: `outputs/posit-family-import-20261128/`.

## Pose review only

Review sheet:
https://docs.google.com/spreadsheets/d/1LJAcsOFpwSWFTe1EO0wRf0cQDCdbEu9fVRTOIqH9Zck/edit

Eleven spellings contain fifteen proposed ordinary meanings plus the existing
reviewed root meaning. The existing family `pose_bound_root_base_family`, its
root sense `root`, meaning Put, place, and Latin-derived origin are preserved.
Ten derived spellings (thirteen ordinary meanings) are proposed for that family.
The two ordinary pose verb meanings have separate free-base analyses, not a
reclassified historical root entry. These additions require owner approval.

Definitions lead with a literal meaning where that remains accurate: compose
puts words or notes together, impose puts a rule or burden on someone, propose
puts an idea forward, and juxtapose puts things side by side. The sheet keeps
the literal link beside the modern definition instead of claiming that every
historical word sum translates mechanically into its current meaning.

Compose, expose and transpose each have two separate ordinary meanings. Oppose
retains its existing word ID, sense ID, pronunciation ID and sentence; the
proposed literal definition is an explicit review update. Composer and proposal
record typed final-e deletion before -er and -al. Juxta is treated as a historical
combining element in the importer's prefix category.

Origin is documented via the primary Anglo-Norman Dictionary entry for poser:
https://www.anglo-norman.net/entry/poser. The history passes through French and
Late Latin pausare with influence from ponere; pose is not presented as a direct
Latin spelling variant of posit. British IPA is referenced to Cambridge;
child-facing definitions and dictation sentences are original ADLE drafts.
Curriculum notes distinguish England's spelling patterns and statutory related
word opposite from editorial word-specific age ranges.

The six tabs provide the review, existing root facts, curriculum guidance,
British pronunciation/syllables/dictation, and complete dictionary/multi-sense
import fields. Native readback passes the actual canonical parsers: eleven
spelling rows and sixteen meaning rows, including the retained root. Intentional
root IPA/dictation blanks remain blank. All six populated tabs were checked in
native Google Sheets at normal zoom; the review is left open. No Pose word,
meaning, family membership or lesson publication was changed.

Working files: `outputs/pose-family-review-20261128/`.
