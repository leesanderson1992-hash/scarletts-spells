# Initial/Initiate import and Ple review — 28 November 2026

The owner approved the Initial/Initiate review and requested the same Google
Sheet review for five Ple words. This is dictionary content work; no application
deployment or Latin lesson-pool activation was performed.

## Imported Initial/Initiate facts

The approved native sheet snapshot is committed in
`data/teaching-dictionary/initi-family-owner-review-2026-11-28.json`.
Nine spellings and thirteen meanings were imported in Staging and Production.
Eight Production spellings are new; Initial retains its existing word,
adjective-meaning and pronunciation IDs. Its first-letter noun is a separate
meaning. All thirteen meanings have canonical root analyses and memberships in
the existing reviewed Latin `initi_bound_root_base_family` (Begin); all nine
words automatically classify under Common Latin roots.

The root support entry is unchanged and remains blocked as an ordinary spelling
target. Existing related family members and approved affix choices were
preserved. Typed final-e deletion applies to the approved sums where needed;
initialisation uses initi + al + ise + ation with ise → is.

`scripts/import-reviewed-initi-family-20261128.mts` records the reviewed senses,
per-sense morphology, family membership and canonical metadata. Staging rollback
and application, Production rollback and application passed. Production retry
reused all nine words. No new root family or root support entry was created.

## Shared Overview limitation for Initial

`scripts/publish-reviewed-initi-overviews-20261128.mts` published shared Overviews
for the eight new Production words after Staging checks. Initial already has
historical lexical memberships, an unreviewed -tial support candidate and two
published Schwa content versions. Its old shared morphology projection lacks
part meanings and part of speech, although its new canonical per-sense root
analyses are complete and approved.

The generic/unrouted publisher correctly rejected replacing that governed
projection (`TEACHING_UNROUTED_DEPENDENCIES_EXIST`). The transaction rolled back.
The final script preserves Initial's historical shared definition, sentence,
morphology and published route records, while verifying the imported canonical
sense facts. It does not set a bypass flag or retire a dependency.

Live browser verification shows both Initial meanings Approved / Family linked
and initi + al with Parts approved. The page-level Word details need review
warning remains, together with a pre-existing newer saved draft. Resolving that
legacy shared projection requires coordinated dependency review; it is not
reported as a fully approved shared Overview. The owner is informed of this
limitation. The import does not publish the new words into the active lesson pool.

## Ple owner review

Native review: https://docs.google.com/spreadsheets/d/1KA-CI94uxYur7CQumsZUi8EaOvumXWZCXQxXdTgu6WA/edit

Five spellings and six meanings are proposed, with no Ple dictionary writes.
Complement exists with a verb tag and sentence but a noun-style definition.
The proposal preserves its IDs, corrects the verb definition and adds the
owner-supplied noun separately. The existing complement free-base family is
preserved; the proposal links the root analyses to the existing Latin Ple (Fill)
family, without creating a duplicate.

Recommended supplementation analysis is supplement + ation, expanded as
sup + ple + ment + ation, without a final-e deletion or an intermediate
supplementate teaching form. The supplied analysis remains for comparison.
Historical com- is probably intensive in complement; the recommended meaning
is completely, with the supplied together/with gloss retained in the adjacent
source column. Sup- is the assimilated form of sub- before p; both p letters
are accounted for by sup + ple.

British IPA, stress, written syllable divisions, simple dictation, editorial
age/frequency/complexity, provenance and the canonical import fields are filled.
Complementary/supplementary use the full five-syllable UK pronunciation and note
the common compressed variant. Supplement uses the noun pronunciation.

Curriculum guidance is checked against the official England spelling appendix:
complement/compliment is a non-statutory example under the statutory requirement
to distinguish confused words, not a separate statutory word-list entry.
Word-specific ages and subject placements are explicitly editorial suggestions.
Sources are linked in the sheet.

Five tabs were visually checked locally and in native Google Sheets. Native
readback passes both application CSV parsers: five words, six meanings, all
proposed analyses linked to Ple. The pronunciation rows were enlarged so the
complete notes fit. Initial/Initiate's native Overview records imported status;
its CSV tabs remain the immutable approval snapshot.

TypeScript and targeted script ESLint passed. Import and publication receipts:
`outputs/initi-family-import-20261128/`. Ple review working files and native
readback: `outputs/ple-family-review-20261128/`.
