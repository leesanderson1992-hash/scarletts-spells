# Approved suffix content — 6 December 2026

The owner approved the -ness lesson as drafted and the -ment lesson with the
explicit opening: “The suffix -ment is added to verbs to make nouns that mean
THE ACTION or THE RESULT OF.” She subsequently approved -ful/-less as drafted.
The original approvals are recorded below. Subsequent lesson approvals are tracked in the dated updates.

## Subsequent content review

The native review document now records -ful/-less as approved. This records an
editorial decision; its runtime implementation and staging verification are a
subsequent bounded slice, not evidence supplied by the earlier two-skill proof.

The owner replaced the weather-only -y goal with the suffix meanings (full of,
covered with, having the qualities of) and three spelling choices: just add -y,
double a final consonant after a short vowel in a one-syllable base, or usually
drop silent e. Slides 2 and 3 in the review document have been rewritten with
her examples and challenge prompt. The revised wording remains pending approval.
Snowy is a regular just-add example; gooey is the special -ey variant, supported
by Oxford's -y entry and Collins's gooey entry. No new Dictionary facts or
runtime examples were approved or published by revising these teaching pages.
The doubling rule explicitly excludes final w, x and y. All additional examples
still require approved shared Dictionary evidence before runtime use.

Approval is recorded in the source review document:
https://docs.google.com/document/d/1lz9PdUBCtLXJGvVXj6p1sMD3RRWdjC1BT3NaIfo1pJ4

The first bounded implementation slice records those two editorial decisions,
uses the exact -ment statement for new curriculum lessons, and wires each
approved reflection question into native compilation. Published word facts and
historical lesson snapshots retain their existing authority and identities.

Real-word staging publication is a separate next slice. The scoped read found
that staging is behind Production: darkness, sadness, agreement, movement and
payment have no modern shared sense/morphology/family records there. Only three
of the nine Production family keys were directly present in staging. Resolve
the reviewed-family transfer through the existing family workflow; do not
invent facts, replace family identities by spelling, or ask the owner to repeat
unchanged editorial approvals. This paragraph describes the original two-skill
implementation slice; the subsequent -ful/-less approval is recorded above.

## Verification of this first slice

Code commit `88d8e864cd54d5e8e4341de751af4cf6c9c0c4a0` was built as
staging Preview `dpl_Av1yoUgByZ7kgpWzr8mrwfMLF3bJ`:
https://scarletts-spells-jxoeeqizi-leesanderson1992-hashs-projects.vercel.app
The deployment API confirmed READY and the exact source SHA. Its build/runtime
use staging Supabase, with the AI release hold enabled.

Both skills passed the rollback-only synthetic staging workbook import,
Publish, native shared-authoritative compilation and authenticated named
Finish action. Each persisted 16 attempts; retry created no duplicates, reload
showed completion, and the published snapshot stayed immutable. Assertions
checked the approved opening and reflection in the native profile. These are
real staging functions/database tests with CLI adapters for Next hooks, not
browser learner or audible-playback evidence. All synthetic records rolled back.

Authenticated HTTP checks on that Preview passed for both blank workbooks,
Active exports and lesson preview pages. Each Active export exactly matched
the native selectable pool of zero real words: this verifies consistency, not
completion of real-word publication. An initial export check returned HTTP 500
while the schema-changing rollback proof ran; the sequential read-only retry
passed after rollback. Run those checks sequentially in future.

TypeScript, focused ESLint, curriculum/levelling regression and diff whitespace
checks passed. Local receipts are under
`outputs/ness-ment-approved-20261206/` (ignored evidence).

No Production deployment, word approval or learner migration is authorised by
these editorial approvals. Keep all implementation and proof work in staging
until a separately authorised Production release.

## 7 December update

The owner approved the actual -ness, -ment and -ful/-less staging lessons during the subsequent reviews. Her latest -y approval is conditional on removing the redundant animation caption and duplicate word. Candidate `463a7a8642d75d71890c79978d1db90bbe75e122` implements that display change. The -al compact teaching content is implemented in staging and awaits actual lesson review. These decisions approve lesson content/design, not Production word facts or deployment. See [the current staging receipt](al-compact-and-y-approval-staging-2026-12-07.md).

The owner subsequently approved the actual -al staging lesson on 7 December: “Fab this is approved.” Approved lesson content/design now covers -ness, -ment, -ful/-less, adjectival -y and -al. Next in the agreed lesson map: -ity. Production word review and deployment remain separately scoped; the outstanding independent AL browser Finish check is preserved in its staging receipt.

The owner supplied the -ity teaching copy on 7 December. It is implemented and fully verified in staging, including canonical adjective transfer, exact Active/native export equality and actual browser Finish/reload/reopening. Editorial approval remains pending the owner's actual lesson review; see [the ITY staging receipt](ity-compact-and-adjective-transfer-staging-2026-12-07.md).

The owner subsequently approved -ity on 7 December after confirming the reliable/rely distinction: “Ok perfect, that is approved.” Approved lesson content/design now covers -ness, -ment, -ful/-less, adjectival -y, -al and -ity. The next lesson is -ly/-ally. Both the recovered AL and ITY actual browser Finish/reload proofs are complete, as recorded in their receipts. Production word bulk review and deployment remain separately scoped.
