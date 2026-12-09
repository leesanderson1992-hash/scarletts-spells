# Compact -y teaching pages — staging, 6 December 2026

The owner approved the -ful/-less staging lesson and supplied replacement -y teaching pages, requesting the same compact design with emphasis on explanations. This records that approval of -ful/-less and the completed staging preparation of -y. It does not approve -y editorially or authorise Production deployment or word-fact changes.

## Teaching and implementation

Page 1 (What is a suffix?) is unchanged. Page 2 uses six compact example cards: cloud/cloudy, dust/dusty, wind/windy, salt/salty, mud/muddy and ice/icy. Their short explanations use the owner's exact supplied wording. The meaning panel distinguishes the noun base from the adjective result. Bold emphasis marks the meanings, the grammatical explanation and the statement that -y acts like a vowel suffix.

Page 3 has three themed rule boxes: just add -y (rain, mess, sleep); double the final consonant (sun, fog, mud, spot); and drop the final e (ice, smoke, shine, bone). It retains the short-vowel/single-consonant condition, the w/x/y reminder, the silent-e explanation, all eleven examples and the three-example closing recap. The comparison marks both the doubled letter and suffix in sun → sunny, without asserting that -ny is a morpheme. The same distinction applies to foggy, muddy and spotty.

Display-only emphasis is an optional typed property. The renderer uses escaped literal text and semantic strong elements; it adds no hooks or network reads. Existing issued -y snapshots use their original teaching rather than being rewritten to the new six-example/three-rule content. The -ness, -ment and -ful/-less presentation configurations are unchanged.

Meet the Words shows complete source bases. Builds now start from the complete -y base and animate only changes supported by the frozen canonical source/surface parts and finished spelling: spot → spott + y, and ice → ic + y. Unsupported part combinations receive no invented transformation. The existing -y meaning activity continues to compare the canonical whole-word meaning with the base meaning; this slice does not replace it with a new suffix-framing method or change canonical definitions.

Code: `e085819891326ad183f7bdc2aea63c8fb665721f` adds the teaching, emphasis and guarded build transformation. Follow-up `e04834a1b13802e57b30b7031b3936d45e26c4ec` makes the doubled letter visible in spelling comparisons.

## Canonical data and preservation

The scoped read-only audit covered the fifteen requested correct target spellings and their fifteen bases in Production and staging. Five targets needed supporting staging facts: salty, messy, sleepy, spotty and bony. They received provisional staging-only reviewed senses/pronunciations, canonical parts, full-base family anchors, transformations, spoken divisions and levelling metadata, through the existing importer/workbook/Publish path. There were no unresolved family tasks. These provisional facts do not constitute owner approval for Production.

The existing modern staging bundles (17 bundles including supporting bases) were compared exactly before and after and were unchanged. No existing definition, sense/pronunciation identity, parts, family link, review identity or deliberate assignment was replaced. The earlier -ful/-less owner/QA immutable snapshot hashes still match their prior receipt. Existing -ment snapshots remain readable and were recorded in the scoped preservation receipt. No Production mutations occurred.

The final native -y pool contains 17 selectable words, including the earlier sandy and rocky examples. All 17 compiled as an authentic target with three native practice words under shared_authoritative compiler mode. Every generated introduction contained all six requested discovery examples and the 3/4/4 spelling-rule groups. Presentation preserved its input snapshots and exposed full bases in Meet the Words.

## Exact staging candidate and checks

Final tested code SHA: `e04834a1b13802e57b30b7031b3936d45e26c4ec`.

Preview: https://scarletts-spells-e31301lvt-leesanderson1992-hashs-projects.vercel.app

READY deployment: `dpl_4ysf5g8dYw4G3QJ5xSRVQ1tft57p`; project `prj_PShWdOn82RyJ4P6BND0DBZ1TSIEl`; staging Supabase `qkpjbajicacbrphthibk.supabase.co`. AI release hold stays enabled. There was no Production promotion, alias change or release-hold change.

TypeScript noEmit, focused ESLint and the suffix curriculum regression passed. Focused regressions cover the guarded doubling/final-e build transformations and rejection of missing/mismatched parts. React review confirmed no new hooks, mutable snapshot changes or client data reads.

Authenticated HTTP on the final Preview passed blank and prefilled workbook downloads, the Active export and the admin lesson preview. Active export exactly equals the 17 native selectable IDs. The rollback-only native completion proof ran the real staging functions/DB with mocked Next/admin boundaries: actual named Finish action, 16 saved attempt events, retry without duplicates, completed reload and immutable snapshot. This is distinct from the browser proof below.

## Actual browser proof and owner review

The in-app browser reached Vercel login and its duplicate tab was closed. The existing authenticated Chrome session passed deployment protection; the staging application was signed in using the existing disposable account, without saving its password or changing protection. Native browser controls intermittently lost the window and one overly large action batch failed; the window was recovered and the same assignment resumed. These interruptions did not replace completion evidence or require resetting learner records.

The final Preview was inspected from page 1 through all teaching pages and full-base Meet the Words. The actual Chrome test completed all four discovery choices, including one wrong-answer/retry, two canonical splits, all four builds, four recall words, four sentence checks and reflection. It observed full spot/ice before building and the doubling/final-e animations. The named **Finish the Word Lab** saved successfully. Reload and reopening the original dated route both retained completion and the saved reflection.

The final DB verifier found 14 browser attempt events: six guided (two splits/four builds), four production and four dictation. No duplicates appeared after reload or reopening. Both issued snapshot hashes matched the baseline. The native CLI fixture's 16 events include additional guided bindings; it is not the browser event count. Dictation text was supplied from the private synthetic fixture; no audible playback assessment or real learner outcome is claimed.

Owner review: child `114b5c32-4623-4de8-9ce6-73e512b7c400`, assignment `f2992c06-665b-4911-9af3-9aca03b92fc6`; words cloudy, sunny, sandy and icy. It remains pending with **zero attempts**, signed in and left on page 2 of the final Preview. This snapshot was created from the current working content before the first code commit; subsequent code commits preserve its issued facts.

Browser QA: child `845d2bd6-9419-4a98-93ef-b111a973c4b2`, assignment `7b83035e-7807-4d38-85cd-b08450822eb4`; words cloudy, sleepy, spotty and icy. It is completed.

[Open the -y staging review](https://scarletts-spells-e31301lvt-leesanderson1992-hashs-projects.vercel.app/learn/week/adle?child=114b5c32-4623-4de8-9ce6-73e512b7c400&mode=child&adleDate=2026-12-06).

| Skill | Teaching | Canonical/native coverage | Workbook, family/new word, Publish | Finish/retry/reload | Production/editorial |
| --- | --- | --- | --- | --- | --- |
| ADJECTIVE_Y | Owner content staged; actual pages inspected | 17 authentic-target cases with native practice and intro readers | Five new provisional staging targets published; blank/prefilled/pool HTTP passed | Native rollback proof and full actual Chrome Finish/reload/reopen passed | Owner -y lesson review pending; bulk Production fact review and release separately authorised |
| FUL_LESS | Owner approved in this task | Previous canonical coverage retained | Prior receipt unchanged | Previous full browser proof retained | No Production release |

Private fixtures and receipts: `.tmp/y-compact-20261206/` and `outputs/y-compact-20261206/`, including coverage-preservation.json, preparation-applied.json, browser-baseline.json, browser-verification.json, real-word-finish-ADJECTIVE_Y.json and http/summary.json. Inspect environment-bound helpers before reuse; the preparation helper imports/publishes staging facts. Do not blindly rerun mutation fixtures.

The teaching rules were checked against the DfE's [English Appendix 1: Spelling](https://assets.publishing.service.gov.uk/media/5a7ccc06ed915d63cc65ce61/English_Appendix_1_-_Spelling.pdf), printed page 8 (adding -y to final-e bases and doubling after a single short vowel). This supports the spelling guidance, not editorial approval of the provisional staging records.
