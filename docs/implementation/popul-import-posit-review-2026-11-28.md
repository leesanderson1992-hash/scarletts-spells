# Popul import and Posit review — 28 November 2026

The owner explicitly approved eight Popul root-word assignments and a separate
Populace base-word family, then requested the same review for eleven Posit
words. Dictionary facts and families were updated; no application deployment
or lesson-pool activation was performed.

## Popul import

The approved native source and original Production snapshot are preserved in
`data/teaching-dictionary/popul-family-owner-review-2026-11-28.json`.
Nine spellings and nine meanings were imported in Staging and Production.
Popular and population retain their existing word IDs; popular also retains
its primary meaning, pronunciation ID and sentence. Seven spellings are new.

Popular, popularity, unpopular, populate, population, populous, depopulate and
repopulate have reviewed canonical sense morphology and membership in the
existing Latin `popul_bound_root_base_family` (People), with automatic Common
Latin roots assignment. Population's ate → at final-e deletion is explicit.

Populace has a separate reviewed noun free-base family,
`populace_noun_popul_family_base_family`, created through the canonical
sense-based family function. It has no Latin-root language assignment. The
ordinary word remains selectable; the existing Popul root-support entry remains
excluded from ordinary spelling targets. No duplicate root family was created.

`scripts/import-reviewed-popul-family-20261128.mts` imports approved sense facts,
metadata and family links, creating the Populace family after its reviewed sense
exists. `scripts/publish-reviewed-popul-overviews-20261128.mts` publishes shared
Overviews for all words except popular, whose governed historical projection
is preserved. The approved per-sense root facts are verified separately.
Existing related members, affix choices and the Latin activation head are
preserved; no guard bypass or dependent lesson rewrite is performed.

Staging and Production rollback/application checks passed for both phases.
Production rollback retry created zero words and zero families. TypeScript and
targeted ESLint passed. Live browser verification shows Populace Dictionary
approved, Family linked, and its own free-base family. The updated native
Overview records all nine rows Imported. CSV tabs retain the approval snapshot;
use a fresh export for future edits.

Completion: https://docs.google.com/spreadsheets/d/19yqR472Ga-05U15Qlrnnp5sCIPdcsdgdHYlX0ig_OgQ/edit
Receipts: `outputs/popul-family-import-20261128/`.

## Posit review only

Review: https://docs.google.com/spreadsheets/d/1eBMoLv8vsv1pKLNZdLcQBI2uE9B8ObJPjJkeOogq2uA/edit

Eleven requested spellings and seventeen meanings are proposed. Position and
opposite already exist. Opposite retains its reviewed preposition meaning,
sentence and pronunciation IDs; the supplied facing-side and different
adjectives are separate senses. Deposit has a verb and bank-money noun;
deposition separates sediment and witness-statement meanings; composition
separates makeup, written-piece and musical-piece meanings.

There is no reviewed bound-root Posit family. The existing `posit_verb_base_family`
is an ordinary verb meaning suggest an idea, and must not be reclassified.
The Root family tab therefore proposes a new `posit_bound_root_base_family`,
Latin Put, place, using a separate proposed root sense `posit-bound-root` within
the existing posit word ID `4b3d2e7b-60db-53da-9b4d-790a178c98f7`. Root
pronunciation/dictation are intentionally not applicable. Preserve the ordinary
verb and its family, and exclude the proposed root sense from ordinary targets.
The already reviewed Pose root family is neither renamed nor merged.

The proposed target-word CSVs reference this not-yet-created family. Create
and review the separate root sense/family after owner approval and before target
assignment; the target CSV parser accepting a proposed key does not establish
that the database family already exists. The Root family tab provides the
necessary identity, meaning, origin, sense, selection and provenance facts.

Composite and opposite do not receive an invented meaning-bearing -e suffix.
Their root posit has the reviewed surface spelling posite, recorded with an
explained `other_reviewed_change`. Reposition is a verb built on position; its
historical -ion analysis is not described as a verb-forming suffix. Im- in
imposition means on/upon rather than not. The preposition definition avoids
claiming that prepositions always stand immediately before a noun/pronoun.

British IPA, stress, written divisions, dictation, editorial age/frequency/
complexity, provenance and canonical import fields are filled. Official
curriculum sources support position/opposite as statutory Years 3–4 words
and preposition as Year 3 grammatical terminology. Other word-specific ages
and cross-curricular placements remain editorial guidance.

All six populated tabs were visually checked locally and in native Google
Sheets. Native readback passes the actual dictionary and multi-sense CSV
parsers: eleven spellings and seventeen meanings. No Posit dictionary entries,
senses, families, assignments or lesson publications have been changed.
Working files: `outputs/posit-family-review-20261128/`.
