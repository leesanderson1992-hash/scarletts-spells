# Soci import and Numer review — 28 November 2026

The owner explicitly retained Companion as the Soci root meaning, approved the
Soci review, and requested a Numer review. This pass changes dictionary facts
and family membership only; no application deployment or lesson-pool release.

## Approved Soci import

The approved native source and original Production snapshot are preserved in
`data/teaching-dictionary/soci-family-owner-review-2026-11-28.json`.
Source/completion sheet:
https://docs.google.com/spreadsheets/d/1onpnqhK3bI5Z0GiHeMeut7a6FF8wajznohwwlrSi-7M/edit

Ten spellings and sixteen meanings were imported and verified in Staging and
Production. Production reuses Social and Society and creates eight spellings.
Their word, sense and pronunciation IDs, definitions and sentences are retained;
Social receives the explicitly approved IPA stress-marker correction.

Every approved meaning has canonical morphology and membership in the existing
`soci_bound_root_base_family`, with automatic Common Latin roots assignment.
Its reviewed Latin origin, Companion meaning, root entry and root-only exclusion
are unchanged. Greek anti- and -logy do not reclassify the Latin root.

Associate retains separate verb/noun pronunciations and dictation sentences.
Social, Socially, Antisocial and Association keep distinct modern meanings.
Socialisation uses soci + al + ise/ + ation, Association uses as + soci + ate/ +
ion, and Sociology includes a correctly typed connector o. No invented
socialisate base or clinical antisocial meaning is added.

`scripts/import-reviewed-soci-family-20261128.mts` imports the approved senses,
parts, metadata and memberships. It checks the original facts before Production
overwrite, retains existing affix choices and related family members, and leaves
the Latin activation head unchanged. It also verifies the two Associate
pronunciations and Sociology connector.

`scripts/publish-reviewed-soci-overviews-20261128.mts` publishes eight shared
Overviews. Social and Society retain their governed shared Overviews and route
records; approved per-sense root facts are verified separately. No publication
guard or dependent lesson release is bypassed. Dictionary import does not
remove the current lesson's limitations for transformations and connectors.

Rollback and applied checks passed in Staging and Production for both phases.
Production retry created zero words and reused the root family. Full application
TypeScript, explicit TypeScript coverage of both `.mts` scripts and targeted
ESLint passed. The native completion Overview records all sixteen meanings as
Imported, and the Root family tab confirms Companion. Both changed tabs were
checked visually. CSV tabs retain the immutable approval snapshot.

Receipts: `outputs/soci-family-import-20261128/`.

## Numer review only

Review sheet:
https://docs.google.com/spreadsheets/d/1b45U3B1dsv-0xERNFg4hGmoJ62cu0kNlJzNwuyB3XQM/edit

Seven requested spellings contain eight proposed meanings. Numerous already
exists; its word, sense and pronunciation IDs, Many in number definition and
dictation sentence are preserved. Six spellings would be new. The existing
`numer_root_root_base_family`, root word and sense, Latin origin and reviewed
meaning Number, count are reused; no new Numer root entry is needed.

Definitions explain number/count in context. Numeral is a noun for a written
representation of a number, rather than the number itself. Numeracy is the
skill of using numbers. Innumerable means too many to count, often used for
emphasis rather than literal mathematical infinity. Enumerate names or counts
things one by one. Enumeration separates the action from the resulting list.
Supernumerary selects the adjective extra, beyond the usual required number;
the unrelated-to-this-request noun use is not silently added.

Innumerable retains the two n letters from in + numer; no doubling operation
is invented. Enumeration records typed final-e deletion in e + numer + ate/ +
ion. The full six-syllable British teaching form of Supernumerary is supplied,
with a note about compression in faster speech. Numeracy's -acy analysis is an
expanded root-level teaching sum, not a claim of unrestricted productive use.

British IPA is referenced to Cambridge. Original ADLE definitions and simple
dictation sentences accompany the word sums and part meanings. The root source
is the primary Latin dictionary entry at https://logeion.org/numerus. Official
England Maths guidance supports numerals from Year 1 and Roman numerals in
Years 3–5; the suggested spelling age is distinguished from first exposure.
Other word-specific ages, frequencies and complexity are editorial guidance.

The six tabs contain the review, existing root facts, curriculum checks,
pronunciation/syllable/stress/dictation details and canonical dictionary and
multi-sense import fields. Native readback passes the actual parsers: seven
spelling rows and eight meaning rows, including the preserved Numerous IDs and
Enumeration's two senses and typed transformations. All six populated tabs were
checked visually in native Google Sheets at normal zoom; the review is left
open. Enumeration is flagged as needing lesson support for its spelling change
before pool publication. No Numer words, senses, families or assignments were
changed.

Working files: `outputs/numer-family-review-20261128/`.
