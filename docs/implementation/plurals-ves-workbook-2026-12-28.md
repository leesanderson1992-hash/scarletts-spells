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
