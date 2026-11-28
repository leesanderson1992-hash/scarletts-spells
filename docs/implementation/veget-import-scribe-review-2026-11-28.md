# Veget import and Scribe review — 28 November 2026

The owner authorised importing the reviewed Veget Google Sheet and linking its
words to veget, then requested the same review sheet for scribe. No Scribe
dictionary or family write was authorised or performed in this step.

## Veget

Imported the seven reviewed spellings: vegetable, vegetables, vegetarian,
vegetation, vegetative, vegetate and revegetate. Vegetable retains canonical ID
`4be8170a-0103-5999-9344-4dacb3772ad6`; the other six were created. All seven
reviewed meanings have current sense memberships in
`veget_bound_root_base_family` and automatic Common Latin roots language
classification. The existing root support entry
`05aee517-ecdc-4ccd-a52a-2b2fa4603eac` and its meaning were preserved.

The operator script `scripts/import-reviewed-veget-family-20261128.mts` uses
the existing atomic reviewed-meaning/morphology/family import, then appends
reviewed metadata snapshots while superseding the former active metadata.
It saves the approved British IPA, spoken count, stress, dictation sentence,
divisions, spelling notes and age/frequency/complexity bands. The immutable
approved source is `data/teaching-dictionary/veget-family-owner-review-2026-11-28.json`.
It records the Google readback and hash of the approved meaning CSV. The
script defaults to rollback; apply requires an explicit flag. No migration
or application deployment was needed.

Staging rollback, staging application and Production rollback passed before
Production application. Readback asserted all seven meanings, metadata and
family links, preserved the root entry, and left the Latin route activation
head unchanged. The staging word page loaded and reloaded. Production browser
readback verified vegetative's approved meaning, root-family link, four-syllable
British pronunciation, sentence and approved `veg·e·ta·tive` divisions after
reload. No learner assignments or evidence were changed and no new Latin
lesson pool was published. Receipts: `outputs/veget-family-import-20261128/`.
An additional Production rollback retry recognised all seven existing words,
preserved their IDs and confirmed the same facts and links without duplicates.
TypeScript and targeted operator-script lint passed.

The source Google Sheet's Overview status now records import completion:
https://docs.google.com/spreadsheets/d/1Z6cdPmijvqD6YlXhYMDnuELmeP6RNb4D68JlaM4X3k0/edit

## Scribe review only

Created a native Google Sheet with the same Overview, Pronunciation,
Dictionary CSV and Meanings CSV tabs:
https://docs.google.com/spreadsheets/d/1QnqkXsA8gTm6Rt_eKw1lK6v2dvXv4WgeqYJ14LQBl5g/edit

Seven spellings: inscribe, describe, prescribe, subscribe, transcribe, scribe
and ascribe. Describe already exists and its ID is retained in the proposed
import. The six others are proposed new words. Eight meaning rows preserve
the ordinary noun scribe separately from a proposed Latin root support
meaning **To write**. Root setup and proposed family
`scribe_root_root_base_family` remain review dependencies, not live identities.
The six prefixed meanings propose that root family. The ordinary noun has a
whole-base analysis and no forced root-lesson assignment.

The supplied literal meanings and age guidance are retained alongside original
child-facing definitions, recommended British IPA, stress, spoken divisions,
sentences, target indices, provenance and complete typed import fields. The
formal signing sense of subscribe is retained rather than substituted with
the subscription-service meaning. Ascribe records ad → a; transcribe records
trans → tran while preserving scribe, accounting for its single written s.
Both are explicit historical changes, not general deletion rules. Prefix
glosses that differ from existing reviewed choices remain flagged for review.
Age ranges are editorial guidance, not statutory allocations.

Both proposed formats pass their parsers. Eight meaning rows and seven
pronunciation rows were read back from native Sheets. The local workbooks
were rendered and all four native tabs were visually checked. No Scribe
word, sense, family, micro-skill assignment or lesson release was written.
Working files: `outputs/scribe-family-import-20261128/`.
