# Struct family dictionary import — 28 November 2026

The owner approved all eleven spellings in the Struct Google review, including
specialist **destruct**. The immutable native-sheet readback and pre-review
construction sense snapshot are stored in
`data/teaching-dictionary/struct-family-owner-review-2026-11-28.json`.

The import reuses the approved Latin bound-root family
`struct_bound_root_base_family`, meaning **Build**, without revising the root
anchor. Its root-only dictionary entry remains excluded from ordinary spelling
targets. All eleven approved word meanings are linked to the root component
and automatically classified under `D4_MOR_ROOTS_COMMON_LATIN_ROOTS`.

Ten new spellings were created: structure, instruction, construct, destruct,
destruction, reconstruct, constructive, obstruct, infrastructure and deconstruct.
Construction retains canonical word ID `bfdae298-dd56-583a-a312-2512ff556a78`,
its reviewed meaning ID and pronunciation ID. Its approved pronunciation and
teaching metadata were updated. IPA, syllable counts and written divisions,
stress, dictation sentences and target positions, word parts, glosses,
provenance, notes and age/frequency/complexity bands were saved for all eleven.
Historical teaching images remain distinct from modern definitions;
-ure is recorded as thing/result, rather than a universal system suffix.

`scripts/import-reviewed-struct-family-20261128.mts` uses the existing reviewed
word and affix import functions in one serializable transaction. It refuses
unexpected changes to the existing Production meaning set. Approved affix
choices from profile fallbacks are registered before adding new dictionary
choices, preserving all previously available glosses. No other family member
is removed, including existing struct words outside this review.

The initial staging attempt stalled and was terminated without committing.
A rerun with client connection/query timeouts completed its rollback proof.
Staging application, Production rollback and Production application then passed.
Assertions checked every sense payload, metadata value, root membership,
automatic Latin classification, root-only target exclusion and preserved
family members. The lesson activation head was unchanged. A subsequent
rollback-only retry confirmed reuse of all eleven existing spellings, with no
new identities created.
TypeScript and targeted import-script lint passed.

This is a Teaching Dictionary content import. It does not publish a new lesson
pool or deploy application code. Receipts are in
`outputs/struct-family-import-20261128/`. The Google Overview records import
completion; its CSV tabs retain the approved source snapshot. Future changes
should start with a fresh dictionary export.

The live browser check exposed a remaining shared-Overview publication step:
per-meaning facts were approved but the legacy shared definition, sentence and
morphology projections were absent for new entries.
`scripts/publish-reviewed-struct-overviews-20261128.mts` completes the existing
Overview review/publication workflow using only the same owner-approved facts,
with complete canonical-parts validation. It preserves all sense facts, family
links, governed skill authority and Latin lesson activation. Its staging
rollback/application and Production rollback/application receipts are stored
alongside the import receipts. This is a content publication, requiring no
application code release.

Production browser load/reload verified **Dictionary approved**, the approved
deconstruct meaning, `de + con + struct → deconstruct`, and the
`struct (bound root) — Build` family link. Shared Overview publication resolved
the incomplete-status banner without an application change.
