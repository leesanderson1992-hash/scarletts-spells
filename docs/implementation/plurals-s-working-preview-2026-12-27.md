# Regular -s: working local lesson preview

Owner authority: use untimed Archery for stage 4; update the plan and build a
working preview of the full regular-s lesson; keep Production untouched.

URL: `/dev/adle/plurals-s`, linked from `/dev/adle/preview`. The route returns
404 in Production. No deployment, DB mutation, new family, resolver allocation,
assignment, native publication or learner reward is included.

## Implemented flow

1. Four owner-authored Teaching Pages, followed by one combined page of version-3 centred Meet the Words cards.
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
7. Standard Reflection with all misspelt targets, sentence differences and the
   response together on one page, followed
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

## Owner slide revision and viewport proof — 27 December

The four replacement pages use the owner's multiplication story, plural table,
four +s equations, hissing/buzzing sound groups, ending checklist and mantra.
A vowel+y exception reminder keeps the checklist accurate for approved targets.
The existing four-reading-page opt-in is used; no global page-count guard changes.
Static authored teaching copy is explicitly distinct from canonical activity data.

A scoped, read-only Production Dictionary audit at 14:07:38 UTC checked 34
spellings and found 15 entries, eight structured sense sets and 19 absent
spellings. Banana/bananas are already approved in the local workbook, so 17
additional supporting spellings remain absent beyond that approval:
dragon, dragons, goblin, goblins, alien, aliens, monster, monsters, robots,
pirate, pirates, unicorns, cups, bats, pens, frogs and drums. Existing single
forms also require selected noun-sense/parts readiness review. Mouse/mice are
explanatory irregular examples only. None is assigned by this change.
The private-free scoped receipt is retained in
`outputs/plurals-s-owner-slides-20261227/dictionary-audit.json`.

The preview fills the dynamic viewport, with compact mobile guide and activity
spacing, two-column matching and bounded Archery arena. The shared Reflection
adds an optional `reviewOnly` presentation; default callers retain their response
and Finish behaviour. The local preview uses one review per page, saves that
page index, and keeps all first-attempt data and punctuation feedback unchanged.
No words, feedback or controls are clipped to achieve the fit. Browser zoom and
very short heights retain an accessible scrolling fallback.

Remote snake/bee illustrations use the supplied URLs directly, with visible
animal fallbacks during loading/failure. This does not claim permanent asset
availability or add canonical word audio. Playback still needs actual listening.

Checked Dictation uses the standard comparison's full attempted/correct sentence
and hides only its duplicate read-only textarea and label. Sentence playback,
target-spelling feedback, aligned token feedback, punctuation guidance and
Continue remain visible. Cover Check uses a smaller stage inset and responsive
word size for the longer approved targets. The viewport assertions inspect both
vertical and horizontal overflow, including checked/incorrect feedback and the
completed Sort/Match screens; expanded parent settings are outside this test.

Final revision verification: seven preview tests pass, with one intentional
mobile duplicate of the one-word stocks test skipped. Both default and longer
six-word sets complete actual browser Finish/reload/stale retry on desktop
1440×900 and mobile 390×844, with vertical/horizontal viewport assertions on
reading/Meet cards, Sort/Match completion, Archery, Cover/Dictation checked
feedback and every Reflection page. Compiler checks cover all 25 targets.
Five existing shared Reflection regressions pass. Typecheck, focused lint and
diff whitespace checks pass. The final browser evidence is preserved under
`outputs/plurals-s-owner-slides-20261227/final-proof`; earlier failed viewport
iterations are retained separately, including the repaired long-word Cover and
Reflection cases. No deployment or staging/Production mutation was performed.

## Single-page correction — owner request, 27 December

The owner asked to fill the window and use regular -ed as the layout reference.
Inspected `lib/adle/ing/lesson.ts`, `ing-guided-lesson.tsx` and the shared
TeachingPages/Reflection styles: regular -ed uses a combined six-word overview
and the normal continuous Reflection, not one-word or issue-by-issue pages.
This request supersedes the earlier paginated preview and its viewport choices.

The scene now occupies the complete viewport, with preview settings in a small
floating control rather than a separate row. Meet the Words uses one combined
page, with all selected definitions, complete parts and audio controls retained.
Reflection uses the standard component with all spelling/sentence feedback and
one response, with Finish at the end of the scrollable flow. Reflection uses one vertical flow for its sections at every screen width,
with natural internal scrolling within this single page. The experimental `reviewOnly` prop
has been removed from the shared Reflection; existing lessons keep their normal
behaviour. Old browser-local `reflectionPage` metadata is ignored, not migrated
or used to delete saved answers. Existing runs/first attempts remain intact.

The revised browser proof asserts the scene starts at (0,0), fills the window,
contains all selected word cards on the same Meet page, has one Reflection with
both mistake and punctuation feedback, and completes the normal scrolled Finish/reload/stale
retry. Internal overview scrolling is permitted for the combined mobile page;
other activity viewport assertions remain in force. Production is untouched.

Single-page revision verification: seven tests pass (one intentional duplicate
mobile stocks case skipped), including both six-word sets through actual
Finish/reload/stale retry on desktop and mobile. All selected cards are on one
Meet page, all Reflection feedback and the response are on one page, and Finish
remains inside the viewport. Five existing shared Reflection regressions pass.
Typecheck, focused lint and diff checks pass. Final screenshots and traces are
under `outputs/plurals-s-single-page-20261227/final-proof`; the earlier failed
mobile scroll-containment proof remains in `proof-1`. No deployment or database
mutation occurred, and the local development server remains available.

## Cream reading cards and vertical Reflection — owner correction

The owner requested a creamy text box with a surrounding coloured band on
reading pages 1–4 and questioned the desktop Reflection columns. The columns
had been added to fit the three sections above the fold; that was an adaptation
beyond the regular -ed reference. They are removed. The owner then explicitly clarified that Reflection does
not need to fit above the fold. Reflection now uses the normal shared vertically
stacked, scrollable presentation, with mistakes, sentence feedback, the response
and Finish in one flow. The preview-specific sizing, column and pinned-Finish
styles have been removed. No new pages are introduced.

All four authored reading pages use warm cream (#fff8e7), a pink surrounding
border band and a stronger left band. Their wording, tables, examples and
activity facts are unchanged. Tests check the cream treatment, vertical section
alignment, viewport controls and full Finish/reload/stale retry.

The final Reflection clarification takes precedence over the previous fixed
Finish description: Finish appears at the end of the scrollable Reflection,
using the existing shared component and layout. Other activity viewport checks
remain. Browser tests allow Reflection's normal vertical scroll, check all three
sections align in one column, scroll to Finish and verify completion/reload/retry.

Final cream/scroll revision proof: seven tests pass and one duplicate mobile
one-word case is intentionally skipped. Desktop and mobile both complete the
default and longer-word lessons through actual scrolled Finish, reload and
stale-tab retry. All four reading pages retain their viewport fit with cream
containers and coloured bands. Reflection sections are checked in one vertical
flow; normal Reflection scrolling is explicitly allowed. Typecheck, focused
lint and diff checks pass. Final evidence is preserved under
`outputs/plurals-s-cream-vertical-20261227/final-proof`; the earlier run during
the presentation/scroll clarification remains separately under `proof-1`.
No deployment, database mutation, assignment or workbook-fact change occurred.

## Title-free compact reading pages — owner request

Removed the visible slide titles from pages 1–4, including the decorative
multiplication subtitle, while retaining accessible page names and functional
labels inside teaching content (such as the two sound labels). Reduced reading
body copy to 15px on desktop and 13px on mobile, with smaller example equations
and sound words. Cream containers and coloured bands remain. Reflection keeps
its normal vertical scrolling and Finish at the end; its layout is unchanged.

All four pages fit without horizontal or vertical scrolling at 1280×720,
1024×768 and 390×844, with the next control visible. The twelve viewport receipts
and screenshots are retained under `outputs/plurals-s-compact-reading-20261227/`.
The existing full-lesson proof is rerun from the beginning through Finish/reload/
stale retry on desktop and mobile for the reading change; compiler checks still
cover all 25 targets. No Dictionary facts or workbook selections change.

Compact-reading verification: four focused tests pass, covering all-target
compilation and fresh default six-word desktop/mobile Finish, reload and stale
retry. The existing larger-word content and other activity contracts are
unchanged. The twelve reading viewport checks pass with zero overflow and no
visible main titles; typecheck, focused lint and diff checks pass. Full browser
receipts are under `outputs/plurals-s-compact-reading-20261227/finish-proof`.
Production and staging are untouched.

## Owner-selected Centred layout — implementation

After comparing the titled mockups, the owner selected **Centred** and asked to
implement it. This supersedes the earlier title-free cream-card presentation.
The four main titles and the multiplication subtitle are restored. Reading
pages use the approved pink card (#ffe2ef) with pink surround/left band,
white singular/plural labels, lilac examples/table headers (#ede3ff), mint
comparison panels (#dbf7ef) and gold tips (#fff1c9). These are the existing
light ADLE text-box colours used by the approved mockup.

Cards remain centred, use a two-column equation grid including mobile, and use
compact titles/text/spacing in shorter windows. Sound illustrations retain the
existing supplied URLs and animal fallback, within smaller display bounds.
All word-specific teaching copy, selected target facts, supporting meanings,
workbook selections, activity sequence and scoring remain unchanged. Meet the
Words stays combined on one page; Reflection stays in its normal vertical,
scrollable flow with Finish at the end.

The actual lesson, rather than only the mockup, passes all sixteen reading
viewport checks at 1280×720, 1024×720, 1280×600 and 390×844: restored titles,
zero horizontal/vertical overflow and visible Next controls. Screenshots and
scoped receipts are under `outputs/plurals-s-centred-20261227/`.
No staging or Production mutation or deployment is included.

Centred-layout completion verification: all four focused tests pass, including
all-25-target compilation and fresh default desktop/mobile lessons through
actual Finish, reload and stale-tab retry. Reflection remains one vertically
scrollable page, first attempts remain independent, and the request observer
finds no learner-result mutation calls. Typecheck, focused lint and diff checks
pass. Full lesson evidence is retained under
`outputs/plurals-s-centred-20261227/finish-proof`. Production is untouched.

## Archery rule advice moved to ADIE — owner request

The owner accepted Bin Sort and asked to move the Archery rule box into ADIE's
side panel as spoken advice. The game-area box is removed. ADIE's cue reads
“Check the ending: s · sh · ch · x · z”; her bubble contains the complete-base
and apostrophe reminders. The existing Hear Adie control reads all three lines
through the established device-voice narration path, spelling the ending
letters explicitly in the narration string. Correction-round advice also stays
in ADIE's panel, with first choices preserved.

FirstImpressionConfiguredActivity adds an optional typed `guide` value (cue,
display copy, narration). The active activity owns that copy. Callers without it
retain their existing guide behaviour. Reopening teaching pages uses their
normal guide, and returning to Archery restores its advice. No separate guide
component, new speech vendor, audio generation, canonical fact or scoring rule
is introduced. Bin Sort code and content are unchanged.

Four focused tests pass, covering all-target compilation and fresh desktop/
mobile lessons through actual Finish/reload/stale retry. They verify advice in
ADIE's panel, absence of the workspace box, reread/return, correction advice,
and the exact complete narration sent to the native speech engine with en-GB
and the existing guide rate. The speech spy forwards calls to the real engine;
this verifies playback wiring, not independent audible-quality listening.
Native rate is float32, so its comparison uses a small numeric tolerance; the
initial exact-float assertion failure is preserved separately. Final browser
screenshots and receipts are in
`outputs/plurals-s-adie-archery-20261227/finish-proof-2`.
Typecheck, focused lint and diff checks pass. Production remains untouched.

## Full Archery landscape — owner request

The Archery landscape now covers the whole activity scene rather than a small
framed arena. The scene paints the existing Apollo meadow asset once; workspace
and arena surfaces are transparent, and the arena no longer has its own border,
rounded frame or maximum height. Targets use the available activity width and
height. ADIE's panel, progress, advice/narration and controls remain layered over
the scene. The heading and round-completion card keep readable contrast.
All changes are scoped to `.plurals-archery`; other stages, Bin Sort, target
facts, scoring and progress are unchanged. No database mutation or deployment
is included.

Full-background verification: four focused tests pass, including all-target
compilation and fresh desktop/mobile lessons through actual Finish, reload and
stale-tab retry. Existing viewport, advice speech, correction and score checks
remain active. Full-scene screenshots are retained under
`outputs/plurals-s-full-archery-20261227/finish-proof`. Typecheck and diff checks
pass. Production is untouched.

## Archery feedback visibility and quick advance — owner repair

The owner reported Correct feedback behind the boards and requested faster
advance. The Plurals Archery consumer had inherited popup positioning without
the Greek-root scene's complete popup skin/stacking rules. The local game now
creates a containing stacking context and paints an opaque, centred feedback
panel above target boards and the bow. Both correct and incorrect feedback stay
visible in front; this is scoped to Plurals Archery.

BalloonPopProps adds optional `correctFeedbackMs` for resumable untimed Archery.
Plurals supplies 700ms; other callers retain the 1800ms default. Incorrect
feedback remains 3500ms. The existing checkpoint gate still prevents advance
until the answer is saved; first attempts, correction rounds and score/reward
semantics are unchanged. No legacy/timed Balloon Pop timing changes.

The full browser proof checks the actual topmost element at the popup centre
for every response, rather than only checking that a hidden-behind popup exists.
It also verifies correct feedback clears and the round automatically advances
within 1200ms, and proceeds through the original incorrect/reload/correction,
Cover, Dictation and Finish/reload/stale-retry journey. The successful-feedback
screenshot captures the fixed layering over the boards.

Feedback-repair verification: all four focused tests pass. Desktop and mobile
both verify the popup is topmost on real responses, correct rounds advance
quickly without another click, and the lesson completes Finish/reload/stale
retry with its original score/first-response checks. Evidence, including the
correct-feedback screenshots, is retained under
`outputs/plurals-s-archery-feedback-20261227/finish-proof`.
Typecheck, focused lint and diff checks pass. Production remains untouched.
