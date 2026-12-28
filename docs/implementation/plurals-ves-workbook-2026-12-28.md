# Plurals -ves workbook preparation — 28 December 2026

## Authority and scope

The owner approved the proposed 20-target roster and teaching plan and requested a prefilled native workbook, followed first by review of the 30 missing Dictionary entries. Production must remain untouched. This is local file authoring only: the missing facts, existing-base changes, family links, lesson decisions and existing-target changes have not yet been approved. No staging data or runtime deployment was requested in this preparation step.

Audit baseline: main a82169f0e8e0092c625119d2b56fbdc5ab11b34e; sole checkout comparative-canonical/scarletts-spells. Fresh scoped Production reads ran inside a read-only transaction, asserted 14 existing spellings, and reused the actual shared native prefill loaders. No assignments, exclusions, Dictionary approvals, route activation, progress or release controls were written.

## Workbook scope

Approved complete-base pairs: knife/knives, leaf/leaves, shelf/shelves, wolf/wolves, half/halves, loaf/loaves, thief/thieves, calf/calves, elf/elves, life/lives, wife/wives, scarf/scarves, hoof/hooves, sheaf/sheaves, bookshelf/bookshelves, housewife/housewives, midwife/midwives, penknife/penknives, pocketknife/pocketknives, werewolf/werewolves.

The workbook has 20 target spellings and 24 supporting spellings: 14 current entries retained unchanged and 30 proposed missing entries (16 targets and 14 supports). Book, house and pen are existing component supports; pocket is the additional missing component. Supporting entries are not lesson targets. Bravest remains excluded; selves and unrelated regular-s words were not added.

Local evidence: outputs/plurals-ves-workbook-20261228/. The complete missing-entry review is missing-entries-review.md; the owner workbook is plurals-ves-prefilled-native-review.xlsx. missing-entries-native-review.xlsx isolates the 30 proposed new entries. Private before/prefill evidence remains private. The original audit evidence was not overwritten.

## Authoring changes

Extend only file authoring to -ves. Native environment/upload/Publish gates and ADLE route definitions continue to reject -ves in both configured environments. Component-family columns reuse the existing -ies workbook implementation. A standard Yes/No dropdown records accepted singular-plus-s alternatives, proposed Yes for scarves/scarfs and hooves/hoofs; no runtime acceptance policy is enabled yet.

The authoring validator checks a complete f/fe singular predecessor and noun sense. Preserve canonical changed-base + es analysis, with explicit change_final_f_to_v or change_final_fe_to_v transformations; preserve existing irregular_inflection relationships. Do not encode a standalone lexical v part. Noun lives uses /laɪvz/, separately from the verb. Midwife and werewolf are proposed whole lexical bases pending family review; no invented modern root meanings or extra bound roots are created.

Existing reviewed target meanings use the reuse action. Mixed legacy leaves remains unselected pending noun-meaning review. Existing facts and bands remain untouched. Draft lesson selections and new facts are proposals; workbook creation is not approval or publication.

## Verification and remaining coverage

| Coverage | State |
| --- | --- |
| Native workbook | Built by actual shared XLSX builder; 20 target and 24 support spellings verified |
| Missing canonical facts | All 30 pass native reader and canonical CSV preparation; 16 target choices and 14 supporting entries |
| Existing facts | All 14 prefilled bundles equal the fresh read-only input; current reviewed meanings marked reuse |
| Lesson decisions / families | Standard editable controls prepared; separate owner review still required |
| Retry | Missing workbook reads identically twice; variants and component families round-trip |
| Target / practice / examples compiler | Not implemented or claimed for -ves yet |
| Unchanged Active import | Pending authorised staging implementation |
| Partial upload / resume | Pending authorised staging implementation |
| Partial Publish / retry / rollback | Pending authorised staging implementation |
| Finish / reload / stale retry | Pending authorised staging implementation |
| Resolver / levelling / intake | Read-only inventory; no migration or reallocation |
| Production proof | No Production writes or release; future lesson-specific authority required |
| Editorial queue | Missing entries first, then existing bases, families/decisions, existing targets |

Focused -ves regression checks f/fe validation, noun scope, alternatives, component-family preservation, unchanged input, XLSX retry and disabled native gates in staging and Production. Existing -ies authoring/component-family and -es authoring regressions pass. Focused ESLint and git diff checks pass. Full TypeScript verification passes with an 8 GiB Node heap; the initial default 2 GiB heap ran out of memory. The preparation receipt records both the successful check and this tooling limitation.

Frequency evidence uses wordfreq 3.1.1 mixed English spelling-level values, not British-only or selected-sense measurements. Age placements are editorial UK-curriculum-informed proposals, not measured acquisition ages. Complexity uses the established project policy. Schwa detection excludes diphthong components such as əʊ and eə. Full proposed facts, calculation evidence and source links accompany the workbook.

## Missing-entry approval and next base review

After clarification that life is absent from both current Teaching Dictionary environments, the owner replied “Ok I am mistaken I approve”, approving the 30 missing-entry fact proposals. Approval is recorded locally in outputs/plurals-ves-bases-review-20261228/owner-authority.json and plurals-ves-prefilled-missing-approved.xlsx. The original review workbook and read-only before image remain preserved.

A fresh Production read-only prefill matches all 14 previous existing bundles, bands and spoken divisions. The updated workbook changes approval notes only: canonical facts, target/support selections and lesson choices equal the previous file input. The actual native reader validates all 30 approved proposals with identical retry output, and the focused -ves authoring regression passes. No staging or Production database writes, assignments, approvals or deployments occurred.

The next owner review contains ten existing entries: seven singular predecessors (knife, leaf, shelf, wolf, half, loaf, thief) and three component supports (book, house, pen). Knife, wolf and book have reviewed meanings; seven legacy entries need a reviewed noun sense and typed analysis. Proposals preserve every existing definition; select book’s existing review noun meaning explicitly and preserve its other noun meaning. Proposed repairs include stress/IPA notation, house noun British IPA in place of ARPABET, shelf divisions, loaf schwa No, clearer half/leaf sentences, and wolf age lower-secondary to early-primary. All frequency and complexity bands remain unchanged. These existing-base proposals are NOT approved or applied; full current/proposed facts are in existing-bases-review.md and existing-base-proposals.json. Family and lesson-decision review, then the four existing plural targets, remain outstanding.

## Existing-base approval and family/lesson review

The owner approved all ten existing-base proposals, explicitly including wolf’s age-band change, and requested the family links and lesson decisions next. outputs/plurals-ves-families-review-20261228/plurals-ves-prefilled-bases-approved.xlsx now contains those approved local changes: seven legacy noun senses/typed base analyses, pronunciation and sentence repairs, shelf divisions, loaf schwa No, wolf early-primary, and explicit reuse of book’s reviewed noun sense. Existing target bundles and all 30 approved missing-entry bundles remain unchanged. Original workbooks and prefill evidence are preserved.

Native validation now reads 42 complete entries (18 selected target meanings and 24 supporting spellings), with identical retry CSV. Leaves and shelves stay unselected pending the existing-target review. Book’s older noun meaning uses the native unselected-meaning preservation control. Selected target rows retain complete reviewed facts for the importer’s approval-reuse path: “Reuse this approved meaning” is restricted by the native reader to unselected historical meanings. Eight supporting rows carry the explicitly approved revision action; knife and book reuse current facts. The focused -ves authoring and existing -ies component-family regressions pass. No application code changed in this step, so the prior full typecheck remains the relevant code verification.

A fresh scoped read-only Production family query identifies nine suitable family keys to reuse (knife, leaf, shelf, wolf, half, loaf, book, house, pen). Eleven proposed noun free-base families use already-approved supporting meanings (thief, calf, elf, life, wife, scarf, hoof, sheaf, midwife, werewolf, pocket). No extra Dictionary words or bound roots are needed. Bookshelf/housewife/penknife/pocketknife retain their two component families and complete singular lesson choices; midwife/werewolf retain their approved lexical bases. The full proposal covers 44 spelling contexts and 52 memberships, while preserving existing families and other senses.

family-links-and-lesson-decisions.md and family-and-lesson-proposals.json show the review-only proposals: Meaning Match for all 20 selected nouns, complete singular bases, counting examples, accepted scarfs/hoofs, existing activity order and Scrabble reminders. Valid -s alternatives should not be spelling errors; rule-specific practice can request the taught -ves form. The family/lesson proposals have NOT been applied. The four existing plural targets are the next review after approval. Production/staging data, assignments, resolver identities, levels, exclusions, progress and deployments remain untouched.

## Family/lesson approval and existing-target review

The owner approved the family links and lesson decisions and supplied final teaching text for pages 2–4. The updated local native file is outputs/plurals-ves-targets-review-20261228/plurals-ves-prefilled-families-approved.xlsx. Nine existing family identities are selected. Eleven approved new noun families remain visible through standard native Needs family review controls, with approved creation instructions in row notes; no family ID has been invented as though already saved. A fresh read-only Production family recheck confirms the nine selections remain approved/current and the eleven new families are still absent there. Family creation is for later authorised staging intake, not this workbook step.

All non-family facts remain unchanged from the approved base workbook. The four current targets also match a fresh read-only prefill. Leaves/shelves retain their unselected legacy target facts; their approved family choice/relationship is recorded through the standard family dropdown pending canonical target parts. Those dropdowns use named ranges. The other 42 words read through the actual native reader and canonical CSV preparation, with identical retry CSV, 18 selected targets and 24 supports. Book’s other meaning remains preserved. The focused -ves authoring regression passes; no application code changed.

existing-targets-review.md and existing-target-proposals.json present the next unapproved fact batch. Knives/wolves should reuse their complete approved facts and identity, rather than the coarser legacy morphology. Leaves needs a separate reviewed plural-noun sense (plural-noun:leaf), definition “More than one leaf.”, IPA /ˈliːvz/, explicit leaf/leav + es analysis and f-to-v transformation, while preserving the mixed legacy source/history. Shelves needs an explicit reviewed noun meaning, shorter definition “More than one shelf.”, IPA /ˈʃelvz/, and shelf/shelv + es analysis. Sentences, all current target bands and existing resolver/history identities remain unchanged. A separate in-memory native preparation validates all four proposed entries; none of these proposals has been applied to the main workbook.

teaching-slides-owner-text.md records the supplied F transformation, sound-investigation and stubborn-F pages, including the owner’s F/V memory trick. Shared Page 1 remains. The deliberately incorrect story nouns are authored teaching examples, not canonical answers; static examples do not add Dictionary requirements. Motor images are recorded as visual references, not fetched or generated in this preparation. There was no deployment or runtime/browser Finish proof, and no Production/staging data, assignment, progress, family or approval write.
