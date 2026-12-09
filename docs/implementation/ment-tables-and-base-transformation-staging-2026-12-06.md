# Owner-authored -ment pages and activity presentation — staging

The owner requested centred page 2, the supplied five-row meaning table, two spelling-rule boxes with the supplied examples and British spelling footnote, whole bases on Meet the Words, and visible transformations in building. The meaning activity removes the base definition from the top card after adding the suffix and offers the base meaning against “The act, process or result of …”. This slice is ready for owner review; it is not a Production release or an editorial approval of new Dictionary facts.

## Implementation

- `677efed9987247ac718e7a99e8a64e7719ecb701`: owner teaching content, validated two/three-column tables, scoped centring, whole-source-base Meet the Words, and fact-validated -ment building transformations.
- `dc3fcb0b071b5c3d6a114fcc074c9079afcc1e42`: table emphasis covers only **ment**, including merriment. This is display configuration, not a morpheme rewrite.
- `36ea4d9613370c940dfd6344fbe00c7872ee5c24`: natural gerund wording in meaning choices, for example “The act, process or result of disagreeing with someone, often by speaking strongly.” Frozen runtime teaching frames and reviewed definitions remain unchanged.

Page 1 remains unchanged. Page 2 contains enjoy, develop, achieve, move and agree. Page 3 contains pay, treat, punish, improve and excite in Rule 1; argue, judge and merry in Rule 2. Meet the Words is page 4. The two rules use the existing themed boxes. Building begins with **argue**, reveals the removal of final e and joins **argu + ment**; the completed sum records **argue + ment → argument**. Splitting a finished word retains its accurate visible boundary and explains why **argu** differs from the source base **argue**.

The Dictionary supplies published word identities, senses, pronunciations, parts and families. Short table explanations and spelling reminders are lesson-specific decisions. Shared table validation accepts only complete two- or three-column rows. Transformation display requires matching frozen source/surface parts and spelling; inconsistent parts do not acquire a guessed transformation. Older issued lesson presentation remains compatible.

## Staging data and preservation

The existing five native -ment words were argument, agreement, enjoyment, movement and payment. Eight additional example words were prepared as provisional staging review facts: development, achievement, treatment, punishment, improvement, excitement, judgment and merriment. Supporting base entries/families were resolved through the native pipeline. The workbook imported all eight without unresolved choices or family tasks and actual Publish made the native staging pool 13. These staging facts still require owner editorial review before any Production use.

The scoped before/after check preserved all five existing words' senses, pronunciations, analyses, family links and review identity, and the previous owner's issued lesson snapshot. Argument retains “A disagreement, or reasons given to support an opinion.” Achieve reused its existing reviewed canonical identity. Treat uses the medical verb sense rather than the reward noun family. No Production facts, learner records or aliases were changed.

## Exact Preview and checks

Tested code SHA: `36ea4d9613370c940dfd6344fbe00c7872ee5c24`.

Preview: https://scarletts-spells-mjoz2ga8y-leesanderson1992-hashs-projects.vercel.app

Deployment: `dpl_4x2TMz2rhroEHHKudNbNa8gXuenT`, read back READY. Staging Supabase host: `qkpjbajicacbrphthibk.supabase.co`. AI release hold enabled; Production alias unchanged.

- TypeScript, focused ESLint and curriculum/presentation regression checks passed. Regressions cover three-column table validation, valid e-drop/y-to-i transformations, invalid parts, natural activity wording and preservation of frozen frames.
- Authenticated deployed HTTP checks passed for the blank workbook, Active export and lesson page. Active export exactly matches all 13 native selectable IDs.
- Native authenticated Finish proof with real staging functions/DB and mocked Next/admin boundaries completed, retried without duplicate attempts, reloaded completed and preserved the immutable snapshot. Its 16 attempts and fixture changes were rolled back.
- Actual authenticated Chrome proof on the final Preview completed all four meaning cards, two splits, four builds, four recall words, four sentence checks and reflection through **Finish the Word Lab**. Completion and reflection remained visible after reload and reopening the original lesson route. A scoped DB verifier found completed status and 14 attempt events: six guided, four production and four dictation. The CLI and browser counts differ because their guided-item selection differs.
- Browser checks verified the centred five-row page, both spelling-rule tables, suffix-only emphasis, whole-base Meet the Words, removal of the top-card definition, natural meaning choices and argument's spelling transformation. No audible playback assessment, real learner outcome evidence or judgment/judgement dictation-variant proof is claimed.

Browser fixture child: `7b712c4b-936d-4e28-83ff-762d671a9ff4`; assignment: `8f8efb50-8d9c-47ca-99ca-2d6aa2c9b894`.

Private receipts are in ignored `outputs/ment-pages-20261206/`: `fact-preservation.json`, `real-word-finish-MENT.json`, `browser-verification.json`, `http/summary.json`, preparation and owner/QA lesson identities. Helpers under `.tmp/ment-pages-20261206/` are environment-bound fixtures and must be inspected before reuse.

## Owner review

The separate review remains pending with zero attempts and was left signed in on page 2. Child: `89d46066-8026-47fd-ba3b-3f43281bb2cc`; assignment: `0208c474-4c0d-4706-8c16-8e8eacfd9f66`. It was created at the first content commit; runtime/teaching parity against the final code was checked without replacing the issued snapshot.

[Open the -ment staging review](https://scarletts-spells-mjoz2ga8y-leesanderson1992-hashs-projects.vercel.app/learn/week/adle?child=89d46066-8026-47fd-ba3b-3f43281bb2cc&mode=child&adleDate=2026-12-06).

The approved -ness lesson and other suffix review copies were preserved. Owner review of -ment and the new staging facts remains open. Production deployment requires fresh scope-specific authority and the exact-SHA release gates in AGENTS.md; this branch contains other unreleased work.

## Primary teaching references

[DfE English Appendix 1: Spelling](https://assets.publishing.service.gov.uk/media/5a7ccc06ed915d63cc65ce61/English_Appendix_1_-_Spelling.pdf), printed page 9, supports consonant-initial suffix guidance and argument/merriment exceptions. [Cambridge judgment](https://dictionary.cambridge.org/dictionary/english/judgment) and [judgement](https://dictionary.cambridge.org/dictionary/english/judgement) support the British spelling footnote.
