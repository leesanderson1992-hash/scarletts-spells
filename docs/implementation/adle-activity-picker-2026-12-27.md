# ADLE activity preview and owner selection

The owner requested a preview of activities across all microskills so she can
choose activities for lessons. This development-only chooser is at
`/dev/adle/activity-picker`, also linked from `/dev/adle/preview`. It returns
404 when `NODE_ENV=production`; no deployment or activation is part of this work.

## Inventory and authority

The current source audit finds 44 canonical renderer bindings, 24 descriptive
catalogue concepts, 35 historical template metadata records and 14 curriculum
route declarations. The UI combines actual registered modes with shared
catalogue references and specialist activities/presentations: 49 implemented
entries, seven historical compatibility entries and two catalogue-only
concepts. Compatibility/catalogue entries can be inspected but cannot be
selected as new activities. Reading Page is a shared TeachingPages presentation,
not a second teaching engine.

The 315 microskill records were read from Production `micro_skill_catalog` at
2026-12-27T11:20:20.034735+00:00. The snapshot includes active/inactive flags,
names, family/cluster keys, legacy practice routes and allowed template keys.
It includes no learner records or authentic spelling evidence. Microskill
filters combine explicit catalogue associations, route declarations and template
metadata; this is not proof of individual mode eligibility, activation, current
word readiness, published membership or scoring. A skill without a declared
association shows an empty result rather than inferring native support. In
particular the new Plurals route remains unimplemented; All microskills lets
the owner choose reusable activities for its approved plan.

Source files remain authoritative: `activity-catalogue.ts`, the canonical
renderer registry, curriculum-readiness route registry and actual specialist
components. Regenerate the code snapshot with
`npx tsx scripts/adle-activity-picker-inventory.ts`.
The microskill snapshot requires a fresh bounded read-only connector query;
its SQL projection is key/name/cluster/family/practice route/templates and
active/assignable flags from `micro_skill_catalog`, with the audit timestamp.
Do not replace it with historical CSV assumptions.

## Preview and selection behaviour

The chooser reuses real components and existing development lesson previews,
with illustrative fixtures. Some specialist variants need their complete
lesson context; the UI labels these and embeds the corresponding local lesson.
Themed Archery and Discus, ending-sound Balloon Burst, the spelling rocket,
Scrabble, Cleaver variants, Dinner/Detective, root trees, homophone context and
review challenges are included. State controls inspect existing comparison
fixtures; they do not manufacture learner outcome evidence.

Owner selections, scope and notes use the separate browser-local key
`adle:owner-activity-picker:v1`. JSON export is explicitly planning-only and
contains selected concept/mode IDs, names, required content and owner notes.
It neither assigns words nor changes lesson choices, snapshots, scoring,
resolver/intake rows, curriculum activations or rewards. Existing preview
fixtures may use their own disposable browser state/development gateway.
The shared recording lookup uses an authenticated read-only POST; it does not
approve, generate or store recordings. Actual audio quality is not proved by
mounting a sample or clicking a playback control.

## Validation

Focused browser coverage exercises registry coverage, all 315 microskill
options, an actual declared prefix association, empty undeclared Plurals
association, disabled historical/catalogue choices, local save/reload, notes,
JSON export and absence of learner mutations. It mounts every isolated
implemented preview, checks real development lesson URLs, and exercises
incorrect Cover Check input on desktop and mobile. Mobile uses compact table
columns and immediate preview navigation so programmatic scrolling cannot
race the owner's next interaction. The final browser run passes eight tests;
two duplicate mobile inventory checks are intentionally skipped because their
complete inventory runs on desktop. Mobile still separately proves filtering,
save/reload/export, incorrect Cover Check input and viewport fit. Full typecheck
passes with a 6 GB Node heap; focused lint and diff whitespace checks pass.

This is not a new lesson release, a canonical intake migration, or learner
Finish proof. Existing lesson handlers and persistence are unchanged. No
Production/staging database writes, deployments, curriculum publication,
assignment changes, family creation or external messages occurred.
