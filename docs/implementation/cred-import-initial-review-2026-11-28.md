# Cred import and Initial/Initiate review — 28 November 2026

The owner approved the updated Cred review, requested family creation and
assignment, and then requested the same review for Initial/Initiate.

## Cred publication

The native approved source is preserved in
`data/teaching-dictionary/cred-family-owner-review-2026-11-28.json`.
Eleven approved spellings were imported, plus the required singular credential
support entry: twelve spellings and fourteen reviewed meanings. Credible and
incredible keep their existing Production word, meaning and pronunciation IDs.
Ten new spellings were created. Credit has three separate senses: payment-later
noun, recognition/praise verb, and the trust/belief noun required by the approved
discredit base analysis. The last sense and singular credential come from the
owner-approved word-part meanings and the instruction to create the families.

The existing Latin cred root family is unchanged. Incredible, credible,
credibility, credulous and incredulous link to it and automatically classify
under Common Latin roots. Five free-base families were created:

- credit payment noun: `credit_noun_cred_family_base_family`;
- credit recognition verb: `credit_verb_credit_recognition_base_family`, also
  containing accredit and accredited;
- credit trust noun: `credit_noun_credit_trust_base_family`, also containing
  discredit;
- creed noun: `creed_noun_cred_family_base_family`;
- credential noun: `credential_noun_credential_proof_base_family`, also containing
  credentials as a regular inflection.

The source's proposed credit family key was replaced with the key returned by
the canonical sense-based family creation function. No family identity was
invented or duplicated. All fourteen ordinary meanings have reviewed family
memberships. The cred root support entry remains excluded from ordinary
spelling targets. No other family member or approved affix choice was removed.

`scripts/import-reviewed-cred-family-20261128.mts` imports meanings and metadata,
then creates/assigns the free-base families in a serializable transaction.
`scripts/publish-reviewed-cred-overviews-20261128.mts` publishes the same approved
facts to the shared Overview projections, retaining the full sense sets and
all family links. Staging rollback/application and Production rollback/application
passed for both stages. A Production rollback retry checks reuse of existing
words and families. TypeScript and targeted script lint passed. Receipts are in
`outputs/cred-family-import-20261128/`.

This is dictionary content publication. It does not alter lesson-pool activation
or deploy application code. The Google Overview records completion; CSV tabs
retain the approved source snapshot and should not be reused as a fresh export.

## Initial/Initiate review

Nine spellings and thirteen meanings are proposed for owner review. Initial is
already in the dictionary; its adjective meaning and IDs are retained, with a
separate first-letter noun added in the proposal. Initiate, initiation and
initiative each have their supplied distinct meanings separated into sense rows.

The recommended teaching root is the existing reviewed Latin initi (Begin)
family `initi_bound_root_base_family`. The supplied in + it + i historical sums
remain beside the recommendations. They are not assigned to the English
pronoun it family. Initialisation is proposed as initialise + ation, with final
e dropped, rather than stacking an extra -ate verb suffix. Root-level sums
record that same spelling change with typed part transformations. All sums fit
the existing six-part importer limit. British -ise/-isation spellings are kept.

The Curriculum tab preserves the supplied guidance and checks it against the
England curriculum. Initial is an explicit -tial exception; -ate/-ise verb
formation appears in Year 5 grammar. Word-specific age placements are editorial.
Recommended British IPA, stress, syllable divisions, dictation, provenance and
all canonical import fields are populated. Both local CSV formats pass their
parsers. No Initial/Initiate dictionary words, families, assignments or lesson
activation have been changed. Working files:
`outputs/initi-family-review-20261128/`.

## Final verification and delivery

Production rollback retry created zero words and zero families. The live credit
page shows Dictionary approved and all three meanings Approved / Family linked;
the recognition verb displays its intended credit free-base family.

The updated Cred Google Overview shows Imported. The Initial/Initiate native
Google Sheet has five visually checked tabs. Native readback passes the real
dictionary and multi-sense CSV parsers: nine spellings, thirteen meanings, all
proposed analyses linked to the existing initi family. Its review remains
unpublished in the dictionary.

- Cred completion: https://docs.google.com/spreadsheets/d/1vpLgMFk-7LgJkPdWMnfKjMz0tkKtPJbVtjOIGilkoG8/edit
- Initial/Initiate review: https://docs.google.com/spreadsheets/d/1Lj80FuYj5eWi8OiVaOx7MmKC2Xm3TEObgStcsZ8Pewk/edit
