# Irregular past-tense cluster move

The owner authorised relocating
`D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST` from
`D4_INF_IRREGULAR_INFLECTIONS` to `D4_INF_PAST_TENSE_ED` on 23 December 2026.
The exact microskill key and catalogue ID remain unchanged. Only the current
parent and cluster label change. The migration also updates the parent in
the older mutable `learning_items` queue if matching rows exist; no such
rows currently exist in Production. Current resolver views derive the parent
from the unchanged catalogue identity.

Existing governed assignments, canonical facts, lesson content, activity
selection, scoring, resolver mappings/allocations, pending intake and historical
evidence remain intact. Before the move there are 13 reviewed word/skill
pairs, three resolver mappings with nine events, four current resolution
rows, 40 proficiency calculations, one intake candidate/demand and the active
level-1 allocation of four. No issued assignment currently references this
microskill. All reference-table fingerprints and the current resolver view
are checked before and after the move, with only the view's parent changing.

Staging lacks the catalogue skill. Its exact Production catalogue record and
required parent rows are mirrored only inside a rollback-only transaction.
The actual migration, repeat with zero changes and restoration of original
staging state passed. Production rollback-only rehearsal passed too. Other
inflection skills are fingerprinted and unchanged.

The old and new clusters use the same existing `inflection_transformation`
recipe; this move does not create or alter a lesson and does not apply regular
-ed morphology to irregular forms. The source seed row and focused generator
normalisation preserve the new grouping. The normalizer was checked for this
move, the prior irregular-comparison move and an unchanged irregular-plural
case. That focused check did not parse/regenerate the full source workbook.

This is a database-only taxonomy move. The deployed application remains
`084482b32b8c9564eb6c4710b528335f71ec5055`, with existing provider approval,
policy and scheduler bindings. No new deployment or AI-policy cutover is
needed. Local receipts are in `outputs/irregular-past-cluster-20261223`.


## Production completion

Apply and zero-change retry passed. All reference-table fingerprints remain
identical, including the 13 assignments, three mappings/nine events, 40
proficiency calculations and current levelling/intake records. The four
current resolver rows retain their statuses (three confirmed, one pending)
and now derive `D4_INF_PAST_TENSE_ED` as their parent. No issued lessons or
other inflection microskills changed.

Authenticated Production Lesson review and Bulk assignment return HTTP 200
and place the unchanged microskill key under the requested parent. The safety
monitor passed with zero unrecorded sends; existing application, policy and
scheduler bindings remain unchanged.
