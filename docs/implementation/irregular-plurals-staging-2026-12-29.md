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

The tested staging application is commit
`b1da2272371d4c386717d0e0cf01a04d7f0919bc`, deployed at
https://scarletts-spells-qult0vnfj-leesanderson1992-hashs-projects.vercel.app.
All 15 targets are published to disposable staging learners only. A fresh real
Chrome run completed all teaching/activity stages, the named Finish action,
reload and stale-tab Finish retry with no browser errors. Verification found
28 attempt events, 12 individual microskill routes, one reflection, six taught
words, five scheduled correct words and one incorrect word still pending.
Snapshots, first answers, progress and rewards do not duplicate on retry.

The native workbook saved all 25 spellings / 27 contexts, including supporting
facts and staged family identities. Pause/reload/Resume, full Active/blank
browser downloads, exact selected word/meaning/fact equality and unchanged
Active reimport passed. Reimport did not create approvals or alter current
metadata, canonical grammar, morphology events or activation currentness.
The actual atomic publisher passed partial 14-word Publish/retry and full
republish/stale-head rejection in a rolled-back transaction. Application and
atomic SQL intake readiness accepted all 15 released pairs and rejected a
child outside the allowlist. Parent-source intake persistence was not exercised
by this preview proof.

Original 14 protected progress/resolver/allocation tables, six outside-scope
Dictionary tables and all 53 other lesson heads/currentness remain unchanged;
only new disposable learner fixtures are excluded from progress comparisons.
Production remains on deployment `dpl_5bV1NfmitPBQKLuvBTJCHVbAS5kB`, application
commit `1ee0fc6d54bb6eaf3855a28646e477318bb05b2d`, verified read-only.
No Production migration, Dictionary write, deployment or cutover was performed.
The owner preview is a separate unattempted fixture opened in Chrome.
Playback controls passed; audible quality has not been independently heard.

After each runtime repair the full proof restarted from teaching with a fresh
disposable learner, preserving earlier fixtures. The session screen/checkpoint
dispatch now includes the irregular adapter. Scrabble permits a complete shorter
form such as mouse → mice with trailing empty slots, while rejecting internal
gaps and retaining existing regular assembly behavior. Focused regressions,
old -ves runtime, cold-start environment isolation, typecheck and lint passed.

Detailed coverage and private receipts are retained in
`outputs/irregular-plurals-staging-20261229/staging-summary.md` and its named
JSON/browser evidence. The full updated staging native workbook is
`outputs/irregular-plurals-staging-20261229/staging-complete-native-workbook.xlsx`.

The first native Publish was atomically rejected because its database closure
comparison omitted canonical number forms and the release-dependency type
constraint lacked the irregular member type. Two additive staging migrations
repair that release boundary. An actual transactional publisher regression
accepts the full 15-word canonical package and rejects an otherwise correctly
hashed package missing the number forms; all test writes roll back. Original
progress tables and 53 unrelated activation heads are unchanged.
