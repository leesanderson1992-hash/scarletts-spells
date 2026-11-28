# Numer import and Un review — 28 November 2026

Owner authority: approved Numer upload, with `-ation` used in the selected root-level analysis; prepare the next Un review. This change applies to the current Numer set, not a retrospective rewrite of other approved families.

## Numer completion

Approved source: `data/teaching-dictionary/numer-family-owner-review-2026-11-28.json` and Google Sheet `1b45U3B1dsv-0xERNFg4hGmoJ62cu0kNlJzNwuyB3XQM`.

Seven spellings / eight meanings imported in staging, then production: numeral, numeracy, numerous, innumerable, enumerate, enumeration, supernumerary. Both Enumeration senses use `e + numer + ation` without a spelling transformation. An optional comparison with `enumerate + ion` is explained separately.

Reused `numer_root_root_base_family`, Latin, Number/count, and root-only word `44ab0757-7838-4e6f-806e-d80e3e01d70d`. Preserved Numerous word, sense and pronunciation identities, definition, dictation, governed shared Overview and route records. Six other shared Overviews published. Family membership and Common Latin roots assignments verified for all seven words. Existing affix meanings, related family memberships and lesson activation preserved. No app deployment or lesson-pool activation is included.

Scripts: `scripts/import-reviewed-numer-family-20261128.mts` and `scripts/publish-reviewed-numer-overviews-20261128.mts`. Each defaults to a transaction rolled back unless `--apply` is supplied; `--production` selects the checked production project. They use canonical import/publishing functions, preserve existing governed dependencies and assert identity, concurrency, family and root-selection invariants. A repeat production import rolled back with zero new words, confirming stable identities.

Local receipts: `outputs/numer-family-import-20261128/` (environment-specific applied import and Overview reports, repeat dry report). Native spreadsheet Dictionary CSV and Meanings CSV parsed successfully: seven spellings / eight meanings, both Enumeration analyses verified. Explicit script and app TypeScript checks and targeted ESLint passed.

## Un review only

Native Google Sheet: `1-7q14gdoxh2_98ZxYDXMkcAtBE324d4Y7tDAvKGbIw8`.
Local source/export: `outputs/un-family-review-20261128/` (production snapshot, review-data JSON, Dictionary CSV and Meanings CSV, workbook). Fourteen spellings / seventeen ordinary meanings; twelve new spellings, two existing word identities retained (Unit and Unique). No Un content imported into production.

Reuse existing Latin `un_bound_root_base_family`, meaning One, root-only word `e2059a77-0b70-40b0-a80b-0c8b1f7698cc`; distinguish the unrelated negative prefix un-. Proposed root links cover thirteen spellings / fifteen meanings. Recommend Unit as a whole free base for its two meanings, without inventing a productive -it suffix. Preserve Unique’s existing free-base family alongside any approved root analysis.

The review qualifies -ite and -ique as historical endings, uses `un + ify`, `un + ify (→ ific) + ation`, and `un + i + cell + ular`. All spelling changes have typed transformations. Secondary roots have distinct component IDs; the selected family component is always Un. Do not link corn/horn, son/sound, verse/turn or later/side to their unrelated modern homographs. Greek cycle does not change the Latin origin of the primary Un family.

For multiple-root analyses the Dictionary CSV scalar root-review fields are intentionally blank: that parser accepts exactly one root for dedicated root review. The accompanying Meanings CSV is authoritative for explicit Un family membership and selected root component. Both files are required for an approved import. Native parser verification passed fourteen spellings / seventeen meanings, preserved existing word IDs, distinct part IDs, and all proposed family assignments.

Current Latin lesson supports neither connector parts, multiple roots nor transformations. These reviews do not imply that all Un words are currently lesson-ready. Root and meaning review, dictionary import and compatible lesson-pool publication remain distinct steps. Sources, British IPA, written divisions, stress, dictation and qualified England curriculum guidance are included in the six review tabs. Word-specific ages are editorial suggestions.
