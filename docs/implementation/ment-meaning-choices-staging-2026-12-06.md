# Separate -ment meaning choices — staging

The owner requested **The act of**, **The process of** and **The result of** as selectable -ment meanings in the word editor and workbook. These are added to the shared Dictionary affix catalogue without rewriting existing reviewed word facts, removing older choices or replacing immutable lesson snapshots.

Migration `20261206010000_ment_meaning_choices.sql` was applied to staging only. Applying it twice confirmed idempotency and preservation of existing catalogue rows. Production was not changed. The existing deployed editor reads the catalogue directly; an actual signed-in Chrome check opened payment → Word parts → Affix meaning and verified all three options. No word approval or save button was clicked.

The workbook export route previously omitted the shared affix catalogue for suffix workbooks. Commit `c69e99b8629da4da50606d0bc44be0c114f121f0` connects it for -ment blank and prefilled review exports. It reuses the existing form-dependent validation lists and native importer; other lesson export paths and Active pool exports are unchanged.

## Verification

TypeScript and focused ESLint passed. A real staging DB proof generated a prefilled payment workbook with the shared catalogue, verified its dropdown validation, selected each new gloss, imported it using the native workbook action and reloaded the saved analysis. All three choices survived upload/save/readback. Each test ran under a savepoint and was rolled back; the final reviewed bundle matched its original value. This proof mocked only Next/admin boundaries; it was not an actual browser save. The initial fixture lacked a Yes selection and then levelling fields; both rejected without saving and were completed before the passing run.

Private receipts and fixtures: ignored `outputs/ment-meaning-choices-20261206/` and `.tmp/ment-meaning-choices-20261206/`. No learner attempt or new Finish proof is claimed for this catalogue/export-only change. The earlier complete -ment browser proof is documented in `ment-tables-and-base-transformation-staging-2026-12-06.md`.

## Deployed result

Exact code SHA `c69e99b8629da4da50606d0bc44be0c114f121f0` is READY as Preview deployment `dpl_6A2J26vuojYaAxDzkV7vgVtY7D4q`:
https://scarletts-spells-hhsgpx5l7-leesanderson1992-hashs-projects.vercel.app

Authenticated HTTP downloaded both **blank** and **prefilled review** workbooks from this deployment (HTTP 200). Each file contains the three new choices in its shared -ment list and form-dependent validation on the part meaning cells. `http/summary.json` records both scopes. A separate actual Chrome check signed in to this final Preview and opened payment's affix meaning menu with all three choices visible; its existing parts remained approved. No browser word edits were saved. The editor was left open for the owner.

The Preview uses staging Supabase `qkpjbajicacbrphthibk.supabase.co`, with the AI release hold enabled and no Production alias change. No Production catalogue migration or release was performed. New workbook downloads include the choices; files downloaded before this update retain their earlier lists.
