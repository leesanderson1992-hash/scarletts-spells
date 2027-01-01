# Log: staging review across lessons

Authority: owner requested a staging-only trial of the approved Log meanings,
keeping the Greek study/reasoning root out of filler words and comparing all
lesson pools and the same learner evidence before release. Production release
is held for owner review.

The candidate adds two precise ordinary noun meanings (wood; written record),
retains the existing Greek support meaning, and preserves Biology's separate
Bio and Log components. The mixed older family key goes under History with
exact meaning/component destinations. A bare ambiguous key must request a
choice rather than default to one meaning.

The focused rollback regression reproduced Biology's failure in the old
History resolver: it accepted only free-base destinations. The candidate
extends that witness to an approved bound-root component, retaining the
existing free-base/native-form JSON. All 90 existing staging witnesses remain
identical. Root metadata, exact root sense and morphology, and approved
component membership are required. Ordinary base parts and verb-form mappings
cannot masquerade as root components. Backend-only function privileges remain.

The admin History review names this destination **Root component**. This is a
relationship/history change, not curriculum, filler-selection or proficiency
authority. Current loader and lesson admission guards remain authoritative.

Staging lacks Log, so a labelled QA mirror preserves its Production baseline:
the reviewed meaning is initially root-only and the short-o support mapping
remains **in review**. One missing catalogue label is mirrored to satisfy that
existing mapping's foreign key; no lesson is assigned or published. Existing
Biology meanings/parts are reused; no second Biology entry is created. The
active staging Greek lesson remains the same five-word pool.

Evidence is in `outputs/adle-family-alignment/log-cross-lesson-staging-20270101/`.

## Results

The staging trial passed its change checks. Nothing was released to Production.

| Check | Before → after |
| --- | --- |
| Standalone Log selected as a new filler | 0 → 0 |
| Current staging lesson readbacks | All 73 registered rows identical across 78 activation/profile scopes and 15 route types; 64 rows released |
| Staging word/skill levelling groups | 322,092 combinations unchanged across 138 skill scopes |
| Frozen Production selection replay | 139 skill scopes covering 133 registered lesson rows; no new Log filler admission; 428,676 word/skill groups unchanged |
| Existing staging learner | Same 36 saved attempts; all 16 legacy reports and all 137 Parent V2 skill outcomes unchanged |
| Saved staging lesson snapshots | All 422 preserved |
| Staging activation heads | All 54 preserved |
| Biology | Whole-word noun/UK pronunciation unchanged; Bio and Log components retained |
| Workbooks | Both current and older keys pass for Log and Biology; four files, zero unresolved families |
| Native Greek session | Same five published words; Finish, retry and reload pass; 26 checkpoints and 36 attempts; rollback-only synthetic fixture |
| Admin browser | Exact Preview SHA; Dictionary and reload, three History destinations, Root component label; no client errors or browser writes |

Adding ordinary Log meanings changes the classification audit from root-only
support to an ordinary entry with an unreviewed short-o mapping. That mapping
remains **in review**, and there are no new lesson assignments. Both the legacy
mapped-word selector and reviewed morphology/profile selector were compared.
The Greek route separately rejects the bound-root meaning as a spelling target.

The existing staging learner replay is read-only and uses stored evidence.
Parent V2 scores, breadth, evidence words, admission counts, review states and
requirements are identical. Reconciliation/input fingerprints change because
the classification audit changes; the stored learner evidence does not.
The wider fixed-event levelling matrix is separately labelled synthetic, rather
than presented as actual learner attainment.

The workbook proof resolves all three exact older-key contexts. A bare mixed
key requires a choice, and a root destination requires a root-capable workbook.
The Greek workbook retains its existing single teaching-root projection; a
rollback save of Biology's parsed primary root, preserving its other saved
meanings and parts, verified that Bio's separate membership remains present.

The native session runs the session service and database gates through Finish,
retry and reload. Its speech receipts are synthetic; this is not a claim of
browser audio playback. The browser proof separately uses installed headless
Chromium against the deployed admin application.

## Coverage and unchanged baseline issues

Staging is smaller than Production. These are **73 live staging registered
lesson readbacks**, not 133 cloned Production lessons. The additional
Production-catalogue selection/group replay is frozen-input, read-only work.
No broad catalogue import, lesson publication, assignment, or learner migration
was used to inflate staging coverage. Biology's precise Log relationship is
valid for native Greek facts but is not automatically added to the current
published five-word Greek roster.

All staging readiness results, including 33 pre-existing blocked authoring
rows, are identical. These existing readiness blockers were not repaired or
described as passing lessons. No new blocker or release-currentness change was
introduced. Production's fresh Greek-pool helper already returned null in the
frozen baseline; it was not treated as a live Production Greek session proof.

TypeScript, the root-only target regression and transfer-selector regression
passed. The broad Greek workflow regression stops at an existing global
registry sorting assertion for `ed_ending_sounds_word_lab`. Running it from an
isolated archive of pre-change SHA `58bbdc15` reproduces the same failure.
This unrelated registry change is outside the Log trial. The focused current
Greek Dictionary, workbook and complete session proofs passed.

Security advisory category counts are unchanged and the modified function has
no advisory. Its execution remains backend-only. Production readback confirms
the same 116 activation heads, unchanged Log/Bio/Biology Dictionary facts and
unchanged History function. The public deployment remains `a168c8f6`.

## Review

Preview application SHA: `56eed1190e3f0ea94c14304efed21f050e9a9347`.
Only the reviewed application/schema defect slice is in this Preview; later
verification scripts and this report do not change application behaviour.

[Review Log in staging](https://scarletts-spells-3msh9g8tq-leesanderson1992-hashs-projects.vercel.app/admin/teaching-dictionary/fb5d67d6-6607-5467-aae2-56475004f349?sense=log-wood#td-family-review).
[Review the older-key destinations](https://scarletts-spells-3msh9g8tq-leesanderson1992-hashs-projects.vercel.app/admin/teaching-dictionary/families/history-review?family=log_noun_base_family).

Recommendation: retain this narrow Log fix for owner review before any
Production schema/data/code release. The wider family cleanup remains separate.
