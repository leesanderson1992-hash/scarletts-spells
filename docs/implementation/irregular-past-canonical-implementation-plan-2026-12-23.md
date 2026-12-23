# Irregular past tense: canonical ADLE implementation plan

Status: approved lesson concept; implementation and editorial review plan. This step records the plan only; no application, schema, assignment or Production changes have been made. The next deliverable is the scoped word/canonical audit and proposed roster, followed by the established owner approvals and workbook workflow. Plan prepared from main a057777471df0ce3815a650895f9aff45b324e8b.

## 1. Verified baseline and constraints

Keep the exact skill `D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST`, catalogue ID and parent `D4_INF_PAST_TENSE_ED`. The preceding taxonomy move is complete. There are 13 governed spellings: blew, bought, brought, caught, flew, found, gave, grew, heard, kept, knew, was and were. Preserve all assignments, withdrawals, resolver IDs/provenance, intake, scoring and history. The relocation audit records three resolver mappings, nine events, 40 proficiency calculations, one intake candidate/demand and the existing level allocation of four.

A fresh scoped read found reviewed multi-sense bundles for blew, heard and were. The other ten have no current structured bundle returned by the native exporter. They are existing Dictionary words, not ten missing Dictionary entries. Reuse matching legacy approvals and distinguish structural conversion from genuinely missing facts. A structured bundle alone does not establish full lesson readiness. Supporting bases and selected meanings still require the detailed audit.

There is no published specialist activation head for this skill. `lib/adle/word-lab/recipe-registry.ts` contains a candidate inflection recipe in a dark registry, with fixture activities; it is not evidence of a published, functional lesson. The current -ed workbook union and `IngMicroSkill` contract exclude this key. The ending validator requires base/stem + ed, and `wordEnding()` defaults unknown skills to ing. Do not put the irregular key into those paths without an explicit whole-form contract.

Use the approved six-word concept and existing ADLE shell, branding, sidebar, audio/mute controls, reduced-motion support, checkpointing and standard reflection. No production writes or deployment during implementation/staging without a later concrete Production release approval.

## 2. Pedagogy and lesson contract

Objective: choose and independently spell the appropriate simple-past form in context, distinguishing regular -ed forms from irregular forms and recognising useful recurring patterns. Patterns are memory aids for reviewed pairs, not universal conversion algorithms or new scored microskills. Past participles are outside this lesson's teaching scope.

Proposed route identity, subject to the route integration check: `irregular_past_word_lab:v1`. This is a new delivery route, not a replacement skill identity or a cluster-level score. Reuse specialist release/snapshot/persistence infrastructure and the existing activity implementations. Prefer a small dedicated adapter over adding fictitious suffix rules to the regular ending engine or comparison degree contracts.

Six distinct lesson spellings per lesson pool. Include up to six eligible pending targets; fill remaining places from published, assigned, suitable irregular practice. All targets participate; any demand beyond six stays pending explicitly. Do not impose a two-pattern/two-family admission rule. Prefer two or three pattern groups in practice fill when possible, but never exclude or defer a valid selected target just to manufacture variety. Preserve existing composer admission, priorities and one-word fallback policy; verify those policies separately from the selector's ability to compile one target. Was/were are two spellings, not a reason to demand two base families.

All six words take part in partner matching, pattern sorting, core Rocket questions, Cover Check and dictation. Build uses every target, adding practice only to reach four when there are fewer than four targets. Regular contrasts are a small separate practice set, not extra target slots or new resolver/scoring allocations. Default: one rotating published regular contrast, used as a seventh Sort card and a seventh Rocket question. It stays outside the six-word Match/Build/Cover/dictation pool. Rocket therefore has seven completion stages and energy derives from seven distinct completed question IDs, not an inherited four-stage counter; it cannot launch early.

### Reading and activity sequence

1. Reading page 1, Yesterday's rule breakers: regular/irregular contrast in natural sentences, with clear past-time meaning.
2. Page 2, Find a pattern partner: two or three relevant pastel pattern boxes. For targets spanning more groups, paginate the overflow rather than omit a target or shrink text illegibly. Memory group repertoire: unchanged spelling; i-to-a; past forms spelt with ew; shorter vowel plus final t; ought/aught; other learned pairs. A target's primary teaching group is reviewed. Any accepted secondary classification is explicit, not a second competing answer.
3. Page 3, Spelling detective: find the complete base, recall the approved past partner, check it in context. Include regular counterexamples and a permanent reminder that patterns do not work for every verb. Be/was/were content appears when relevant.
4. Meet the Words: approved centred cards, small from-base/audio line, target title and meaning. Show real published parts where useful and the grammatical base/past relationship; do not display invented sums such as go + went or an invented -ew suffix.
5. Match the partners: six base/past connections. Reuse `MeaningConnectionActivity` and the irregular-comparison interaction pattern, replacing comparison-specific language and degrees. Contextualise be matches to distinguish was from were; duplicate visible "be" answers must not have different hidden correct IDs.
6. Pattern Detectives: reuse `BinSort` with six complete pair cards and approved group destinations. Any regular contrast card has no target credit. Show the letters/sounds relevant to the reviewed group after answering, with a compact completed overview.
7. Rule-breaker Rocket: reuse shared `MultipleChoice` and `EdRocketChoice` presentation, with a typed irregular question adapter. Six core contextual questions plus the rotating regular contrast. Generate choices from the reviewed form relationship and shared misconception templates, with deterministic shuffled answer positions, correct/incorrect sounds, icons and explanation. Energy advances once per completed question; retries/reload cannot duplicate energy. Retain the existing large blast-off and accessible motion alternative.
8. Build the past: reuse tile movement, checking and spelling-change reveal. A whole-form adapter must handle arbitrary insert/remove/replace operations, different word lengths and unchanged forms. Go/went can use whole-word assembly rather than pretend to show a regular derivation. Underlying morphology stays canonical; a letter alignment is presentation data, not lexical parts.
9. Standard Cover Check: six words, answer covered before entry; first attempt and corrections stored separately.
10. Standard Sentence Dictation: six contextual sentences, reviewed target positions and separate word/sentence audio. Keep standard ADLE input/reflection behaviour, rather than introducing a new dictation implementation.
11. Standard reflection and named Finish: target misspellings/omissions and capital/punctuation feedback, memory cue, atomic completion.

Cleaver and affix Meaning Change are excluded from this recipe. Balloon Burst/Archery are optional later alternatives, not additional compulsory activities. The current sound-balloon contract is tied to d/t/id rounds; pattern balloons require their own typed adapter/validation and cannot be claimed as configuration-only reuse. No need to build that extension for this first release.

## 3. Canonical model and bulk workbook

Separate three authorities:

* Dictionary: word/sense/pronunciation IDs; child-friendly selected meaning; British IPA and stress; spoken divisions reproducing spelling; real parts/glosses/joins/transformations; written divisions and reviewed bands; dictation sentence/position; audio authority and provenance.
* Shared grammatical relationship: reviewed base-form usage to simple-past usage, with selected canonical IDs/senses/pronunciations and any be subject constraint. This is not an etymological assertion. Reuse existing semantically appropriate approved relationship storage; existing family membership `irregular_inflection` alone is not proof of a complete selected-sense verb-form relation. If that shared relation cannot be represented reliably, add a narrow typed append-only Dictionary verb-form relation with provenance and current projection. Settle this seam before workbook generation, not after activities are coded.
* Lesson decisions: reviewed primary memory group, valid secondary grouping if needed, display/Build mode, selected contextual usage and justified exceptions. Versioned, environment-scoped typed choices; no admin JSON and no per-word copied question/answer fields.

A workbook row selects the past usage and complete base usage, their reviewed relationship and teaching pattern. Prefill unique valid choices, including obvious function simple past. Reuse existing approvals and preserve unselected meanings/parts. Ambiguous meanings, pronunciation variants, be constraints and uncertain family choices remain explicit review tasks. Pattern groups must not manufacture morphological families between unrelated verbs.

Special cases: be has one base spelling with was/were selected by subject; unchanged put/cut can link to the same Dictionary spelling without duplicate lexical entries; card identities distinguish grammatical roles. If read is later approved, identical written forms require the correct base/past pronunciation and sentence context. Do not infer regularity from the final letters ed (e.g. fled). Preserve valid reviewed British alternatives; a valid contextual alternative must not become a distractor.

Support approval in the same upload, using existing bounded staged uploads, durable file/row identity and resume. Preserve original workbook retry and stale-source checks. Never replace approved facts simply because a workbook supplies newer lesson decisions. Allow independently ready rows to publish while blocked rows remain visible with exact reasons. A newer unrelated lesson draft must not stale this release.

Blank workbook must contain all required canonical/relationship/lesson fields and standard dropdowns. Default review lists only target rows needing work; supporting bases are not pending targets. Full Active export equals the native selectable pool, including exact selected sense IDs. Deassignments remain effective; recommendations are not assigned automatically.

Distractors are generated teaching material, not Dictionary entries or captured learner errors. Correct answer identity always comes from the approved relationship and sentence context. Examples: go/goed/went, blow/blowed/blew, and regular jumped/jump/jumping. A missing target relation blocks the question rather than causing a guessed answer. Check distractors for duplicate spellings, valid alternatives, unintended words and multiple correct contextual answers. General feedback templates use canonical facts; any word-specific exception copy requires review.

## 4. Editorial and assignment workflow

A. Produce the full read-only audit: 13 current words, legacy approvals versus immutable facts, base candidates, senses, real families, all activity sources, exclusions, recommended Dictionary entries and publication blockers. Inspect genuinely missing supporting entries separately from missing structure on existing entries.

B. Present suitable additions for owner roster approval, prioritising common verbs and missing pattern coverage. Candidate examples from the concept include go/went, sing/sang, drink/drank, swim/swam, put, cut, hit, sleep/slept and feel/felt. These are not yet assigned. Audit the Dictionary/recommended queue for each rather than create duplicates. Check British alternatives and meaning-dependent forms. Retain was/were with contextual support.

C. Build one prefilled native workbook for the approved roster. Review in the established batches: missing entries; existing bases; shared relationships/families and lesson decisions; existing past entries and sentences; sourced bands. Include stress in IPA. Use UK curriculum evidence for ages and existing verified frequency/complexity methods; do not silently substitute guessed medium bands.

D. Upload through browser controls on staging, resolve only approved family/support tasks and Publish ready words. Verify live compiled outputs, not merely workbook success. No assignment suggestions or canonical changes are approved by the existence of this plan.

## 5. Engineering slices and integration seams

1. Audit/review contract and schema proposal: scoped loaders, selected-use relationship, workbook columns/dropdowns and blocker vocabulary. Create migrations with installed Supabase CLI; inspect current docs/advisors where applicable. Read installed Next guides before application edits, with use-server directives first where required.
2. Canonical/workbook slice: extend native workbook read/write/prefill, bulk review and individual typed editor consistently. Reuse importer/checkpoints/support approvals; add bounded relationship and lesson-choice adapters. Verify unchanged Active import and partial resume before activity wiring.
3. Compiler/release slice: typed irregular lesson/word/relationship/question contracts; deterministic six-word selection and contextual variants; explicit activity coverage; Dictionary/audio closure; immutable teaching pages and release fingerprints. Add server/SQL validation for source lineage, scope, role separation, exact question identity and incomplete content. Do not rely on the candidate registry as implementation.
4. Runtime slice: shared ADLE shell bindings for match, Bin Sort, Rocket, Build, Cover Check, dictation and reflection. New progress contract contains every completed pair/card, selected answer, tile state, first attempt, correction and reflection. Saved progress is keyed to the immutable snapshot and exact question/activity IDs; persist misses and attempts without duplicating records on reload.
5. Admission/intake slice: register only this exact skill for the new route in curriculum readiness, specialist snapshot/compiler/validator/persistence, canonical-intake specialist route lists/loaders, assignment generation/admission, runtime dispatch and parent/review surfaces. Integrate released word/skill membership so support bases/contrasts do not become new targets. Preserve existing generic availability until revised content is ready.
6. Finish/review slice: use existing review policy, target lineage, atomic completion and reflection storage. Validate all required activities and first attempts server-side. Reuse standard review/scheduling rules; guided recognition cannot resolve a spelling need on its own. Do not introduce arbitrary new mastery weights. Practice/regular contrasts must not create targets, resolve another microskill's need or earn duplicate target credit; preserve established practice evidence rules explicitly.
7. Editorial staging publication and full browser proof, then owner human review.
8. Later separately authorised Production release: exact-SHA candidate and all existing release checks, native/export identity, guarded activation and rollback receipts, policy/scheduler checks, public verification. Keep issued lessons frozen; no reparenting/renaming or historical score backfill is needed.

Each substantive defect repair gets a bounded commit and exact-SHA Preview. Repeat affected named Finish proof after repairs. Keep work in the existing coordinated checkout; no new worktree or subagent is needed.

## 6. Acceptance and evidence matrix

| Area | Required proof |
| --- | --- |
| Canonical coverage | Every target, practice word, playable example and contrast resolves to approved published selected-use facts. Was/were, same-spelling forms, deep bases and alternatives tested. |
| Blank/new-word workbook | Existing and genuinely new entries; support approvals in same file; relationships, meanings, bands, divisions, sentence position and editable pattern choices reach every activity without code edits. |
| Reuse/unchanged import | Existing approved facts preserved; unchanged Active reimport creates no new approvals, bindings, choices, assignments or activation revision. |
| Partial upload/resume | Bounded browser batches, pause, reload, original-file resume and ambiguous-response retry; no lost saved rows or duplicate approvals. |
| Partial Publish/retry | Ready subset publishes independently; blocked rows and precise reasons remain. Cross-lesson edits do not invalidate this lesson. Concurrent-change checks and same-request retry work. |
| Selection/admission | 0/1/2/4/6/7 pending words; six distinct spellings; all selected targets covered; Build fills to four; extra demand deferred; targets spanning many groups retained; existing backup eligibility preserved. |
| Questions | Correct/incorrect routes, random position stability, regular contrasts, no double-correct answers, was/were subject constraints, no leaked answers before recall. No fabricated morphological analyses. |
| Activity coverage | All six Match/Sort/Rocket/Cover/dictation words and all required Build words actually appear; shared components genuinely wired and validated, not placeholder registry entries. |
| Audio/visuals | Each word and sentence playback; reviewed British pronunciation, selected IPA/stress, mute behaviour, sounds/icons/tick/stars, reduced motion, keyboard/touch, sidebar and above-fold layouts. Human listening explicitly recorded separately from playback dispatch. |
| Finish/reload/retry | Disposable current-day child using actual staging DB/auth; all activities through named browser Finish; reload/reopen and retry preserve exact attempts, target lineage, reflection, review scheduling and saved snapshot. |
| Rollback/republish | Revert activation to recorded prior state in rehearsal, preserve issued lessons and current work; restore/re-publish without duplicate approvals or assignment revival. |
| Resolver/levelling | Original skill/catalogue/mapping/evidence IDs and existing 40 calculations/level allocation preserved; native new membership allows ready current intake to continue without replaying completed work. Pattern groups receive no separate scores. |
| Regression/release | Focused contract/workbook/selection/Finish and neighbouring -ed/comparison regressions; typecheck/lint; exact-SHA Preview; later Production candidate with authenticated pages and workbook equality, provider readbacks, natural scheduler/monitor/ledger checks and future hold retained. |
| Editorial queue | Current-word factual gaps separate from optional additions; no pending base/example target badges, no withdrawn-word revival, no claim that workbook completion proves runtime readiness. |

Record source SHA, environment, query/egress scope, manifests, before/after fingerprints, browser receipts and limitations in a dedicated ignored evidence directory. Never expose credentials or authentic learner misspellings in chat. Full learner browser and audible-human review remain required; CLI Next-hook stubs are supplementary proof only.

## 7. First deliverable and stopping points

Start with the read-only current-word/base/candidate audit and the proposed roster, including which patterns it can genuinely support. Then show the native workbook contract and missing canonical details for owner review. Keep the route dark until reviewed content, browser uploader proof and full learner proof pass. Seek Production authority only with a concrete tested release candidate; prior -ed release authority does not authorise this new lesson.

Reference teaching sources reviewed for the approved concept: Oak's lesson guidance/quizzes at https://www.thenational.academy/teachers/programmes/english-primary-ks2/units/verb-and-adjective-suffixes/lessons/spelling-further-words-with-the-suffix-ed and Emma's video https://www.youtube.com/watch?v=aAEEZiSUQB8 (available transcript reviewed). Their teaching ideas inform this design; they are not approvals for Dictionary facts or universal spelling algorithms.
