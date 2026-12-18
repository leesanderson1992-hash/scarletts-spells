# Irregular comparison cluster move — 18 December 2026

The owner authorised moving `D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS` under `D4_INF_COMPARATIVE_SUPERLATIVE`, including existing assignments, scoring and resolver allocations.

The catalogue row retains its exact ID and micro-skill key. Only its parent and current cluster label change. The migration also updates the parent stored by the older mutable `learning_items` queue if any matching rows exist. Current resolver review rows derive their parent from the catalogue; immutable events and scoring calculations retain their original records.

The source seed row and generator normalisation preserve this current grouping when the historical source workbook is regenerated. Other irregular microskills and the four existing regular comparison microskills are unchanged.

## Verification

Staging does not contain this irregular catalogue skill or its parent cluster rows. The exact Production catalogue records were therefore mirrored inside one rollback-only staging transaction. The real migration, zero-change repeat and restoration of the original staging state passed. No staged catalogue fixture or learner data was left behind.

Production rollback-only rehearsal, apply and zero-change repeat passed. Scoped before/after fingerprints preserve every reference-table record under the unchanged key, including 44 historical proficiency calculations, four reviewed word/skill pairs, two resolver mappings and their six mapping events, two resolution rows and the active level-1 allocation of three. No issued snapshot currently references this microskill. All seven governed Dictionary assignments remain: better, best, worse, worst, more, most and farther.

The live Production browser dropdown now shows “Spell irregular comparison forms” beneath “Comparative and superlative endings” beside the other four microskills. The current application still reports that workbook review is unavailable for this irregular microskill. This is a catalogue move, not activation of an implemented specialist lesson or a completed workbook upload test.

## Next curriculum work

The specialist comparison workbook/compiler currently handles only regular, drop-e, y-to-i and doubling rules. Irregular comparisons need explicit comparison relationships and suitable activities; they must not be treated as invented base-plus-er/est morphology.

Before implementing that route and preparing its editorial workbook, review the meanings and scope for good/better/best, bad/worse/worst, many and much with more/most, and distance forms. Reuse the existing approved farther distance-adverb meaning; consider an additional adjective meaning only for approved adjective examples. More/most are shared spellings across number and amount contexts, not duplicate scheduling families. Preserve all current word assignments while incomplete families remain visible with their specific missing facts.

Local ignored evidence is in `outputs/irregular-comparison-audit-20261218`: catalogue/schema inventory, governed word inventory, all reference-table fingerprints, staging fixture proof, Production dry-run/apply/retry receipts and live browser placement proof. The application deployment remains the previously released `2a9744ed43c5cb4e47e284d9c1495771c726b8cd`; no application deployment, provider policy or scheduler cutover was performed for this database-only move.
