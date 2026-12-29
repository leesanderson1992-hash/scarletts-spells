# Irregular plurals — staging implementation

The owner approved the 15-target roster and all 25 Dictionary spellings / 27
meaning contexts, the seven new noun families, nine family reuses and selected
lesson decisions on 29 December 2026. Production is excluded from this work.
The historical key and UUID are preserved while the staging catalogue parent
moves into D4_INF_PLURALS. Existing progress, allocations and other lessons
must remain intact.

Approved targets: children, feet, mice, teeth, women, people, deer, fish,
species, dice, series, men, geese, sheep and oxen. Use die → dice and the
animal mouse sense. The approved computer mouse meaning and die verb are
supporting/preserved contexts, not additional targets.

The lesson uses the existing plural runtime and standard activities: teaching,
Meet the Words, Bin Sort, singular/plural Match, Scrabble, untimed Archery,
Cover Check, whole-sentence Dictation and scrollable Reflection. All actual
targets enter Scrabble (minimum three with practice). Keep 400 ms right/wrong
Archery feedback, one pass and a correction summary.

Archery masks the indexed token of the selected published plural dictation
context and offers singular+s / selected irregular plural / singular+'s.
Persons is a valid formal plural, so the cue asks for the irregular form and
alternative feedback must not call persons misspelt. Archery selections do not
replace independent Cover/Dictation spelling evidence.

Bin Sort uses bare noun forms with Singular / Plural / Both. Published
meaning-specific Dictionary number forms determine the answer. Both is true
when the reviewed spelling is admitted in both number sets; it is not a
component word list or suffix inference. Dice includes accepted British
singular use. Unchanged forms keep one word/sense identity and one free-base
membership; quantity contexts do not create duplicate spelling credit.

New immutable noun grammar/context approvals are shared Dictionary facts.
Native standard controls review number use, complete singular meaning,
accepted alternative and plural sentence/index. The route stores activity
choices only. Primary approved singular/base sentences remain unchanged;
plural contexts are separately reviewed. Full target and practice snapshots
must include those facts, complete base facts and selected pronunciation.
Both application and atomic SQL admission must require the same reviewed
release and selected word/meaning/context membership.

Owner review artefacts and before images are preserved outside the checkout
under the current visualization directory. Implementation evidence is scoped
to outputs/irregular-plurals-staging-20261229. Other-thread documentation files
are intentionally excluded from this branch's commits.

## Verification status

Implementation in progress. No staging publication, browser Finish proof,
exact-SHA preview or audible-quality claim has been made. Before completion,
prove native upload/partial resume, family creation/reuse, Publish/retry,
unchanged Active import, canonical activity coverage, actual disposable learner
Finish/reload/stale-tab retry and preservation, then show the tested preview.

The first native Publish was atomically rejected because its database closure
comparison omitted canonical number forms and the release-dependency type
constraint lacked the irregular member type. Two additive staging migrations
repair that release boundary. An actual transactional publisher regression
accepts the full 15-word canonical package and rejects an otherwise correctly
hashed package missing the number forms; all test writes roll back. Original
progress tables and 53 unrelated activation heads are unchanged.
