# Compact -ment teaching and canonical meaning activity — staging

The owner selected the Compact grid design, limited page 2 to four examples, supplied three spelling-rule groups for page 3, and requested that the meaning activity begin with each word's canonical suffix definition. This work is staging only. The approved -ness content and existing issued lesson snapshots remain unchanged.

## Teaching pages

Page 2 has a separate meaning area, an examples heading, four cards in a two-by-two desktop grid (enjoyment, development, movement, agreement), and a short spelling reminder. The first actual Chrome check at 1440 × 672 showed all four cards and the reminder above the fold, with Next page accessible. Smaller screens stack the cards rather than shrinking them into an unreadable grid.

Page 3 has the owner's introductory explanation and three themed rule boxes:

1. Usually, just add -ment: enjoy, move, manage and state.
2. Change y to i after a consonant in a word with more than one syllable: accompany, embody and merry; retain y after a vowel, as in enjoy and pay.
3. Oddballs and spelling variants: argue → argument and judge → judgement/judgment. The child-facing note simply states that both variants are accepted in British English; it makes no claim about legal usage.

Links and copied reference markers are omitted. Meet the Words remains page 4 and uses full underlying bases. The first two rule tables show base/new word pairs. A browser check caught introductory meaning notes being labelled as spelling changes where Rule 1 reused enjoyment and movement; the final display-only correction removes that extra column from the first two rule boxes. The frozen teaching facts remain intact.

## Canonical meaning choices

New -ment lessons use the approved suffix part gloss from the word's published canonical snapshot. They do not infer act/process/result from the spelling or from the lesson-level meaning statement. Supported grammatical framing combines that gloss with the approved base meaning; the alternative remains the base definition, and the top card stops repeating the base definition after the ending is added.

Both the shared authoritative compiler and compatibility compiler save the resulting activity wording into the immutable source payload. The runtime reads that saved wording. Older snapshots retain their earlier frames, including staging snapshots issued before the wording was frozen. The grammar regression includes “To say or write something clearly.” → “saying or writing something clearly.” No word definitions or reviewed suffix glosses are rewritten by this formatter.

The scoped native audit found **17** selectable staging words, with supported canonical suffix framing for **16**. **Enjoyment remains an editorial review item:** its saved suffix gloss is “to take pleasure in something”, repeating the base meaning rather than defining -ment. It was preserved, not silently replaced or reapproved. When a frame is unsupported or a suffix fact is missing/ambiguous, the activity retains the approved whole-word meaning instead of inventing a suffix meaning.

## Staging facts and identity

Management, statement, accompaniment and embodiment were added as provisional staging review facts through the native reviewed workbook import and Publish flow (four successful imports; the resumed import recognised all four as already approved). Their base entries, word parts, transformations, families, syllables and levelling are canonical staging records, not hardcoded teaching UI data. Accompany reused its existing canonical word identity from a scoped read-only Production audit; its musical sense/supporting staging family remains provisional review data. Existing Production facts were not changed.

The native pool grew from 13 to 17. These new facts still need owner editorial review before any Production use. The earlier owner and completed QA snapshots were read back and retained exact runtime and teaching parity.

## Bounded code slices

- `27fee2fa`: four compact examples, three spelling rules and scoped presentation.
- `96693b9f`: canonical suffix framing. Its first Preview build was rejected by a missing shared-contract union case; no public alias changed.
- `eb5be15627927e166f17e0a29f9908635b52dbc8`: aligned shared types, grammatical coordination and immutable activity wording. TypeScript, focused lint, native compiler and Finish/retry checks passed. Authenticated HTTP checked the blank workbook and its three new suffix choices, exact Active/native equality for all 17 words, and lesson review access.
- `bff7d07b`: focused regression and display-only separation of introduction meanings from the first two spelling-rule tables.

## Final deployed proof and owner review

Exact tested code SHA: `bff7d07baba331ec86cad0f442d1457a2e70d4af`.

Preview: https://scarletts-spells-a11s2bomr-leesanderson1992-hashs-projects.vercel.app

Deployment `dpl_4WBsaKDzZaCq81BWSdBgQVctfWKk` was read back READY. The Preview uses staging Supabase `qkpjbajicacbrphthibk.supabase.co`, with the AI release hold enabled; the Production alias is unchanged. TypeScript, focused ESLint and the suffix curriculum regression passed, including the extra-column regression.

Authenticated HTTP on this exact Preview passed for the blank workbook (including all three new suffix choices), Active export and lesson review. The exported pool exactly equals all 17 native selectable IDs.

The final actual Chrome proof began again from page 1 on this Preview. It checked the four-card grid, all three rule areas, corrected two-column first/second tables, full-base Meet the Words, four canonical meaning choices including an incorrect choice/retry, two splits, four builds, four cover/recall answers, four sentence checks and reflection. It observed **embody → embodi + ment → embodiment** and preserved the whole-base completed sum. It completed the named **Finish the Word Lab** action, then reloaded and reopened the original route: both showed completed status and the saved reflection. The native authenticated Finish/retry proof at the preceding runtime-identical `eb5be156` slice recorded 16 attempts and no duplicates and was rolled back. The actual final browser proof has 14 attempts (six guided, four production, four dictation), reflecting its two selected split tasks rather than the CLI fixture's full guided-item set.

Browser QA: child `6311e00a-1499-485c-a6b0-e7d80de14cc2`, assignment `cd75a021-9971-4851-8a00-1da1db4ebafb`. Its words were management, embodiment, accompaniment and statement so all three new frames and the y-to-i transformation were exercised.

The separate owner copy remains pending with zero attempts and is left signed in on page 2: child `5ba4228c-2a9d-4e17-8215-79c40d555c44`, assignment `8f8b4684-43d8-477d-9cfa-87c4de63efc6`. Its existing target words are argument, payment, movement and agreement. Both final copies were created at `eb5be156`; the final change only corrects display, and their immutable source/runtime/teaching snapshots retain parity. Scoped before/after snapshot hashes are preserved.

[Open the compact -ment staging review](https://scarletts-spells-a11s2bomr-leesanderson1992-hashs-projects.vercel.app/learn/week/adle?child=5ba4228c-2a9d-4e17-8215-79c40d555c44&mode=child&adleDate=2026-12-06).

Receipts include `final-browser-verification.json`, `browser-baseline.json`, `prior-snapshot-parity.json`, `native-meaning-coverage.json`, `real-word-finish-MENT.json`, `http/summary.json`, `final-owner-lessons.json` and `final-qa-flow.json`. The initial unused staging copies were preserved; no existing assignment was overwritten to refresh its teaching. Remaining editorial work is owner review of these pages/new supporting facts and correction of enjoyment's suffix gloss. Production release still requires explicit task-specific authority and the gates in AGENTS.md.

Private evidence and environment-bound helpers are under ignored `outputs/ment-compact-20261206/` and `.tmp/ment-compact-20261206/`. Inspect helpers before reuse; some fixtures create synthetic assignments or publish staging words. No audible playback or real learner outcome assessment is claimed.

## Supporting primary references

New supporting facts were checked against Cambridge entries for [management](https://dictionary.cambridge.org/dictionary/english/management), [statement](https://dictionary.cambridge.org/dictionary/english/statement), [accompaniment](https://dictionary.cambridge.org/dictionary/english/accompaniment) and [embodiment](https://dictionary.cambridge.org/dictionary/english/embodiment). The existing DfE spelling and British variant references remain recorded in the preceding -ment staging receipt.
