# Regular -s: working local lesson preview

Owner authority: use untimed Archery for stage 4; update the plan and build a
working preview of the full regular-s lesson; keep Production untouched.

URL: `/dev/adle/plurals-s`, linked from `/dev/adle/preview`. The route returns
404 in Production. No deployment, DB mutation, new family, resolver allocation,
assignment, native publication or learner reward is included.

## Implemented flow

1. Three Teaching Pages, followed by version-3 centred Meet the Words cards.
2. Singular/Plural Bin Sort: all selected plural targets and three reviewed
   countable singular supports in a stable shuffled sequence, with overview.
3. Singular-to-plural matching, with independently ordered columns and separate
   singular/plural word and sense identities.
4. Existing untimed Archery: correct plural, base+'s and base+es choices.
   Incorrect first answers return in a separate correction round. The original
   guided score is preserved; all words must be corrected before Cover Check.
5. Standard Cover Check with independent first spelling attempts and word audio.
6. Standard whole-sentence Dictation with the exact approved sentence and target
   position; punctuation feedback stays separate from target spelling credit.
7. Standard Reflection with misspelt targets and sentence differences, followed
   by idempotent local Finish and a clearly labelled preview completion screen.

All 25 approved targets can be selected in the collapsed preview settings,
one to six per run. The default has books, cats, dogs, keys, monkeys and toys.
Starting another run preserves old run records; no unrelated test progress is
reset. Supporting singular cards are guided grammar practice, not assignments.
Stock is excluded from one-object singular filler cards; its approved finance
context is retained in word pairing, Archery, Cover and Dictation.

## Facts and compilation

`scripts/adle-plurals-preview-content.cjs` reads the approved native workbook
build input and existing reviewed base bundles. It validates selected senses,
canonical morphology, spelling relationships, sentences and target positions,
then generates the development-only content snapshot. No word answers are
manually embedded in activity code. Existing Dictionary IDs are preserved;
missing entries have explicit `preview-draft:` word identities, not invented
Production UUIDs. The workbook SHA256 and local-only authority are recorded.

`compileLesson` builds all cards, pairs, distractors, correct choices, teaching
bindings and sentence tasks from those facts. It validates one-to-six distinct
targets, complete base+ s spelling, excluded endings, complete spelling surfaces,
pronunciation presence and three distinct Archery choices. Longer bases and
deeper analysis remain distinct: descendant is the predecessor of descendants;
immigrant is the predecessor of immigrants. Meet the Words keeps the approved
target parts. Incorrect 's/es forms are task distractors, not Dictionary facts.

This content is approved local workbook material, not an immutable published
curriculum release. The production-native importer/publisher, route activation,
canonical intake/admission SQL and scheduler integration remain separate work.

## Shared component changes

BinSort adds optional typed restore/progress props for placements, first
choices and misses. Default existing callers retain their previous flow.

The existing matching renderer now uses one private display-card engine.
MeaningConnectionActivity keeps its public word-to-definition API, headings,
default ordering, callbacks and behaviour. WordPairConnectionActivity supplies
typed singular/plural identities, word-pair headings and plural-specific feedback.
No plural spelling is stored as a Dictionary definition, and no second matching
engine is copied. The new preview uses the existing FirstImpressionLesson,
Archery, Cover, Dictation and Reflection components.

## Browser-local persistence

All progress uses `adle:plurals-s:owner-preview:v1:` keys with unique run IDs,
the selected target IDs, workbook fingerprint and current London practice date.
The preview saves card order, first sort choices/misses, connected pairs/misses,
Archery round order/answers and correction passes, cover drafts/first attempts,
sentence drafts/first attempts and reflection. First answers are preserved.
Archery refuses older/reordered checkpoints that would replace recorded answers.

Finish re-reads the current run, requires complete activity evidence and
reflection, rejects future practice dates, and uses a browser lock where
available. An already finished run returns its existing record without another
write or counter increment. Stale-tab callbacks cannot overwrite a finished
run. `finishCount=1` is a local preview receipt, not a learner ledger/reward.

## Proof and limits

The full browser proof has completed the default six-word lesson on desktop
and mobile and a second desktop lesson with descendants, immigrants,
ingredients, stocks, bananas and instruments. Each includes an incorrect sort,
incorrect match, incorrect Archery answer followed by correction, incorrect
Cover attempt, and sentence capital/full-stop omissions with correct target
spelling. It reloads during Sort, Match, Archery, Cover and Dictation, then
uses the named Finish action, reload and stale-tab Finish retry. Persisted
records remain identical after the retries, with one completion and original
first responses. Five tests pass; one duplicate longer-word mobile case is
intentionally skipped. Pure compiler checks cover all 25 targets and a valid
completion followed by idempotent retry and future-date rejection.

A bounded follow-up checks smaller lessons: the singular support count is
at most the actual target count, capped at three. The compiler checks and an
actual one-word equity stocks lesson pass Finish/reload/stale retry; a countable
support replaces uncountable stock in Bin Sort. That run's screenshots and
trace are retained under outputs/plurals-s-local-preview-20261227/short-lesson-proof.

Existing shared meaning/sorting regressions pass seven tests, with seven
intentional project-specific skips. The reduced-motion assertion now observes
the actual 220ms feedback DOM commit, avoiding an observer race under load;
its required reduced-motion flag, Correct text, absence of sparkles and automatic
overview are still asserted. No production game timing was changed. The earlier
failure evidence is archived separately. Full typecheck passes with a 3 GB Node
heap; focused lint and diff whitespace checks pass.

Word and sentence playback controls are exercised. Unauthenticated local
recording lookups may fall back to device speech. Actual audible British
pronunciation quality has not been independently heard and needs owner review.
Read-only recording-lookup POSTs are the only non-GET requests in the preview
proof; there are no learner-result mutation requests.

This is actual local browser interaction, not a screenshot-only proposal or a
staging DB/auth proof. Native upload/partial save/Publish/rollback, exact-SHA
staging deployment and live admission/scoring/Finish persistence are unproved
for Plurals. Production is untouched.
