# Regular -s: revised seven-stage lesson plan

Status: owner-selected sequence, with detailed planning proposals for review.
The owner selected Teaching Pages; Singular/Plural Bin Sort; singular-to-plural
matching; a spelling/endings decision with correct plural, 's and es options;
Cover Check; Dictation; Reflection. This replaces the earlier proposed activity
sequence for this lesson. It does not change the approved 25-target roster,
selected meanings, supporting facts, families or exclusions. Production and
staging remain untouched. No workbook, runtime, route or assignment changes
are included in this planning step.

## Lesson size and sequence

Keep the established six-word lesson model. All actual selected targets take
part in Sorting, Matching, Choose Your Spelling, Cover Check and Dictation.
Use their approved complete singular bases; supporting singular cards do not
become lesson targets. Lessons with fewer targets use only their real pairs;
this revised sequence has no Build activity and therefore does not inherit
the previous Build-to-four filler rule.

| Stage | Child-facing task | Existing implementation | Planned work |
| --- | --- | --- | --- |
| 1. Teaching Pages | Explain singular/plural, the scoped -s rule and apostrophe distinction, then meet the selected words. | TeachingPages and the current centred Meet the Words presentation. | Review revised short copy and published canonical examples; retain normal navigation and word/sentence audio distinctions. |
| 2. Singular or plural? | Sort a shuffled mix of all six plural targets and three of their singular partners into Singular and Plural. | BinSort, with configurable title, instructions, bins, feedback and overview. | Compile correct noun-form destinations from selected canonical pairs; shuffle a stable nine-card order for the issued lesson. Supply noun-specific feedback. |
| 3. Match the pair | Connect each complete singular noun to its plural. | MeaningConnectionActivity matching engine. | Add an explicit typed word-pair mode with Singular/Plural headings and separate left/right canonical identities. Keep word-to-definition behaviour as its default. |
| 4. Choose Your Spelling | Check the singular ending and select the plural from three shuffled forms. | Shared MultipleChoice question/feedback/retry engine. | Add a typed plural-choice adapter and optional reusable rocket presentation. Generate correct target, base+'s and base+es choices; use plural-specific prompts and feedback. |
| 5. Cover Check | Study, cover, write and check each plural target. | CoverShutter. | Use approved selected target facts and standard first-attempt/correction handling. |
| 6. Dictation | Hear and write the complete approved sentence for each selected target meaning. | SentenceDictation. | Preserve target position, sentence audio and independent punctuation/target-spelling feedback. |
| 7. Reflection | Review mistakes and a remembering idea, then Finish. | LessonReflection and normal completion infrastructure. | Adapt reflection copy to plural checking; preserve misspelt targets, punctuation, independent attempts and idempotent Finish. |

## 1. Teaching Pages

Recommend three concise authored pages followed by the standard Meet the Words
cards within the Teaching Pages stage. The earlier five-page static proposal
is reference material, not the implemented lesson or an approved final count.

1. **One and more than one.** A singular noun names one; a plural noun names
   more than one. Show a clear countable pair such as cat/cats using approved
   facts. Keep the selected equity stock sense out of one-object counting
   examples; its approved meaning is not “one unit of ownership”.
2. **Check the ending.** For the regular nouns in this lesson, keep the complete
   singular word and add s. Show an open checklist of s, sh, ch, x and z as
   endings to check before using this pattern. An open reminder says that after
   vowel+y, keep y (toy/toys; key/keys). Briefly hear /s/ and /z/ examples without
   making another scored sound activity.
3. **Make a plural.** Use book → books and distinguish books, book's and bookes.
   Child-facing reminder: “An apostrophe does not make this noun plural.”
   Explain that 's can do another job in a sentence; the task here asks for a
   plural noun. Other plural patterns belong in their later lessons.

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

## 4. Choose Your Spelling

Recommendation: reuse **MultipleChoice**, the engine behind Choose Your
Spelling. Its three visible options, immediate feedback and correction retry
fit the requested decision. A rocket can be a presentation choice, but the
current EdRocketChoice wrapper is specifically typed to -ed questions. Do not
pass fake -ed facts into it or copy its grading implementation. Generalise the
presentation separately if the owner chooses the rocket.

Each round:

1. Show the complete approved singular noun, with the ending easy to inspect.
2. Prompt: **“Check the ending. Choose the plural noun.”** Keep the open
   s / sh / ch / x / z checklist visible. For a vowel+y word, retain its y.
3. Show three shuffled options: the exact approved plural, singular+'s and
   singular+es. Examples are books / book's / bookes, cats / cat's / cates,
   keys / key's / keyes, monkeys / monkey's / monkeyes.
4. Use the current correct tick/star and incorrect feedback conventions.
   For an apostrophe choice: “An apostrophe does not make this noun plural.”
   For the es choice: “This word keeps its base and adds s.” Correct feedback
   can reveal the canonical base + s → target relation. Keep first choice and
   correction distinct; persist the option order and answer identities.

Incorrect options are generated task distractors, not Dictionary entries,
approved alternate spellings or new meanings. Reuse the exact approved target
meaning/sentence when a context is shown, with its reviewed target position.
The prompt must explicitly ask for the plural: a form such as monkey's may
otherwise be a grammatical contraction in some sentence contexts.

All current targets use regular s, so the ending checklist is a visible
checking strategy, not evidence that the child can reject all five excluded
ending groups. A separate scored discrimination test would require reviewed
contrast nouns. Contrast nouns, if later approved as supporting examples, must
not become regular-s targets. Do not use the same three-option recipe for es
targets: their correct plural could duplicate the generated base+es choice.

Rocket appearance remains a design decision for this plan; the shared plain
three-choice presentation is the minimal implementation. The owner has chosen
the activity goal/options, not a new game skin or score/reward scheme.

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
| Target/base/practice/examples | Approved 25-target pool and supporting facts available locally; new activity compilers and any contrast-example review outstanding. |
| Lesson decisions/families | Revised seven-stage sequence selected for planning; precise pair-mode/choice presentation and data contracts proposed above. Approved family plan retained. |
| Unchanged import/partial save/resume | Previous local native round-trip/retry passes; actual new-route browser/import proofs outstanding. |
| Partial Publish/retry; rollback/republish | Not performed for revised Plurals. |
| Finish/reload/stale retry/audio | Not performed for revised Plurals. |
| Resolver/levelling/intake migration | Read-only baseline only; no migration or allocation changed. |
| Production | Untouched; no deployment or database mutation. |
| Editorial queue | Review this plan and rocket/plain presentation; then revised teaching/activity preview, precise contrast examples if required, and authorised staging implementation. |

## Implementation evidence inspected

- `components/adle/activities/shared/bin-sort.tsx`: configurable bins and
  feedback; one current draggable card; existing end-of-round group overview.
- `components/adle/morphology/meaning-connection-activity.tsx`: shared matching
  engine, current word/definition identity contract and Meanings column heading.
- `components/adle/activities/shared/multiple-choice.tsx`: reusable question,
  correct/incorrect feedback, retry, selected answer and continuation contract.
- `components/adle/activities/shared/ed-rocket-choice.tsx`: -ed-specific wrapper
  around MultipleChoice; rocket display is distinct from grading.
