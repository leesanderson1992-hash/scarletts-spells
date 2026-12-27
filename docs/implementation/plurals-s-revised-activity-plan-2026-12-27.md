# Regular -s: revised seven-stage lesson plan

Status: owner-approved seven-stage sequence, including untimed Archery at stage 4. A local working preview has completed browser Finish/reload/stale retry; native publication remains separate.
The owner selected Teaching Pages; Singular/Plural Bin Sort; singular-to-plural
matching; untimed Archery with correct plural, 's and es options;
Cover Check; Dictation; Reflection. This replaces the earlier proposed activity
sequence for this lesson. It does not change the approved 25-target roster,
selected meanings, supporting facts, families or exclusions. Production and
staging remain untouched. The development-only preview implements this sequence without changing live routes, workbook facts or assignments.

## Lesson size and sequence

Keep the established six-word lesson model. All actual selected targets take
part in Sorting, Matching, Untimed Archery, Cover Check and Dictation.
Use their approved complete singular bases; supporting singular cards do not
become lesson targets. Lessons with fewer targets use only their real pairs;
this revised sequence has no Build activity and therefore does not inherit
the previous Build-to-four filler rule.

| Stage | Child-facing task | Existing implementation | Planned work |
| --- | --- | --- | --- |
| 1. Teaching Pages | Explain singular/plural, the scoped -s rule and apostrophe distinction, then meet the selected words. | TeachingPages and the current centred Meet the Words presentation. | Review revised short copy and published canonical examples; retain normal navigation and word/sentence audio distinctions. |
| 2. Singular or plural? | Sort a shuffled mix of all six plural targets and three of their singular partners into Singular and Plural. | BinSort, with configurable title, instructions, bins, feedback and overview. | Compile correct noun-form destinations from selected canonical pairs; shuffle a stable nine-card order for the issued lesson. Supply noun-specific feedback. |
| 3. Match the pair | Connect each complete singular noun to its plural. | MeaningConnectionActivity matching engine. | Add an explicit typed word-pair mode with Singular/Plural headings and separate left/right canonical identities. Keep word-to-definition behaviour as its default. |
| 4. Untimed Archery | Check the singular ending and shoot the plural from three shuffled forms. | BalloonPop’s existing untimed Archery and durable round checkpoint mode. | Compile approved plural/base facts into three choices; preserve first-round answers and return misses in a separate correction round. |
| 5. Cover Check | Study, cover, write and check each plural target. | CoverShutter. | Use approved selected target facts and standard first-attempt/correction handling. |
| 6. Dictation | Hear and write the complete approved sentence for each selected target meaning. | SentenceDictation. | Preserve target position, sentence audio and independent punctuation/target-spelling feedback. |
| 7. Reflection | Review mistakes and a remembering idea, then Finish. | LessonReflection and normal completion infrastructure. | Adapt reflection copy to plural checking; preserve misspelt targets, punctuation, independent attempts and idempotent Finish. |

## 1. Teaching Pages

The owner supplied four replacement reading slides on 27 December and asked
for every activity to be above the fold. The preview opts into the existing
`four_reading_pages_v1` policy, followed by one combined page of centred Meet the Words cards, matching regular -ed.

1. **What is a plural?** “The great multiplication invasion!” introduces one
   dragon and multiple dragons, with goblins, aliens and monsters in a compact
   singular/plural table.
2. **The power of S!** Preserve the complete word and add s: robot, banana,
   pirate and unicorn. Show compact equations and an open golden-rule box.
3. **The sneaky sound switch.** Hissing /s/ (cats, books, cups, bats) and buzzing
   /z/ (dogs, pens, frogs, drums), with the owner's snake/bee links and an open
   reminder that both are spelt -s in these examples. A visible animal fallback
   remains while remote images load or if unavailable; no images are downloaded.
4. **Know when to stop!** Check s/ss/sh/ch/x/z, y, f/fe and o; mouse → mice
   previews later rules. Preserve the supplied mantra. An explicit vowel+y
   reminder uses toy/toys, key/keys and monkey/monkeys, so “check” does not imply
   every listed ending changes its base.

These new illustrative spellings are owner-authored draft teaching copy, not
new canonical approvals or target assignments. The selected target roster and
workbook facts remain unchanged. Missing supporting example facts must be
reviewed and published before native runtime integration; see the current
working-preview document for the read-only audit counts.

The five-ending check is a scoped teaching aid, not an unrestricted Dictionary
allocation rule: consonant+y, f/fe, some o endings, irregular plurals and ch
pronunciation exceptions require their own reviewed applicability. The current
25-word regular-s roster already satisfies its approved route pattern. Do not
use “anything except these five endings” to admit arbitrary new nouns.

## 2. Bin Sort

Bins: **Singular — one** and **Plural — more than one**. Reuse the existing
one-card-at-a-time drag-or-tap presentation, with a jumbled card order. Display
the completed groups at the end. The owner can review whether a simultaneous
tray is wanted later; a tray is not currently how BinSort renders.

For a six-target lesson, compile all six target cards and three distinct
singular cards drawn from their selected approved bases. Rotate the supporting
singular choices between newly issued lessons; preserve the issued order and
card identity through reload/retry. With fewer than three actual targets, use
at most one distinct singular filler per actual target. Do not always alternate singular/plural or
put all plurals together. There are no misleading scoring points for dragging
an unassigned support; it is guided grammar practice, not independent target
spelling production.

Illustrative subset from the already approved roster:
books, cats, dogs, keys, monkeys, toys; supporting singular fillers book, cat,
toy. This is a planning example, not a newly issued or fixed scheduled lesson.
Stock/stocks keeps its selected equity context. Do not use uncountable stock
as a “one object” sorting filler or substitute its supplies meaning.

## 3. Singular-to-plural matching

Show six singular forms on the left and six plural forms on the right; shuffle
the columns independently. Example pairs: book/books, cat/cats, dog/dogs,
key/keys, monkey/monkeys, toy/toys. Keep complete predecessors for longer words:
descendant/descendants and immigrant/immigrants. Preserve their deeper parts
in Dictionary and Meet the Words; do not show descend or migrant as the
singular partner of those plurals.

The current engine is word-to-definition: its right heading says Meanings and
its payload calls the right-hand text definition. A plain substitution of a
plural spelling into a canonical definition would be wrong. Plan a typed
word-pair mode that accepts separate base and target word/sense identities,
display strings and stable pair IDs. Reuse matching lines, selection, feedback,
keyboard interaction and completion; keep existing meaning modes unchanged.
Use the selected equity forms of stock/stocks, without converting this into
a quantity transformation of the definition “ownership”.

## 4. Untimed Archery — owner approved

Use the existing untimed Archery renderer, including aiming, arrow flight,
correct/incorrect feedback and restorable round checkpoints. There is no timer.
The owner selected this presentation; the earlier rocket/plain-choice proposal
is superseded.

Each round shows the complete singular noun and asks: **“Check the ending and
shoot the plural noun.”** An open reminder keeps s / sh / ch / x / z visible.
For the regular nouns in this lesson, keep the whole base and add s.

Three choices are compiled from the approved facts: the exact selected plural,
singular+'s and singular+es. Examples: books / book's / bookes; keys / key's /
keyes. Their order is shuffled and kept with the preview run. Incorrect forms
are task distractors, not Dictionary facts or alternative approved spellings.

The existing game records one first answer per round. After the round, any
missed words return in a correction round. Preserve first-round results rather
than replacing them with correction success. All words must be corrected before
continuing to Cover Check. Feedback explains that an apostrophe does not make
this noun plural and the regular noun keeps its base and adds s. The explicit
plural prompt avoids treating a grammatical contraction as the requested answer.

The current roster contains only regular-s nouns. This is an endings-check
strategy, not proof that the child can reject all five excluded ending groups.
A separate contrast test needs reviewed supporting examples, not automatic
regular-s target assignments. Do not reuse this exact choice recipe for es
words, where the correct spelling could duplicate base+es.

## Data and scoring contracts

- Keep the 25 approved targets, their selected noun meanings, singular bases,
  families and route exclusions. The chat selection changes lesson activities,
  not roster or resolver/intake authority.
- Dictionary remains the source for all target/base meanings, spellings,
  pronunciation/stress/divisions, canonical parts, sentences and target
  positions. Route data stores activity decisions and typed generated tasks.
- Bin labels, pair answers and correct choices must compile from the selected
  canonical relationship, not final-s text detection. Singular nouns can end
  in s in other lessons, so a generic endsWith('s') classifier is forbidden.
- Sorting, pairing and multiple choice are guided recognition/grammar work.
  They do not become independent cold spelling evidence or extra distinct-word
  levelling credit. Preserve the existing route/evidence policy and original
  independent Cover/Dictation responses, with punctuation scored separately.
- All six targets take part in relevant stages. Three singular fillers remain
  support contexts, without target intake items or additional reward credit.
- Record the selected choices, immutable task order, per-item first responses,
  corrections and checkpoints under stable activity/word/meaning IDs. Preserve
  existing assignments, snapshots, family and resolver identities/history.

## Required staging proof after design approval

1. Reuse ready words independently; keep precise blockers for unready targets,
   bases, new families, example facts or selected meanings. The current local
   workbook is not a native runtime release.
2. Update the workbook/Bulk review/individual controls to the reviewed activity
   decisions. Prove same-upload supporting approvals and the actual native
   importer/publisher, including new word, inherited meaning and unchanged
   Active reimport; partial save/resume, partial Publish/retry and rollback.
3. Compile actual target and supporting cards, all six pairs and all six
   three-choice rounds, including uniquely distinct distractors, vowel+y,
   longer bases, lock keys, equity stocks and ancestry descendants. No manually
   coded word answers. Keep matching's existing definition modes unchanged.
4. Exercise correct and incorrect sorting/matches/choices with pointer and
   keyboard, then Cover/Dictation and a fresh disposable London-date learner
   Finish. Reload/stale retry must preserve first attempts, order and progress
   without duplicate scores/reflections/rewards. Test playback and obtain actual
   listening review. Preserve other test progress.
5. Align scheduler, runtime and atomic SQL admission for this exact route,
   selected meaning and published membership. Preserve source/resolver IDs,
   exclusions, in-flight history and distinct-word levelling. Exact-SHA staging
   preview follows. Production needs its later separate release authority.

## Coverage at this planning checkpoint

| Area | Current state |
| --- | --- |
| Canonical workbook | Prior approved facts retained locally; this revised activity plan has not yet been written into native lesson decisions. |
| Target/base/practice/examples | All 25 approved targets compile into local preview tasks; native published compilation and any contrast-example review remain outstanding. |
| Lesson decisions/families | Seven stages and untimed Archery approved and implemented locally. Typed pair mode and task compilation are working; approved family plan retained. |
| Unchanged import/partial save/resume | Previous local native round-trip/retry passes; actual new-route browser/import proofs outstanding. |
| Partial Publish/retry; rollback/republish | Not performed for revised Plurals. |
| Finish/reload/stale retry/audio | Actual local browser proof passes on desktop/mobile, including longer words on desktop. Native staging DB/auth proof and human listening remain outstanding. |
| Resolver/levelling/intake migration | Read-only baseline only; no migration or allocation changed. |
| Production | Untouched; no deployment or database mutation. |
| Editorial queue | Review and listen to the working preview; then authorised native/runtime staging integration and proof. |

## Implementation evidence inspected

- `components/adle/activities/shared/bin-sort.tsx`: configurable bins and
  feedback; one current draggable card; existing end-of-round group overview.
- `components/adle/morphology/meaning-connection-activity.tsx`: shared matching
  engine, current word/definition identity contract and Meanings column heading.
- `components/adle/activities/shared/multiple-choice.tsx`: reusable question,
  correct/incorrect feedback, retry, selected answer and continuation contract.
- `components/adle/activities/restorable-untimed-archery.tsx`: existing untimed game with durable round order/answers and optional checkpoints; reused without changing its grading.

Working-preview implementation and precise proof boundaries: [plurals-s-working-preview-2026-12-27.md](plurals-s-working-preview-2026-12-27.md).

## Viewport requirement — owner addition, 27 December

Keep the reading content, game choices, feedback, input and next action visible
without page or activity scrolling at the tested desktop and mobile viewports.
Use compact spacing and responsive columns rather than scaling the whole page
or clipping its contents. Matching retains two columns on narrow screens.
The owner's later correction takes precedence: Meet the Words and Reflection
are each one page, matching regular -ed. Use the shared combined word-card
overview (three columns on desktop) and the normal continuous Reflection with
all mistakes, sentence feedback and the response. Keep Finish visible below the
scrollable Reflection content. On narrow screens the combined overview and
long Reflection content may scroll within their panels, as in the reference;
do not paginate, clip or remove facts. The lesson fills the whole window and
preview settings float over it instead of taking up a header row.

## Reading-card and Reflection presentation correction

Pages 1–4 use a cream text container with a coloured border band. Reflection
keeps its sections in a single vertical flow at every width, as requested after
the owner reviewed the desktop columns. The full-window lesson, combined Meet
the Words page remain. The owner explicitly removed the above-the-fold
requirement for Reflection: use normal vertical scrolling, with Finish at the end. Long Reflection content scrolls
within the same page rather than becoming columns or separate review pages.

## Compact reading copy

The owner subsequently removed the visible titles from pages 1–4 and requested
smaller text to fit above the fold. Keep the cream cards/bands and all teaching
content, apart from the main titles and decorative subtitle. Functional labels
within the material remain. This request affects the reading pages only;
Reflection remains vertically scrollable.

## Approved final reading layout: Centred

The owner selected the **Centred** titled mockup for implementation. Restore
all four titles and the first page's multiplication subtitle. Use its pink
centred reading card, white noun-number labels, lilac/mint example boxes and
gold tips, with responsive compact spacing so the complete pages remain above
the fold. This replaces the earlier title-free/cream-card styling choice only.
Keep the combined Meet the Words page and scrollable vertical Reflection.

## Archery guidance in ADIE's panel

The owner accepted Bin Sort and moved the static Archery advice into ADIE's
side panel: “Check the ending: s · sh · ch · x · z”, followed by the complete-
base/add-s rule and the apostrophe reminder. Read it through the existing Hear
Adie path. Remove the duplicated game-area box. Keep correction-round guidance
in the same panel and preserve first choices, replay and normal teaching-page
reread/return behaviour. No change to Bin Sort, targets or scoring.

## Full Archery background

Use the existing Archery landscape across the entire Archery scene. Keep the
inner workspace/arena transparent so there is one continuous background, with
ADIE and controls visible above it. Preserve current untimed rounds, correction
and scoring behaviour. Apply this presentation only to Archery.

## Archery feedback behaviour

Show the shared Correct/Not quite popup as an opaque centred panel in front of
the boards and bow. After a saved correct response, show feedback for 700ms and
automatically advance. Keep the longer 3500ms incorrect explanation and the
separate correction round. Do not advance before persistence, change first
responses or alter timing in other lesson consumers.
