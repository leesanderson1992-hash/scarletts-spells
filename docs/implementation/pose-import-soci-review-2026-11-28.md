# Pose import and Soci review — 28 November 2026

The owner approved the Pose review and requested the same spreadsheet review
for ten Soci words. This pass updates dictionary content and family membership.
It does not deploy application code or publish a new Latin lesson pool.

## Approved Pose import

The approved native Google Sheet values and original Production snapshot are
preserved in `data/teaching-dictionary/pose-family-owner-review-2026-11-28.json`.
Source/completion sheet:
https://docs.google.com/spreadsheets/d/1LJAcsOFpwSWFTe1EO0wRf0cQDCdbEu9fVRTOIqH9Zck/edit

Eleven spellings contain fifteen approved ordinary meanings and the retained
historical root meaning. Production reuses the existing Pose and Oppose word
IDs and creates nine spellings. All ordinary meanings have British pronunciation,
syllable/stress detail, sense-specific dictation and approved morphology.

Ten derived spellings (thirteen ordinary meanings) are assigned to the existing
`pose_bound_root_base_family`, meaning Put, place. Its root identity, reviewed
Latin-derived origin and metadata are unchanged, with automatic Common Latin
roots assignment. Composer and proposal retain the approved typed final-e
deletion; the other spelling sums retain their visible parts.

The ordinary Pose meanings are distinct from the historical root sense. Two
approved free-base families were created through the canonical sense-based
family function:

- `pose_verb_pose_question_base_family`: put forward a question or problem.
- `pose_verb_pose_position_base_family`: put and hold the body in a position.

These ordinary meanings are not forced into the bound-root family. The existing
root sense remains pronunciation-not-applicable and is rejected by the actual
ordinary-target candidate guard. The mixed word entry itself is correctly no
longer classified as root-only because valid ordinary verb meanings now exist.

`scripts/import-reviewed-pose-family-20261128.mts` imports approved meanings,
morphology and metadata, registers the approved affix glosses without losing
existing choices, and creates the two ordinary families. Original reviewed
facts are checked before Production overwrite. Existing related family members,
the Pose root metadata and the Latin activation head are preserved.

`scripts/publish-reviewed-pose-overviews-20261128.mts` publishes ten shared
Overviews. Oppose's governed historical shared Overview and route records are
preserved; its approved literal definition and root analysis are verified in
the canonical per-sense tables. No publication guard is bypassed or dependent
lesson release rewritten.

Staging and Production rollback/application verification passed for both
phases. Production retry creates zero words and zero free-base families.
Full application TypeScript, explicit TypeScript coverage of the two `.mts`
scripts, and targeted ESLint passed. The completion sheet records all fifteen
ordinary rows Imported; CSV tabs retain the immutable approval snapshot. The
changed Overview and Root family summaries were visually checked in native
Google Sheets. Receipts: `outputs/pose-family-import-20261128/`.

## Soci review only

Review sheet:
https://docs.google.com/spreadsheets/d/1onpnqhK3bI5Z0GiHeMeut7a6FF8wajznohwwlrSi-7M/edit

Ten requested spellings contain sixteen proposed meanings. Social and Society
already exist; their word, sense and pronunciation IDs, existing definitions
and sentences are retained. Eight spellings would be new. Social's misplaced
legacy IPA stress marker is explicitly corrected in the proposal, requiring
the same owner review as the new facts.

The existing `soci_bound_root_base_family` has reviewed meaning Companion and
Latin origin. The proposal preserves those facts and explains the supplied
group/partner wording in the literal links. No new Soci root is needed. The
existing Soci support entry remains excluded from ordinary spelling targets.

Distinct uses have separate senses: Social has its retained activities meaning
plus society/organisation and companionship meanings; Socially separates
company from society; Antisocial separates harmful conduct from avoiding
company; Association separates an organisation from a connection. Ordinary
quietness is not described as harmful conduct, and no clinical sense is added.

Associate has separate verb and companion-noun meanings and pronunciations:
selected British /əˈsəʊ.si.eɪt/ and /əˈsəʊ.ʃi.ət/, respectively, with four
spoken syllables and separate dictation sentences. The historical noun ending
is explained rather than presented as a productive verb-to-person suffix rule.

The proposed Socialisation sum is `soci + al + ise/ + ation`, recording typed
final-e deletion. The supplied extra `ate` step is retained for comparison in
the literal/source column but is not made into an invented socialisate base.
Association records `as + soci + ate/ + ion`, also with typed final-e deletion.
Sociology retains `soci + o + logy`, with `o` correctly typed as a connector.
Greek anti- and -logy do not change the Latin root family's classification.

The Root family tab explicitly separates dictionary review from lesson-pool
publication. The current Latin lesson excludes spelling transformations and
connector parts, so Socialisation, Association and Sociology need compatible
lesson support before pool publication. Their canonical dictionary structures
are still reviewable and valid.

British IPA and word meanings are referenced to Cambridge. Original ADLE
definitions lead with the literal companionship/joining link where accurate.
The root source is the primary Latin dictionary entry at
https://logeion.org/socius. Official England sources distinguish Years 5–6
-cial/-tial spelling guidance, Year 5 -ise grammar, and earlier prefix teaching
from editorial word-specific learning ages. Social itself is not asserted to
be on the statutory Years 5–6 word list.

The six native tabs contain the review, root facts, curriculum checks,
pronunciation/syllable/dictation details and complete canonical import fields.
Native readback passes the actual dictionary and multi-sense parsers: ten
spellings and sixteen meanings, including two Associate pronunciations and
the Sociology connector. All six populated tabs and the corrected Socialise
curriculum source were visually checked at normal zoom. The review is left
open. No Soci words, senses, memberships or lesson publications were changed.

Working files: `outputs/soci-family-review-20261128/`.
