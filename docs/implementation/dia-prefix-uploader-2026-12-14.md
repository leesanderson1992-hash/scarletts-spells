# Dia- review uploader and local design preview

14 December 2026. Owner has approved the local health lesson's teaching and activity design. Canonical workbook publication, end-to-end staging proof and a separate release remain outstanding.

## Scope and authority

Baseline: `7fff818aa8bdb866b49cd0c635271d70cb409906`. Work is isolated on `codex/dia-prefix-uploader` under `/Users/katiesanderson/.codex/worktrees/dia-prefix-uploader/scarletts-spells`. The outer checkout and concurrent inflections checkout were not changed. Main automatic deployment remains disabled.

The owner's saved brief is `docs/implementation/dia-prefix-adle-brief-2026-12-14.md` in the outer checkout. The owner selected 13 words, three dropdown labels, historical explanations separate from modern definitions, and requested inactive uploader support and a local preview. Her further instruction requires word-part review. None of this approves individual new Dictionary facts or lesson activation.

## Implementation

`D4_MOR_PREFIXES_DIA` is registered with the existing prefix workbook/import/export and dynamic prefix infrastructure. The additive migration seeds an empty, disabled prefix profile and stores environment/word/skill/sense-scoped teaching choices. It does not rewrite any existing facts, memberships, exclusions, resolver mappings or learner records. Categories are **Through or across**, **Apart**, **Between**.

Origin notes are lesson choices, bounded to 1,200 characters. They survive export, partial import and family dependency holds. A blank origin preserves previously saved text. Existing whole-word analyses can be imported without manufacturing a dia part; draft preparation blocks them until the historical analysis is reviewed. Supporting bases remain support records with no lesson inclusion. Existing shared importer checkpoints, support authority and deassignment gates remain in use.

Bulk prefix review and the individual Dictionary lesson editor expose matching meaning choices. Saving a dia lesson choice in the individual editor returns before ordinary skill approval/publication: it cannot implicitly assign the word. Prefix publication jobs explicitly reject dia, including processing an old job. Releasing publication is a later bounded change after owner review; an inactive profile alone is not the publication safety boundary.

Canonical renderer and snapshot validation share a bounded optional policy for four reading pages followed by Meet the Words. Existing snapshots keep their previous three-page limit. No resolver threshold, filler or learner-completion policy changed. The local preview uses shared compiler, activity plan and components with clearly labelled proposed facts. These fixtures are not published canonical facts or generation proof.

## Word-part review for owner approval

These are written teaching groupings, not claims that modern English words were formed by simply attaching dia to a free English base. All support records still require Dictionary review, including type, sense, family, pronunciation and joins. Historical source words below explain the connection without creating aliases or approving a family.

| Word | Recommended treatment | Review consequence |
| --- | --- | --- |
| diameter | dia + meter; historical Greek dia + metron, measure | Keep displayed meter. A new measure sense must not replace the existing approved device noun. |
| diagonal | dia + gon + al; gon angle/corner, -al relating to | Retain all three parts; dia + gonal is the lesson grouping only. |
| diagonally | dia + gon + al + ly; diagonal + -ly | Define “In a slanting way across something.” Keep the manner suffix visible. |
| diagram | dia + gram as a written grouping; history involves marking/drawing out lines | Modern definition is not literally “through a mark”. Prefer Meaning Match. Do not automatically alias gram to approved graph. |
| dialogue | dia + logue, speech/conversation | Between does not mean exactly two people. Keep displayed logue; do not reuse a reasoning/study sense of log automatically. |
| diagnose | Retain whole word while reviewing its relationship to diagnosis | English back-formation from diagnosis. Withdraw gnose as a proposed simple Greek root. |
| diagnosis | dia + gnosis can be a teaching grouping; deeper knowing stem and nominal formation are historical | Review gnosis as an element/complete noun rather than asserting it is an indivisible root. Apart/distinguishing is useful; thoroughly is another historical use outside the three chosen bins. |
| diabetes | Preserve its current approved whole-word analysis | Explain traditional passing-through history separately. Withdraw betes as a simple root; exact deeper historical formation needs specialist review. |
| diabetic | Use diabetes relationship, diabet- stem and -ic relating to | Withdraw bet as a simple root. No automatic dia + bet + ic canonical approval. |
| diarrhoea | dia + rrhoea as a written teaching grouping | Review -rrhoea as a medical combining element/ending, with historical flow connection and doubled r. Modern meaning: passing loose or watery poo more often than usual. |
| dialect | dia + lect as a written teaching grouping | Historical converse/speak between; modern regional/group speech meaning needs Meaning Match. Review speech sense of lect, not an unrelated reading sense. |
| diaphragm | dia + phragm as a written grouping; Greek history is fencing/barricading across | Through or across is the better historical bin, although its modern function separates cavities. Review phragm type/meaning; avoid claiming dia itself means the barrier. |
| dialysis | dia + lysis as a teaching grouping | Apart with loosening/separation. Review lysis as an element/complete noun, not automatically an indivisible root. Modern medical meaning remains separate. |

Sources checked:

- [Merriam-Webster: dia-](https://www.merriam-webster.com/dictionary/dia-) — variant and meanings.
- [Diameter](https://www.etymonline.com/word/diameter), [diagonal](https://www.etymonline.com/word/diagonal), [diagram](https://www.etymonline.com/word/diagram), [dialogue](https://www.etymonline.com/word/dialogue).
- [Diagnose](https://www.etymonline.com/word/diagnose), [diagnosis](https://www.etymonline.com/word/diagnosis), [diabetic](https://www.etymonline.com/word/diabetic), [American Heritage: diabetes](https://ahdictionary.com/word/search.html?q=DIABETES).
- [Diarrhoea history](https://www.etymonline.com/word/diarrhea), [modern definition](https://www.merriam-webster.com/dictionary/diarrhea), [dialect](https://www.etymonline.com/word/dialect), [diaphragm](https://www.etymonline.com/word/diaphragm), [dialysis](https://www.etymonline.com/word/dialysis).

The earlier workbook remains a review draft. Its proposed gnose/bet/betes support rows must not be accepted as new roots. No uploaded review file has been submitted. Local fixtures now use whole-word holds for diagnose, diabetes and diabetic; those preview groups display the reasons instead of prefix activities. All 13 appear in the expandable review panel.

## Verification and limits

- Native dia workbook regression: three category dropdowns, origin round-trip reading, whole-word preservation, support-only entries, bound-root dependency, single-word batching/resume, invalid choices, explicit No, publication rejection before writes, scoped choice persistence and existing page-count limits passed.
- Shared supporting-entry, upload-batch and prefix canonical-fact regressions passed.
- Final typecheck, lint across all changed TypeScript/TSX files and new source modules, and `git diff --check` passed.
- Older `review-workbook-upload-retry-regression.ts` fails its first strict summary equality on both the unchanged baseline and this branch. Its expected shape omits existing `notImportedWords` and `supportingWords`; not a dia regression.
- The additive migration was exercised through staging SQL inside BEGIN/ROLLBACK: empty disabled profile, zero members and three expected bins. No migration was retained.
- Browser: all five local introduction pages were inspected and the final button entered shared Meaning Match. No browser Finish/persisted completion, actual database upload, family-resolution publication, resolver admission or exact-SHA Preview release is claimed.
- A candidate local env file did not identify the disposable staging database; the guarded integration uploader was not run against it. Production credentials were not repurposed. Further integration proof requires a verified staging connection and approved word-part fixtures.

The full upload → family resolution → Publish → generated lesson → Finish/reload proof remains deliberately gated by the genuine owner decision on these analyses. No Production change, live assignment or activation was made. Production baseline diabetes approvals, legitimate family links, exclusions and the two existing root resolver mappings are preserved.

## Review locally

Start `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3040` in this worktree if the current server has stopped. Open [the local dia preview](http://127.0.0.1:3040/dev/adle/dia). It is blocked in Production and does not save learner results. The preview was left at its first teaching page with the all-word review panel available above it.

## Owner layout revision, 14 December

Teaching pages now opt into a shared compact morphology reading layout: coloured
prefix/root/whole-word panels, three meaning cards in a row on page 2, a
three-column word-part maths table on page 3, and the three explicit numbered
spelling rules/clues on page 4. The original d-i-a, subject and meaning guidance,
nonexamples, di- variant and historical formation note are present. The local
preview uses a shorter header, top-aligned tasks and a compact mobile ADIE guide
to reserve viewport space. Scrolling remains available on small screens; no
content is hidden to force a fit. Existing lessons retain their previous layout
unless their authored content opts in.

The Greek meaning-building activity is **The Forge**, which puts part meanings
on the building blocks beside the current definition. The Latin equivalent is
**Grow and build** on the family tree, supported by its **spelling maths** table.
Greek **Discus Throw** is whole-definition matching. No activity sequence or
publication authority was changed by this layout revision.

HTTP returned 200 after compilation; focused lint and full typecheck passed. The
in-app browser initially timed out, then recovered. The coloured meanings row,
word-part table and numbered spelling rules were inspected at the existing
624 × 664 viewport. Navigation remains visible while reading content scrolls
independently when necessary. Teacher/history notes expand on demand. The
preview review panel sits below the lesson to reserve space for teaching. The final
page 2 meaning cards, all four page 3 table rows, and page 4 child-facing rules
were visible with navigation at that viewport. Expanded notes and smaller screens
can still scroll.

## Dia Forge first activity, owner direction 14 December

The owner requested the existing Forge as the first activity after teaching,
showing each part's meaning and its connection to the current definition, while
keeping dia inactive. Dynamic Prefix's dia adapter now opts into `forge_v1` in
the first discovery slot. The existing Split, Meaning, Build, Cover, Dictation
and Reflection sequence follows; other prefixes keep their previous discovery.
This is an introductory exploration with no spelling-evidence binding, new
mastery rule or reward.

The shared Greek Forge supplies the ore blocks, placement rail and hammer joins.
A small typed morphology adapter supplies frozen Dictionary part forms/glosses,
the current selected definition and a separate lesson-specific connection.
Prefixes, roots, suffixes and connectors retain their individual meanings. All
block alternatives come from those same frozen lesson words; no tele/micro or
other invented distractor roots are added. A part sequence with spelling changes,
missing meanings, mismatching ranges, missing meaning connection or a copied
meaning that disagrees with the word facts is blocked. Canonical morphology is
not flattened to a prefix plus one undifferentiated remainder.

The explanation is carried through both shared and legacy prefix compilation
from the immutable published route origin/connection choice. Mutable unpublished
choices cannot leak into issued snapshots. The disabled dia profile cannot load
words lacking this connection and all part glosses. Existing publication holds
and unresolved diagnose/diabetes/diabetic analyses remain in place. Local
explanation copy is proposed for owner review; no Dictionary approval was made.

Dia uses explicit Continue after success. The selected definition and part meanings remain visible; the connection is now retry feedback, as specified below.
Greek's default automatic advance remains unchanged. Placed block IDs, placement
signature, hammered joins and completion are restored per word within the
existing content-version-scoped resume envelope. Stale, foreign and invalid
progress is rejected; legacy resumes remain readable. A separate local preview
assignment identity avoids resuming an earlier design run beyond the new first
activity; it changes no learner assignment.

Validation: the actual browser Start button entered Forge first. All four intro
words were built through Continue to Split. A same-spelling dia block with the
wrong meaning was rejected, corrected and accepted. Reload restored placed
blocks and the first hammered join of three-part diagonal. The current definition remains available on every word. The revised prefix design below reserves the full connection for wrong-answer feedback. These are local component
interactions, not persisted learner evidence, audible-playback verification or
staging Finish proof. Initial browser layout uses a scrollable task for the
Forge's longer content. No live lesson was created or activated.

Focused offline checks cover shared compilation, meaning-connection propagation,
first-slot ordering, all three meaning categories, four-part diagonally, exact
part glosses, canonical-only block banks, missing/unsupported analyses, resume
round-trip and foreign/stale progress. Existing prefix runtime, workbook hold and
checkpoint replay regressions also passed. Full typecheck and focused lint pass.
The full staging publication/generation/Finish proof remains gated by approved
word analyses and a separately authorised release, as described above.


## Prefix Forge redesign and centred activity layout, 14 December

Owner direction: centre the activities, bold the parts in the meaning table,
use the light/dark theme rather than the Greek forge backdrop, use the supplied
“The Forge” introduction and meaning prompt, celebrate success with the shared
tick/sparkles, and explain through ADIE only after a wrong attempt before reset.

A shared scene-level centred-layout class applies across the dia teaching pages
and all activity phases. The meaning table uses semantic strong emphasis for
written parts and the corresponding part labels beside their meanings. No word
facts were edited. Prefix Forge now has the title **The Forge**, the owner's
introductory text box, the prompt “Pick the parts of the words to make this
meaning:”, a separate meaning box, centred part choices and a forging block.
Theme surfaces/ink/borders replace the Greek art and brown panels. Individual
part meanings remain available on the choice blocks; the assembled connection
is absent before an answer and after a successful answer.

A wrong attempt displays the shared cross, publishes the reviewed connection to
the existing ADIE feedback context, and pauses interaction. **Let’s try again**
returns all pieces to the bank, clears the joins/selection, removes the
explanation and enables the next attempt. The pending explanation is preserved
through reload with a prefix-only retry state. Legacy Greek progress readers
reject that extra state unless explicitly opted in; Greek default behaviour
remains unchanged. Correct attempts retain the shared tick and sparkles and
explicit Continue. No new scoring, approval, assignment or activation path was
added.

Local browser proof used a separate bounded `run=prefix-forge-redesign` preview
identity so the owner's original run at Cover was not reset. Verified: no
connection prose initially; a wrong dia meaning triggers ADIE; reload keeps the
explanation; retry returns every piece and clears ADIE; the corrected answer
shows ✓ and sparkles. The bold table was inspected. Light and dark styles were
inspected after a full reload; the theme was restored to light. A non-persistent
preview appearance control changes only that document, not saved preferences.

Full typecheck, focused lint, the extended Forge regression (retry/resume/reset
and legacy-policy isolation), existing prefix runtime and checkpoint regressions
pass. No Production write/deployment, live learner evidence or audible-playback
verification is claimed. Publication/activation and unapproved word analyses
remain held.

## Approved Workbench layout, 14 December

The owner selected Workbench after reviewing both design options. The welcome
is now quiet supporting text, followed by a prominent coloured **Your task**
banner containing the full instruction. The current definition has its own
quieter box. Word parts are on the left, the forging block on the right, and
numbered hammer joins below the slots. The one existing ADIE guide sits below
the activity. The arrangement applies only to the dia Forge presentation;
Greek default inline joins and other activity layouts are unchanged.

Compact desktop spacing keeps the full initial task, eight part choices, slots,
joins and ADIE visible at 1280 × 720 in both light and dark themes. Narrow
layouts stack the two panels and retain workspace scrolling. Local browser
verification covered a wrong three-part diagonal build, both numbered joins,
ADIE explanation, retry returning every piece, and a corrected build with the
shared tick/sparkles. The separate review run was left at the next empty word
in light mode; the original owner run was preserved.

Full typecheck, focused lint, Forge regression and diff whitespace checks pass.
No database, approval, assignment, activation or deployment changes were made.

## Sidebar correction, 14 December

Owner clarified that Workbench applies within the activity area. Removed the
Forge-specific scene override that moved ADIE below the activity. ADIE now uses
the existing responsive lesson guide layout: sidebar on desktop and the normal
compact arrangement on narrow screens. The prominent instruction, separate
meaning box, parts bank, forging block and joins below the slots are retained.
Verified the desktop sidebar and complete Workbench at 1280 × 720 in the local
preview, then restored the browser viewport. Focused lint and diff checks pass.
Lesson remains inactive; no word facts, approvals or assignments changed.

## Combined task and glowing definition, 14 December

Owner requested one task/definition box, a glowing definition, and hammer joins
between each block again. The prefix presentation now nests the definition
inside the task panel with a static theme-coloured glow. Inline joins are
restored using the existing shared default. ADIE stays in the sidebar.
Verified locally in light and dark themes at desktop size; restored the theme
and viewport afterwards. Focused lint and whitespace checks pass. No word facts,
progress logic, approvals, assignments or activation changed.

## Titles and introductions across activities, 14 December

Added dia-only titles and short instructions to Split, Build, Cover, Dictation
and Reflection, retaining the Forge title/welcome. Meaning Sort uses its native
header with a dia-specific introduction. Shared binding wrappers preserve the
existing activity and reflection adapter callbacks. Three meaning choices and
the completed overview use one three-column row at desktop widths, with the
existing compact layout retained on smaller screens.

Full typecheck, focused lint, Forge regression and whitespace checks pass.
Local browser proof advanced the separate preview run through the remaining
Forge words and Split; verified the Split heading/introduction and Meaning
Sort header with all three choices in one row. Browser viewport was restored.
Other newly wrapped stages were typechecked, not individually completed in
this pass. Original owner progress, approvals, facts and assignments remain
untouched, and the lesson remains inactive.

## Four BUILD targets and health lesson, 14 December

Owner requested BUILD for every word and a lesson with diabetes, diabetic,
dialysis and diarrhoea. The dia-only shared policy now builds all four words
in lesson order, with four distinct bindings (19 assignment items total).
The legacy parity compiler matches this policy. Other prefix policies retain
their existing behavior. The dia runtime uses the frozen build remainder so
later suffixes stay visible: dia + betes, dia + betic, dia + lysis and
dia + rrhoea. Forge still explores every reviewed individual part.

The inactive local health fixture uses exactly those four words. Diabetes and
diabetic use the owner's classroom groupings dia + bet + es and dia + bet + ic;
the historical be + tes reference remains separate from the activity and no
published Dictionary facts are replaced. Rrhoea is a suffix; lysis is the root
meaning loosening/separating. All 13 proposed parts-to-meaning explanations
now share a local JSON source reflecting the workbook review. Diagnose remains
held pending its written-form mapping. The health teaching pages use selected
word examples, including dia + lysis as the introductory prefix/root model.

The local preview identity advances to v2 to preserve earlier v1 owner progress.
Browser proof completed all four Forge words, the prefix split, four meaning
sorts and BUILD 1–4, then reached Cover. Reloading at BUILD 3 resumed at BUILD 3.
Correct build feedback displayed each word's parts and reviewed explanation.
Fixed a dia-only Split message that mistook later suffixes for the lesson's
target prefix; direct adapter checks verify all four health words now receive
prefix instructions and feedback. Reset only this newly created local health
proof run to page 1 and left it open for owner review.

Validation: Forge/compiler/binding regression, dynamic prefix runtime regression,
checkpoint replay regression, full typecheck, focused ESLint and whitespace
checks pass. The broader shared-affix compiler regression fails on
IN_IM_IL_IR:illegal_en_gb adapter parity; an isolated archive of the previous
HEAD a9196583 reproduces the identical failure, confirming it predates this work.
No Production deployment, activation, database writes, assignments, canonical
approvals, resolver mappings or learning-history changes were made.

## Learn alignment, BUILD first and editable Forge, 14 December

Owner requested centred Learn pages, BUILD first with all four words, a
self-contained diabetic history, equal Meet the Words boxes, contained lysis
text, removable incorrect Forge tiles, and the completed meaning-sort table.

Dia Learn content now centres within the activity area, with navigation below.
The four word cards stretch across equal-width columns and equal-height rows.
ADIE retains the sidebar. BUILD follows Learn and retains all four distinct
bindings; Forge, Split and Meaning follow it. Runtime guide transitions and
activity ordering agree with the lesson shell. The final build links to Forge,
and the meaning overview links to recall. Other micro-skills keep their order.

Diabetic's local explanation now includes the passing-through/urination origin
and explains diabetes before connecting -ic to the current definition. Long
Forge glosses wrap inside bank and placed tiles. Prefix Forge explicitly
offers tile removal, returning the tile to the bank and clearing selection.
An incorrect checked attempt remains editable: changing a tile clears the
retry state and joins, while restoring the identical attempt keeps ADIE's
explanation. The shared helper defaults preserve existing Greek behavior.
The existing full-reset retry button remains available.

Dia Meaning Sort now retains the native completed three-column overview,
including all four words grouped under their matching meanings. The local
preview identity advances to v3 for this changed sequence, preserving earlier
v1/v2 preview progress separately. No canonical facts or workbook approvals
were changed; no lesson was activated or assigned.

Browser verification in a separate local run checked centred Learn, equal
Meet the Words cards, all four BUILD words before Forge, the self-contained
diabetic explanation, lysis containment, removal before and after an incorrect
attempt, replacement and successful forging, and all four meaning placements
in the completed overview. Focused regressions cover runtime order, four
bindings, retained overview and editable retry progress; runtime/checkpoint
regressions, full typecheck and focused lint pass. No deployment or database
writes were made.

## Reflection scrolling repair, 14 December

Owner could not scroll down Reflection. Reproduced with four example mistakes:
the dia task had visible overflow inside a clipped workspace, while the nested
reflection content also intercepted scroll gestures. Dia now gives the task
one vertical scrollbar, uses a block layout for its long reflection wrapper,
and leaves nested reflection content overflow visible. Other lesson layouts
are unchanged.

Added an explicit dev-only `stage=reflection` layout fixture to the dia preview,
using synthetic spelling attempts and a separate preview identity. It enters
the existing canonical reflection through the normal resume adapter and does
not modify owner progress or submit evidence. Browser proof reproduced the
blocked state, then verified natural wheel scrolling from the top to the
response field and Finish button after the fix (658px scroll travel at the
normal desktop size). No Finish submission, activation, deployment, approval
or assignment changes were made. Typecheck, focused lint, dia regression and
whitespace validation pass.

## Owner lesson approval, 14 December

After the reflection scrolling repair, the owner confirmed: “this lesson has
now been approved.” Record this as approval of the reviewed local health
lesson (diabetes, diabetic, dialysis and diarrhoea), teaching pages and activity
design, including the owner's previously directed classroom parts. This is
not blanket approval of all 13 starter-word records, the held diagnose mapping,
unreviewed supporting Dictionary facts, Production deployment or activation.

Next: reconcile the final workbook with the approved local lesson and identify
only genuinely outstanding canonical facts; use the shared resumable Bulk
review/upload/family resolution/Preview/Publish path in disposable staging.
Verify existing and new entries, resolver continuity and exclusions, then
generate the actual lesson and complete Finish/reload/retry proof on an
exact-SHA Preview. Prepare the tested release for separate Production and
activation authority. Keep the lesson inactive throughout preparation.

## Inactive staging publication and native lesson preparation

The owner authorised proceeding with the next staging/release-preparation step.
The native Google workbook retains Review for all 13 inclusion choices. The
four health-row status notes record the approved classroom lesson, and diabetic's
child explanation now includes its own historical diabetes story. Existing
Dictionary definition/pronunciation fields and teacher origin notes are retained.
The native Sheet cell/validation readback passed; no visual Sheet review is claimed.

The importer accepts the explanation/review columns present in that workbook
and older Supporting bases layouts. A populated child explanation supplies the
lesson connection, with the original origin note as a fallback. Typed dia +
rrhoea stays prefix + suffix without inventing a root or a family dependency.
Other prefix eligibility rules remain unchanged. Candidate preflight can use its
explicit reviewed explanation; issued lessons use frozen published facts.

Approved dia teaching screens now live in the shared morphology library and
are used by both native and local lessons. Native snapshots retain BUILD first,
all four BUILD words and 19 activity items. Other specialist counts/order remain
unchanged, and count 19 is admitted only for dia.

Five new guarded migrations enable only staging publication while the profile
remains disabled, preserve per-word audits and compiler witnesses during initial
profile bootstrap, and register dia's 19-item snapshot/current-pair persistence.
Publication is denied for dia in Production by both application and database
job guards. Function changes retain ownership, leases, advisory pair locks and
deliberate deassignment vetoes. Applied only to disposable staging project
qkpjbajicacbrphthibk; no Production migrations or activation.

`scripts/prove-dia-prefix-staging.cjs` runs the real importer, smaller batches,
family approval/resume, shared publisher, immutable runtime reader, assignment
writer and authenticated Finish/retry/reload against synthetic staging records.
It requires DIA_STAGING_ENV_FILE and DIA_STAGING_WORKBOOK, defaults to rollback,
and verifies the exact disposable staging URL/database identity. An explicit
--commit-disposable-fixture mode retains a fresh unfinished synthetic assignment
for browser proof, writing its private manifest under DIA_STAGING_OUTPUT
(default .tmp/dia-staging). It never enables the dia profile. Credentials and
fixture manifests must remain ignored. Server-framework wrappers are stubbed in
this CLI harness; its success is not browser interaction or audible playback.

Initial native backend proof passed: four published words, profile disabled,
19 persisted attempts, authenticated Finish, completed reload, duplicate-free
retry and unchanged issued snapshot, then rolled back. Full typecheck, focused
workbook/Forge and existing specialist snapshot regressions pass. Reconciliation
and repeat-assignment regressions preserve Active words and deassignments.

## Exact-SHA Preview and browser Finish proof

Runtime candidate: `eed8b65861df5b755fcc08c55d90b9c13d33655d`.
Deployment: [staging Preview](https://scarletts-spells-ocjml9k9r-leesanderson1992-hashs-projects.vercel.app),
`dpl_5RCekysrT3XoyM82AuNBCM9BprHd`, built from an isolated git archive of
that commit. Staging Supabase values are deployment-scoped at build/runtime;
writing-context AI is held and the Next deployment identity is unique. No
project defaults, Production aliases or deployment settings changed. The
connector deployment schema lacks scoped build/runtime environment overrides,
so the installed Vercel CLI performed the upload. The protected Preview was
accessed with a private temporary share link, then the existing staging admin
signed in normally. Do not publish the share token or session manifest.

The revised native proof first seeded an approved diabetes record, then imported
it with three genuinely new words in one-row resumable batches. Replaying the
first batch succeeded. Family resolution and publication completed, preserving
the existing sense/pronunciation JSON and review timestamp exactly. The normal
proof rolled all synthetic facts back. A separately retained disposable fixture
supplied the unfinished assignment for the browser; no real child's history was
used or changed.

Browser interaction completed all five teaching pages, four builds before Forge,
four Forge words, prefix Split, all four meaning placements and completed
three-column overview, four cover/spelling tasks and four dictation sentences.
It verified the self-contained diabetic explanation and correcting an incorrect
Forge prefix by removing/replacing that tile. The lysis gloss wraps inside its
tile; ADIE remains in the sidebar. Reloading at BUILD retained the current word.
Reflection accepted the response, and the named **Finish the Word Lab** action
saved successfully. Reload and direct re-entry showed the completed lesson and
saved reflection.

The issued assignment contains 19 items, including two read-only introductions.
The browser correctly persisted 17 evidence events (nine guided, four spelling,
four dictation) and one reflection. Its snapshot hash remained
`a9012a02d1ec48ec6e51048569874fff`. Authenticated CLI replay of this same
completed assignment's Finish retained those counts and snapshot. The earlier
CLI-only fixture supplied synthetic completion values for all 19 items; that
count must not be described as the browser's evidence-event count.

Audible playback was not verified: the available computer recorder reports
that this model does not support audio input. Sentence text/answer controls were
verified. The native Google Sheet was read back, not visually reviewed.

Production read-only continuity hashes still match the pre-work audit exactly:
words `578bfd974b9cb0c0c2dc78402a0aa268`, senses
`b46eda609520e6edfeb1156495c9a19b`, shared resolver mappings
`d9a4b62d6c0f885879d2c96469385af2`. Production deployment remains
`7fff818aa8bdb866b49cd0c635271d70cb409906`.

Staging health advisors returned no health issues. Security/performance advisors
also retain pre-existing project findings; this is not a claim of a clean project
security audit. The new choices table has RLS and intentionally no client
policies (service-only; [linter guidance](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)).
The changed launch/current-pair functions retain fixed search paths and no anon
or authenticated execution grants; existing reviewed-content publisher grants
were preserved. No broad permission repair was attempted.

Final continuity checks use `scripts/verify-dia-prefix-staging.cjs`, with
DIA_STAGING_ENV_FILE and the same DIA_STAGING_OUTPUT directory. It replays Finish
against the actual browser assignment, checks the snapshot/event/reflection
counts, compares every Active-pool export ID with the native staging selection,
and reimports unchanged facts. Four words return Already approved / Active
without restaging. “Active” here is the shared publication/import status in the
staging administrator pool, not activation for Production learners; the stored
profile remains disabled. A transaction-only deassignment test checks the
current pair veto, review exclusion and refusal to generate a fresh lesson with
fewer than four eligible distinct words, while preserving the issued completed
snapshot. All verifier writes roll back.

The runtime candidate remains eed8b658; subsequent evidence/script documentation
commits do not change the deployed application. Production release and lesson
activation remain separate owner-authority gates. The other nine starter words
and held diagnose mapping are not approved by this health-lesson proof.

## Production release authority and publication registration

The owner explicitly authorised the Production release, Production verification,
lesson release, reassignment of diabetes resolver misspellings to dia-, and
readiness/activation checks. This supersedes the earlier preparation-only gate.
No authority was given to change unrelated mappings, approvals or lesson facts.

Removed the temporary dia-only application publication hold; shared editorial,
owner, lease, candidate and immutable-fact checks still apply. A guarded migration
admits dia to Production publish jobs/current-pair persistence and allows the
scoped inactive publication launcher in both named environments. It does not
activate the profile or change words. Staging applied successfully; a rolled-back
native job test admitted Production scope, followed by actual authenticated
Finish/retry/reload and snapshot verification. Focused workbook/Forge regressions,
full typecheck, lint and whitespace checks pass.

Release baseline: origin/main and live Production are still
7fff818aa8bdb866b49cd0c635271d70cb409906; outer inflections checkout remains
c559d1db. Work remains isolated on codex/dia-prefix-uploader.

Production browser verification caught a remaining preparation-only conditional
that hid dia's shared publish panel. Replaced it with the standard prefix panel;
no publication or activation guard is bypassed. This is a separate bounded UI
repair, followed by a fresh exact-SHA candidate and release verification.

The Production native publication paused safely with all four words checked and
assigned, before launch: a newer schwa review for diabetes hid its dia draft
because the prefix queue chose the latest draft across every lesson before
filtering its source. The shared queue now selects the requested prefix workflow
before choosing its latest draft. Canonical revalidation, timestamps, individual
reviews and pair vetoes remain unchanged. The foreign schwa draft is untouched.
A focused regression proves coexistence and stale-fact rejection. Read-only
Production verification returns all four original reviewed draft IDs with no
payload differences. A rolled-back staging test creates a newer foreign review,
retains the dia review, and completes native Finish/retry/reload with an unchanged
snapshot. Typecheck, lint and saved-job resume regression pass.

Operator proof notes: a single long SQL transaction does not reproduce native
request timestamps; newly staged drafts can tie on now(). Attempting to alter an
immutable draft timestamp was rejected and rolled back. No immutability guard
was changed. Production upload then used durable request-sized transactions,
matching the normal resumable workflow. Its saved approved facts and publication
job remain available for native browser resume after this bounded queue repair.

Kept the source-scoped lookup bounded to dia, preserving every other prefix
workflow's existing latest-draft behavior. The selected dia draft still undergoes
full canonical revalidation. Bounded typecheck/lint/regression pass. The remaining
Production publication steps completed successfully in a rollback transaction.
Diabetes' sense ID, complete definition/pronunciation JSON and old family event
remain intact. Its whole-bundle reviewed_at advanced when the owner-approved
morphology changed; preserving that old concurrency token would be incorrect.
This differs from the unchanged-parts staging seed, whose timestamp was retained.


### Production release and resolver outcome — 2026-12-14

Owner-authorised release completed at runtime SHA
`ca04e6ae0887992e73cadd5513c55788eda7c9ea`, Production deployment
`dpl_EgZtxTGyDqYEpRF8WB7NStBswFgk` (Next.js, READY, approximately 29 seconds).
Public alias: https://scarletts-spells.vercel.app . The same SHA passed the
staging foreign-draft coexistence and native Finish/retry/reload proof before
promotion. Main was fast-forwarded to that tested SHA; no outer inflections
checkout files were edited. Evidence-only documentation may follow on this
isolated branch without changing the deployed SHA.

Native authenticated Production Bulk review resumed job
`7d658a20-18ba-43d7-a462-0fd15cd216e7` to **completed / Active in ADLE · 4 words**.
The four approved health words are diabetes, diabetic, dialysis and diarrhoea.
The active dia profile `3b2bc8fb-2be5-4f0e-a94d-d5e35feac4f8` was then enabled
under the owner's explicit release instruction, with an activation audit in its
source metadata. Compiler readiness and environment activation both pass.
The CLI initially lacked VERCEL_ENV; that failed verification rolled back.
Repeating with the actual Production environment passed without weakening gates.

Production verification used an isolated synthetic child, not Scarlett's issued
lessons. The actual owner browser completed all five Learn pages, BUILD all four,
Forge all four, Split, four meaning sorts and their completed three-column
summary, four recall checks, four sentence checks, Reflection and **Finish the
Word Lab**. Completed status and the saved reflection survived reload and direct
re-entry. SQL confirms 17 attempt events, one reflection, session_complete and
unchanged compiled snapshot MD5 `8c87af712bcafe9b851dd92915a8baa5`.
The synthetic child was reversibly archived, retaining its proof history.
This controlled fixture does not validate the ordinary parent-review or Golden
Nugget journey. Sentence playback controls were present; audible playback was
not independently assessed.

Runtime logs recorded one late autosave authority conflict after the synthetic
Finish (23:45:39 UTC); the checkpoint was already completed at 23:45:38 and the
assignment, events, reflection and reload/re-entry checks remained successful.
This is recorded as a shared checkpoint follow-up, not hidden as an error-free
runtime claim. No shared checkpoint changes were bundled into this release.

Both active diabetes resolver pairs now use **D4_MOR_PREFIXES_DIA** and remain
confirmed and visible. One was edited and confirmed in the native resolver.
The retired science/maths mapping could not reopen because the editor enforces
an active source skill. A scoped serializable transaction, first proved by
rollback, used the existing supersede RPC and visibility audit; it preserved all
source IDs and metadata and retained the old mapping as superseded history.
No other resolver pairs were changed. New mapping IDs:
`8f156111-4117-4e23-9cea-7358f353b5a6` and
`930175fb-8520-405e-b339-a9cbf31c77e8`.

Production's normal reconciliation completed both changes and activated both
existing approved sources into one deduplicated pending diabetes learning need
`178569d5-a3f0-4dec-b15b-7c0528716bae`. Parent source evidence was not rewritten.
The live ADLE Requirements page now shows all five requirements confirmed and
**Resolved · in ADLE**, with both old categories in superseded history.
Read-only native assignment preparation for Scarlett returns **ready**, selecting
diabetes as authentic and diabetic, dialysis and diarrhoea as transfer words.
No real-child assignment was forced or replaced. Two misspellings remain one
distinct target word. CLI attempts using incomplete inherited reconciliation
flags rolled back; the authoritative outcome is the normal Production cron and
live readiness UI, not those unsuccessful operator attempts.

The approved diabetes sense/definition/IPA and original family membership event
remain intact; the deeper approved morphology advanced the bundle concurrency
timestamp as described above. The newer schwa draft was retained. Deliberate
pair deassignments and all existing learning history remain authoritative.

Final side-effect-free authenticated public HEAD verified the exact SHA and
provider approval `580719cb-2e9f-46f5-af98-9fd745411638`. Policy readiness and
monitor pass. Scheduler remains enabled and bound to that SHA; fresh delivery
2627 at 23:50 UTC returned 200 with no timeout. Approval ledger has zero provider
calls and zero runtime mismatches; existing disabled advisory controls were
preserved. Main auto deployment and future release holds were not loosened.

Post-release Supabase security/performance/health comparison found no new
WARN/ERROR findings. New informational findings are the intentionally
service-only, RLS-enabled lesson-choice table without client policies and three
unindexed foreign keys on that small table. Existing unrelated findings were
left untouched; see Supabase's [RLS policy advisory](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
and [foreign-key index advisory](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys).
Private operational logs and exact fixture IDs are under `.tmp/dia-production/`;
credentials and authentic misspellings are not included in this report.
