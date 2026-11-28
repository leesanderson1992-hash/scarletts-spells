# Ple import and Popul review — 28 November 2026

The owner approved the Ple Google Sheet and requested the same review for nine
Popul words. This is dictionary content publication, without application
deployment or lesson-pool activation.

## Approved Ple import

The immutable approval source and original Production snapshot are recorded in
`data/teaching-dictionary/ple-family-owner-review-2026-11-28.json`.
Five spellings and six meanings were imported in Staging and Production.
Four Production spellings are new. Complement retains its word, existing verb
meaning and pronunciation IDs; its verb definition is corrected and the
supplied noun meaning is separate. Both meanings and all other reviewed words
have canonical morphology and membership in the existing Latin Ple (Fill)
family. The language assignment classifies all five words under Common Latin
roots. No duplicate root family or support entry was created.

The approved supplementation sum is sup + ple + ment + ation, without an
intermediate supplementate or e-drop. Complement's two senses have separate
-ment glosses reflecting the verb's historical noun origin and the noun's
result/means role. Existing approved affix choices are retained.

`scripts/import-reviewed-ple-family-20261128.mts` imports canonical senses,
per-sense morphology, family links and metadata. The existing Complement
free-base family and historical lexical memberships remain available.
`scripts/publish-reviewed-ple-overviews-20261128.mts` publishes shared Overviews
for the four new words. Complement's governed historical shared projection is
preserved; its new canonical senses and root analyses are the live per-sense
facts. No publication guard is bypassed and no dependent lesson is rewritten.

Staging and Production rollback/application checks passed. Production retry
created zero words and reused all five spellings. Root-only target exclusion,
existing related memberships, affix options and the Latin activation head are
unchanged. TypeScript and targeted ESLint passed. The live Complement page
shows Dictionary approved and both senses Approved / Family linked. The native
Ple Overview records Imported for all six meaning rows; CSV tabs retain the
approved source snapshot and need a fresh export for later changes.

Receipts: `outputs/ple-family-import-20261128/`.
Completion sheet: https://docs.google.com/spreadsheets/d/1KA-CI94uxYur7CQumsZUi8EaOvumXWZCXQxXdTgu6WA/edit

## Popul review only

Review: https://docs.google.com/spreadsheets/d/19yqR472Ga-05U15Qlrnnp5sCIPdcsdgdHYlX0ig_OgQ/edit

Nine spellings and nine selected meanings are prepared. Popular and population
already exist; their word IDs are retained in the proposal. Popular also retains
its reviewed meaning, pronunciation ID, primary sentence and existing free-base
family. Population has no reviewed sense set yet; the proposed sense selects
the supplied group-of-people meaning.

Eight words are proposed for the existing Latin Popul (People) root family.
Population uses populate + ion with final e dropped, represented as ate → at.
Popularity changes stress and vowel sound without a spelling change. The
populous definition distinguishes a large population from population density.

Populace is explicitly recommended as a free base, with a proposed noun-family
key to be created after approval; it is not proposed for Common Latin roots.
Its supplied popul + ace analysis remains alongside the recommendation.
Etymology through French and Italian does not support teaching -ace as a
productive English collective suffix. The historical Latin connection and the
populace/populous noun/adjective homophone distinction remain in the review.

British IPA, stress, spoken divisions preserving written letters, simple
dictation, editorial age/frequency/complexity and canonical import fields are
filled. The Curriculum tab retains the supplied notes beside checked England
guidance: popular is statutory Years 3–4; -ous is covered in Years 3–4; -ate
verb formation is Year 5 grammar. Other word-specific ages are editorial, not
statutory assignments. Pronunciation, etymology and official curriculum sources
are linked in the sheet.

Both application CSV parsers passed on local files and native Sheets readback:
nine words, nine meanings, eight proposed root members and one proposed free
base. All five populated tabs were visually checked locally and in native
Google Sheets. No Popul dictionary facts, family links or assignments have been
changed. Working files: `outputs/popul-family-review-20261128/`.
