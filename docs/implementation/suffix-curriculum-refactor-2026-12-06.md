# Suffix curriculum refactor — 6 December 2026

Status as of 8 December 2026: all fifteen lesson contents/designs are owner-approved; all fifteen synthetic staging flows passed, with later per-slice browser evidence recorded below. **Not released to Production.**
The owner approved the fifteen-goal map on 5 December, with ANT_ENT teaching
only -ant/-ent, and authorised refactoring, resolver/learner migration and
levelling. Production release still needs separate task-specific authority.

## Approved identities and goals

All identifiers below have the prefix `D4_MOR_SUFFIXES_`.

| Current goal | Previous identity | Teaching scope |
| --- | --- | --- |
| NESS | NESS | State/quality nouns and reviewed spelling changes |
| MENT | MENT | Noun formation; do not claim every base stays unchanged |
| FUL_LESS | FUL_LESS | Meaning contrasts in the reviewed whole words |
| ADJECTIVE_Y | New | Adjective formation, not arbitrary final y |
| AL | AL | Adjectives and their reviewed families |
| ITY | ITY | Quality/state nouns and word-specific transformations |
| LY_ALLY | LY | General adjective-to-adverb formation and spelling patterns |
| OUS_IOUS_EOUS | OUS | Adjectives and ending spellings; actual parts stay word-specific |
| ABLE_IBLE | ABLE_IBLE | Family clues and exceptions, not an absolute free-base test |
| ABLY_IBLY | New | Transfer from the related adjective after ABLE_IBLE |
| ATION | New | Verb-to-noun formation; legitimate overlaps reuse Dictionary facts |
| ION_NOUNS | TION and SION | -tion/-sion/-ssion choices, including /ʃən/ and /ʒən/ |
| ANT_ENT | New | Only -ant/-ent; no -ance/-ence/-ancy/-ency teaching goals |
| AGENT_ER_OR_AR | New | People/things performing an action; reviewed agent meaning required |
| CIAN_PEOPLE | New | People/occupation families and the -cian spelling pattern |

`TION` and `SION` both feed `ION_NOUNS`; neither is indiscriminately moved to
`ATION`. A reviewed word can demonstrate both goals, with one shared meaning,
pronunciation, morphology and family approval and separate lesson bindings.
`LY` and `OUS` have explicit successor mappings. Six existing goals keep their
keys. Historical identities remain readable; they are not assignable goals
after the environment cutover. Existing -cial/-tial catalogue entries remain
separate. This change adds no -cious/-tious skill.

The curriculum follows the distinctions in [DfE English Appendix 1, printed
pages 12–14 and 18–19](https://assets.publishing.service.gov.uk/media/5a7ccc06ed915d63cc65ce61/English_Appendix_1_-_Spelling.pdf).
The rare agent spelling -ar is word-specific; it must not admit relational -ar
or unrelated matching final letters. [Quinion's original affix reference](https://www.affixes.org/-ar2.html)
distinguishes such cases. References verify the teaching distinctions; their
word definitions are not imported as licensed content.

## Canonical content and lesson decisions

The typed configuration is `lib/adle/morphology/suffix-curriculum.ts`.
Canonical published Dictionary snapshots remain the authority for all target,
practice and introduction word facts. Letter cuts may cross morpheme
boundaries, but never replace approved true parts or transformations.

New introductions print canonical word sums. Pattern lessons use “ending”
copy, avoiding claims such as mystery + ious or music + cian. The runtime uses
the frozen curriculum marker and reviewed reflection prompt. Historical
snapshots without that marker keep their previous runtime interpretation.
Three-form groups retain two guided splits and four word builds. Incorrect
spellings are not presented as valid alternatives for the selected word.

For ABLY_IBLY, a full reviewed adjective anchor can supply its own meaning.
Where the analysis instead uses smaller parts, the publisher loads the related
adjective's approved meaning and family, freezes those shared source facts,
and checks them atomically at publication. Missing or ambiguous adjective
facts block publication. They are not guessed from the root gloss. Unrelated
adjective sense edits do not create changed-import work for the selected
meaning.

No shared facts for argument, noticeable, famous, mysterious, slow/slowly,
payment, respectable, responsible or other existing words are rewritten by
this migration. Existing approval and family identities are retained.

## Migration and learner continuity

`scripts/refactor-suffix-curriculum.mts` currently writes **staging only** and
defaults to a rollback proof. It refuses Production. Versioned SQL installs
environment-scoped aliases and service-only before/after receipts. Aliases
are activated separately from reader installation.

- Active resolver mappings keep their IDs, spelling identity, visibility and
  enable evidence; only their skill ownership and provenance metadata move.
- Unissued pending needs move to the successor. Collisions retain one current
  need, all distinct sources, reteach demand and a parent-review hold.
- In-flight/awaiting-review records, issued JSON, attempts and rewards are
  preserved. Historical evidence is projected to the successor and deduplicated.
- Existing approved relationships and unchanged, unambiguous meaning choices
  are inherited with source provenance. Conflicting choices remain for review.
- Old exclusions veto the successor until a later explicit reassignment.
  Renaming a skill never approves a missing resolver mapping or missing facts.
- New probe, ejection, slippage and stretch intakes use the current identity.
  Parent source rows retain the skill originally approved; current intake
  interpretation and admission use the recorded curriculum identity.

The fresh Production read-only audit found 21 resolver mapping records,
16 ADLE needs (12 awaiting review and four pending), seven legacy learning
records, and one LY intake waiting for a visible mapping across the four
retiring keys. These are a pre-release inventory, not a Production migration.

## Levelling

Word complexity levels, active overrides and learner word evidence are
unchanged. Allocation cells are rebuilt from distinct, approved, non-contrast
ordinary words at their effective levels. Counts from TION and SION are not
added together; overlapping words count once. Empty levels are explicit and
the existing bottom-up security gates remain in force. No average or inherited
maximum creates mastery. The same projection feeds composer and parent views.

The first staging cutover registered nine new profiles, inherited 16 reviewed
relationships and three unchanged meaning selections, moved four unissued
needs and wrote 45 allocation cells for the active three-level banding version.
Subsequent refinements update configuration metadata idempotently. A separate
collision fixture proves source retention and parent holds inside rollback.

## Verification and editorial handback

Per-slice source SHAs and final per-skill receipts are recorded below. Ignored evidence lives under
`outputs/suffix-curriculum-20261205/`.

The all-skill proof uses real staging database/authentication and actual import,
publisher, shared compiler, persistence and named Finish functions, with Next
cache/navigation/after adapters for CLI execution. Disposable words and learners
roll back. It is not a browser or real learner proof, and tests no audible
playback. Sequential fixtures avoid artificial DDL lock collisions.

| Verification | Evidence |
| --- | --- |
| Identity, exclusions, distinct-word levels and no invented mastery | suffix-curriculum-regression.ts |
| Three forms, actual morphology and rendered canonical sums | suffix-curriculum-regression.ts |
| Existing eight canonical readers | completed-suffix-canonical-regression.cjs; 32 target cases |
| Existing ten suffix compiler profiles | shared-authority regression; 640 ordered selections |
| Duplicate needs, retained sources, parent hold and in-flight row | migrator --proof-fixtures |
| Unchanged migration rerun | migrator rollback with no changed rows |
| All fifteen workbook/Publish/Finish/retry paths | verify-suffix-curriculum-all-staging.mts; 15/15 passed |
| Rollback/republish and immutable issued snapshot | merged ION_NOUNS and ABLY_IBLY fixtures |
| Production runtime/learner proof | Not performed; no release authority |

The broad shared compiler regression has an existing Prefix IN_IM_IL_IR
`illegal_en_gb` parity failure. It was reproduced with the original shared
compiler from baseline 49ac7c311a914a555213435db75e00327b314c4f. The focused
suffix checks are reported separately; this is not presented as a passing
whole-repository regression.

The six genuinely new goals have suggested review words in the typed
configuration. Suggestions are not assignments or editorial approvals. New
real-word pools need Dictionary facts and lesson connections through Bulk
review; prefilled workbooks must use fresh approved facts. Existing reviewed
facts are reused, not sent back for redundant approval. Staging structural
proofs do not make unreviewed English words Active in Production.

The project default Preview environment pointed at Production during this
audit. Any task Preview must explicitly use the staging Supabase project and
staging admin allowlist, with the AI release hold enabled. Production alias,
main auto-deployment setting and project-level release hold remain untouched.

## Fresh editorial inventory

The read-only Production export scoped 56 existing suffix members and the 24
proposed new-goal words (69 existing canonical word IDs across those lists).
51 of the 56 original members have modern approved sense, morphology and family
records. This is shared-fact coverage, not a native publication readiness claim.
The five without that modern set are confusion, decision, division, expansion
and education. Their older fields are prefilled as review material without
conferring approval.

| Goal | Original members | Proposed words | Modern shared facts in this list |
| --- | ---: | ---: | ---: |
| NESS | 4 | 0 | 4 |
| MENT | 5 | 0 | 5 |
| FUL_LESS | 6 | 0 | 6 |
| ADJECTIVE_Y | 0 | 4 | 0 |
| AL | 4 | 0 | 4 |
| ITY | 5 | 0 | 5 |
| LY_ALLY | 4 | 0 | 4 |
| OUS_IOUS_EOUS | 4 | 0 | 4 |
| ABLE_IBLE | 16 | 0 | 16 |
| ABLY_IBLY | 0 | 4 | 0 |
| ATION | 0 | 4 | 3 |
| ION_NOUNS | 8 | 0 | 3 |
| ANT_ENT | 0 | 4 | 1 |
| AGENT_ER_OR_AR | 0 | 4 | 2 |
| CIAN_PEOPLE | 0 | 4 | 4 |

The ignored `outputs/suffix-curriculum-20261205/suffix-review-pack.zip` contains
fifteen native prefilled import workbooks, the scoped audit and review notes.
Lesson-use choices remain Review, with preserved explicit exclusions marked No. Suggested vocabulary is not assigned or
approved. Missing shared facts for proposals include rainy, windy, sunny,
cloudy, comfortably, noticeably, reliably, responsibly, observant, hesitant,
decent, liar and inventor, as well as education above. Existing approved facts
for the remaining proposals can be reused, subject to word/sense-specific
lesson eligibility. In particular, CIAN and agent spellings still require the
correct morphological and semantic source, not just matching final letters.

The original bulk-review rollout should resume with the fresh workbooks and
unresolved assigned words visible in Bulk review. Resolve missing shared facts
and families once in the Dictionary, then make the lesson-specific meaning/use
choices and Publish. Do not infer canonical runtime activation from a workbook
or a modern shared-fact record. Production remains on its previous canonical
suffix cutover (ABLE_IBLE only) until an authorised bounded release.

## Final staging proof matrix

Each row passes actual native workbook import of four genuinely new synthetic
words, existing-family resolution and inherited anchor meaning, Publish and lost
acknowledgement retry, canonical target/practice/introduction readers,
shared-authoritative compilation, named Finish, duplicate-attempt retry, reload
and unchanged workbook reimport. The fixtures roll back and use the CLI Next
adapters described above. Source commits remain attached to their original
receipts rather than relabelling old tests as newly run.

| Skill | Full flow | Old workbook contexts | Rollback / republish | Proof commit |
| --- | --- | --- | --- | --- |
| NESS | Passed | — | Shared publisher path; not repeated per skill | `5414b691` |
| MENT | Passed | — | Shared publisher path; not repeated per skill | `5414b691` |
| FUL_LESS | Passed | — | Shared publisher path; not repeated per skill | `5414b691` |
| ADJECTIVE_Y | Passed | — | Shared publisher path; not repeated per skill | `5414b691` |
| AL | Passed | — | Shared publisher path; not repeated per skill | `5414b691` |
| ITY | Passed | — | Shared publisher path; not repeated per skill | `5414b691` |
| LY_ALLY | Passed | LY | Shared publisher path; not repeated per skill | `5414b691` |
| OUS_IOUS_EOUS | Passed | OUS | Shared publisher path; not repeated per skill | `5414b691` |
| ABLE_IBLE | Passed | — | Shared publisher path; not repeated per skill | `5414b691` |
| ABLY_IBLY | Passed | — | Passed, then Finish/retry/reload again | `47b604cf` |
| ATION | Passed | — | Shared publisher path; not repeated per skill | `47b604cf` |
| ION_NOUNS | Passed | TION, SION | Passed, then Finish/retry/reload again | `47b604cf` |
| ANT_ENT | Passed | — | Shared publisher path; not repeated per skill | `67ef8756` |
| AGENT_ER_OR_AR | Passed | — | Shared publisher path; not repeated per skill | `b175e53c` |
| CIAN_PEOPLE | Passed | — | Shared publisher path; not repeated per skill | `b175e53c` |

AGENT_ER_OR_AR additionally passes a real partial upload: three passing words
are saved, a relational -ar row remains Needs review, and a corrected workbook
reuses the three saved approvals. It also verifies the reviewed source -er /
surface -ar case through bulk validation. This does not approve real liar facts.
The live affix catalogue’s relational -ar meaning is never repurposed as an
agent meaning. Comparative -er is excluded.

The final content repair freezes a canonical word sum per current curriculum
word and uses it after word-building, including spelling changes. A teaching
letter cut is never labelled the completed canonical word sum. The focused
mysterious regression and fresh ANT_ENT, AGENT_ER_OR_AR and CIAN_PEOPLE
payload/Finish proofs cover this field. Legacy snapshots without the new
curriculum marker retain their existing source interpretation.

A final collision proof retained a parent hold, all three source references and
one byte-identical in-flight need; its transaction rolled back. The final
ordinary migrator rerun reported zero changed rows, zero word approvals, zero
issued lessons rewritten and zero Production writes.

The unmodified shared free-base-family creation workflow was not newly
re-proved for every suffix. The suffix proofs use an existing approved free-base
family; ABLY_IBLY also reads the approved complete adjective meaning. Real
vocabulary publication still needs its selected meanings, correct family links
and final native eligibility review. Browser interaction, audible playback and
real learner evidence are outside these synthetic CLI receipts.

## Exact Preview and authenticated HTTP readback

Final application source: `b175e53c7dc4ab216a8a6229442bdee55aee29b0`.

[Staging Preview](https://scarletts-spells-8sx8pgkeg-leesanderson1992-hashs-projects.vercel.app) — deployment
`dpl_DmYAKnJwQfjo5yKSxDiuB4u25PZM`, READY, Preview target. Both build and
runtime were explicitly supplied with the staging Supabase project, staging
admin allowlist and AI release hold enabled. Vercel deployment metadata matches
the exact source SHA and staging environment. No global Preview or Production
environment settings were changed.

All fifteen skills returned authenticated HTTP 200 for the blank workbook,
Active pool export and Bulk review preview page. Each exported canonical ID set
exactly matched the actual native selectable set. Persistent staging pools are
FUL_LESS: 6 and ABLE_IBLE: 4; the other thirteen are empty after disposable
proof rollback. This is the actual current staging canonical coverage, not a
claim that all real vocabulary is published. The sixty new synthetic target/
practice words used by the fifteen proofs do not remain in the Dictionary.

Authenticated default Bulk review pages separately retained all unresolved rows
with word-editor links for LY_ALLY (4), OUS_IOUS_EOUS (4), ION_NOUNS (8) and
ABLE_IBLE (4). Thus all sixteen inherited words in the three renamed/merged
goals remain visible while non-Active. No approval or publication was performed
by these HTTP checks. They are HTTP checks, not browser interaction.

The public Production alias was freshly rechecked and still resolves to
`dpl_2TpdMsiyaUztaZesA8efKmm7919U` / released SHA
`fa1f27073a814b869221a9f19304328be7509d6e`. Production catalogue, mappings,
learner rows, Dictionary facts, AI policy/scheduler and alias were not changed.

## Handback to the original bulk-review rollout

- Use the final key mapping above; ANT_ENT covers only -ant/-ent. Preserve the
  historical key aliases and the reviewed source identities when cutting over.
- Reuse the 51 modern shared fact sets. Review the five flagged original words
  and the proposed vocabulary; make only genuine lesson-specific choices.
  ABLY_IBLY needs its approved related adjective meaning, not a guessed root
  gloss. Missing resolver authority remains a blocker, including the audited LY
  candidate; a skill rename does not authorise it.
- The staging structure/merge and levelling implementation is ready for review.
  Real-word lesson publication and editorial selections are still pending;
  the synthetic proofs do not make the empty real-word pools Active.
- Before any Production cutover, obtain task-specific authority, re-audit current
  learner/mapping state and build an isolated bounded release from live main.
  This working branch contains other unreleased work and must not be deployed
  wholesale. The current migration runner deliberately refuses Production.
- Then use the exact-SHA Production candidate/public AI readback, promotion,
  monitor and natural scheduler/ledger gates in AGENTS.md. Preserve the release
  hold and disabled main auto-deployment. No Production release gate is claimed
  complete by this staging work.

The final scoped exclusion audit found three distinct preserved pairs: happily
and comfortably in old LY (now LY_ALLY), and national in old TION (now
ION_NOUNS). Happily is marked No in the LY_ALLY workbook. Comfortably is only
a proposal for the distinct ABLY_IBLY goal, and national remains an AL profile
member; neither other-goal row cancels its old exclusion. Six database records
(two records per pair: current decision and bulk exclusion) support these three
deliberate exclusions. No reassignment was performed.

## -ly/-ally lesson review follow-up — 7 December 2026

The owner-authored compact teaching pages, canonical adjective grouping and actual Chrome Finish/reload proof are now ready in staging. See [the detailed -ly/-ally receipt](ly-compact-and-adjective-transfer-staging-2026-12-07.md) for the final exact SHA, 16-word staging pool, unchanged import, export equality, preservation checks and separate unanswered owner review. Lesson approval is pending. The synthetic staging happily test does not authorise restoring its deliberately excluded Production LY assignment; the earlier Production exclusions remain release constraints.

## -ous/-ious/-eous lesson review follow-up — 7 December 2026

The owner approved -ly/-ally and supplied the OUS teaching pages, then explicitly agreed to move glory → glorious to the y → i rule. The [OUS staging receipt](ous-compact-and-spelling-reminders-staging-2026-12-07.md) records the 12-word native pool, two frozen whole-word reminders, unchanged workbook import, publication, smaller-window correction and complete final Chrome Finish/reload proof. OUS lesson approval is pending; Production and the deferred bulk word review remain unchanged.

## ABLE/IBLE and ABLY/IBLY follow-up — 7 December 2026

The owner approved OUS after the canonical spelling-ending changes, supplied ABLE and then ABLY, and requested joint actual-lesson approval. The [ABLE receipt](able-ible-compact-staging-2026-12-07.md) records the completed stacked-layout Chrome Finish/reload proof and preserved owner Build progress. The [ABLY receipt](ably-ibly-compact-staging-2026-12-07.md) records the seven-word staging publication, four compact chain cards, two stacked rules, full-adjective transfer, exact canonical activity meanings, unchanged import/export checks and server Finish/retry proof. ABLY browser Finish/sign-in is pending restored Mac/Chrome access; do not report it complete or request final approval yet. Same ABLY key and ABLE prerequisite/levelling remain; no new migration. Production and deliberate old-LY exclusions remain unchanged.

The ABLY browser follow-up is now complete: final source 4a64ea330d7a6c974b3a9198e194800e4d991975, Preview dpl_9S1SVLGAr6w5hWNVp3YnGaTjseby. Two bounded defects were repaired (empty appended tail in whole-word Build replacement validation; identical checkpoint replay after reload). Final fresh Chrome Finish/reload/reopen, post-reload server checkpoint advancement, ten immutable snapshots and exact 14-event verifier passed. See the final section of the ABLY receipt for identities, the separately recorded owner-tab concurrency observation and the verified review URL. ABLE and ABLY actual-lesson approvals remain pending; preserve the owner's now-active review work. Production remains outside this authority.


## ATION follow-up — 8 December 2026

The owner approved ABLY/IBLY and supplied the ATION teaching pages and canonical meaning choices. The [ATION staging receipt](ation-compact-and-meaning-choices-staging-2026-12-08.md) records the ten-word staging pool, shared action/process/result choices in Bulk, individual editor and actual workbook downloads, complete full-verb activities and final exact-Preview Chrome Finish/reload/reopen proof. Source ca6cd4ea1dc68a359be2d104c1b2a54927ae3a3d, deployment dpl_4kh2vaCqSbZ3XHnCYFBJ1BXyzEuW. Owner ATION review is signed in on page 2 and awaits actual-lesson approval. The existing ATION identity and levelling are retained. Production release and bulk word review remain separate; no Production mutations were performed.


## ATION/ION separation correction — 8 December 2026

The owner removed the -ate rule and replaced celebration with experimentation. New ATION selection now requires canonical ation; celebration/education/decoration are explicitly deassigned from ATION while canonical facts and issued lessons are preserved. The [boundary-correction receipt](ation-ion-boundary-staging-2026-12-08.md) records the eight-word published pool, three rules, actual workbook/export checks, server Finish/retry proof, fourteen preserved snapshots, and exact Preview 5f4d1da6 / dpl_7bo3Att98obxXM1ULr1bdUdDWST6. Final fresh browser walkthrough/sign-in remains pending because browser attachment failed and native fallback was interrupted by a user Chrome change. Do not claim this revised Preview's browser Finish proof complete or overwrite the existing owner lessons.

## ANT/ENT and recovered ATION proof — 8 December 2026

The owner approved revised ATION and supplied ANT/ENT only (no ance/ence/ancy/ency). The [ANT/ENT receipt](ant-ent-compact-staging-2026-12-08.md) records six published staging activity words, four compact examples, four stacked rule boxes, canonical frozen family clues/references, full-base Build changes, actual workbook/new-word/family/unchanged-import publication checks and final Chrome Finish/reload/reopen proof. Exact tested source 4ece9e1fe348edfdbdf4dc9e99026b03958c38b8, Preview dpl_6PK5yohpqkgp4nCJduSyFQM2bUaQ. Sixteen immutable snapshots and exact fourteen QA events passed. The separate ANT/ENT owner review is signed in on page 2 and awaits approval.

Restored browser access also allowed the recorded revised ATION QA to finish on that exact Preview. Its [updated boundary receipt](ation-ion-boundary-staging-2026-12-08.md) supersedes the earlier browser blocker with actual named Finish/reload/reopen, fourteen preserved snapshots and exact-event verification. No owner answers were entered. Existing skill identities and levelling are retained; this slice needs no resolver/history merge. After ANT/ENT approval, the remaining lesson reviews are agent ER/OR/AR, ION_NOUNS and CIAN. Production release and bulk vocabulary review remain separate and unauthorised here.

## Agent suffix lesson and ANT/ENT approval — 8 December 2026

The owner approved ANT/ENT with explicit a sound = -ant and e sound = -ent headings. Those headings were verified in the actual existing review without changing its answers. The [agent suffix receipt](agent-suffix-compact-staging-2026-12-08.md) records fifteen published staging words, four compact examples/four stacked rules, full-base transformations, canonical meaning and family safeguards, actual workbook/new-word/resume/Publish/rollback checks and complete final Chrome Finish/reload/reopen proof. Exact final source f8f7e5eed4ec8417db51949ad111751a61d061f3; Preview dpl_7d6irSHZ7QJMfSwinUc5dbc5MebS. Eighteen immutable snapshots and exactly fourteen QA events passed; the separate owner review remains unanswered and signed in on page 2.

Agent lesson approval is pending. ION_NOUNS and CIAN_PEOPLE are the remaining lessons after that review. The existing agent identity, resolver mappings, learner history and levelling are retained; this content slice needs no new migration. Production bulk word review and release remain separate and unauthorised here.

The owner then requested rules for every agent spelling change. The revised page retains three suffix-choice boxes and gives just-add, drop-e, doubling and consonant-y → i their own condition-and-example boxes. Source 8d1100e4 / Preview dpl_CZCXmYLu6FNfVwuLWiZMnFPd2rcv passed full actual Chrome Finish/reload/reopen and twenty-snapshot/exact-fourteen-event verification. The new owner review is signed in on the seven-rule page 3; older reviews and canonical word facts are preserved. See the final section of the agent receipt. Approval remains pending; no Production authority was exercised.


The owner then merged the three agent suffix-choice rules into one and requested coloured boxes throughout. Source 3b4c84dc / Preview dpl_AYMoQT1eerqRcLoVAX98cQtZhkVZ now has one choice box and four separate spelling rules. All six boxes, including the closing reminder, were verified pink/lilac/cyan in actual Chrome. Full synthetic Finish/reload/reopen and twenty-two immutable snapshot/exact-fourteen-event checks passed. A fresh unanswered owner review is signed in on page 3; see the latest result in the agent receipt. Canonical facts, mappings, learner history and levelling are unchanged. Agent approval is pending; ION_NOUNS and CIAN_PEOPLE remain next, with Production release and bulk review separate.


The owner selected Clear transformation cards for agent Rule 1. Exact source 4785cf31 / Preview dpl_2QZsM2ugoK1kApkGu3PeLGYFZ8J2 displays three coloured ending columns with two canonical before/after pairs each and a Most popular badge on -er. Full actual Chrome synthetic Finish/reload/reopen, twenty-four immutable snapshot hashes and exact fourteen-event verification passed. The new unanswered owner review is signed in on page 3; see the latest agent receipt for identities and limits. No shared fact, mapping/history/levelling or Production changes. Agent approval remains pending; ION_NOUNS and CIAN_PEOPLE follow.


## Agent approval and ION staging review — 8 December 2026

The owner approved the agent lesson and supplied ION teaching content, then explicitly removed Rule 4 and every word ending in -ation. The [ION receipt](ion-compact-and-shun-staging-2026-12-08.md) records fifteen published staging words, three compact coloured rules, canonical full-verb/true-root handling, an owner-approved Southern England /ʃən/ clip beside slide 2's title, actual workbook/new-word/family/resume/Publish proofs, exact audio hashes and final actual Chrome Finish/reload/reopen. Source 373d36cf82af47291dce9a398bc18988e07e719e / Preview dpl_5E8e3NxmPGhEL3myRVP9JJSN9YNS. Twenty-nine immutable snapshot hashes and exactly fourteen final-QA events passed. The separate owner review is signed in on slide 2, with zero answers entered.

Existing staging TION/SION aliases, resolver/learner rows and levelling were preserved; no new identity merge. Celebration, education and decoration are explicitly deassigned from new ION work under the latest owner direction, without rewriting their facts or historical lessons or restoring their earlier ATION exclusions. ION actual-lesson approval is pending; CIAN_PEOPLE follows. Production release and deferred bulk vocabulary review remain separate and unauthorised.

## ION approval and CIAN preparation — 8 December 2026

ION is owner-approved. The final CIAN lesson is being prepared with four compact discovery cards, three coloured rules and the exact approved /ʃən/ recording. The owner requested replacement of optics/technique examples; their approved Dictionary records remain unchanged. See [the CIAN receipt](cian-compact-and-shun-staging-2026-12-08.md) for canonical ian/ician versus cian spelling treatment, full-base publication checks and staging evidence. Production release and deferred bulk word review remain separate.

The [CIAN exact-Preview receipt](cian-compact-and-shun-staging-2026-12-08.md) now records source 14adc7bd / dpl_EJFiAgHvt3pxxKyQfrNhqpe8amq8, seven native words, actual workbook/new-word/family/Publish/unchanged-import/rollback checks, preserved true parts and full-base transformations, reused approved sound and complete Chrome Finish/reload/reopen. The verifier passed 31 immutable hashes, fourteen QA events, saved reflection and completed checkpoint version 43. One late post-completion checkpoint was correctly rejected by the authority guard and is explicitly recorded; the window is not described as error-free. The unanswered owner review is signed in on slide 2. CIAN approval is the remaining lesson review; Production release and deferred bulk vocabulary review remain separate.


## Original-chat handover — all lessons approved, 8 December 2026

The owner approved the final actual CIAN lesson: “This is great, this is now approved.” All fifteen suffix lessons are now approved for their teaching content/design and reviewed activity direction. Resume the original Production word bulk-review objective; do not restart lesson-copy approvals. Approval does not confer blanket approval on Production word facts, all staging proposals or a Production deployment. No suffix refactor release or Production data migration was performed in this chat.

### Workspace and evidence

Use the existing checkout `/Users/katiesanderson/Documents/Scarletts Spells/scarletts-spells`, branch `fix/prefix-publish-resume-20261203`; no new worktree solely because of the handover. Read AGENTS.md and relevant installed Next guides before implementation. No subagents unless the owner authorises them. This branch contains other unreleased work: never deploy it wholesale.

Latest tested runtime source: `14adc7bd19605e8da504831bcc696677a015bb7c`; final CIAN Preview `dpl_EJFiAgHvt3pxxKyQfrNhqpe8amq8`, https://scarletts-spells-3fdf69jhu-leesanderson1992-hashs-projects.vercel.app ; qkp staging, shared_authoritative, intended canonical suffix readers, AI hold enabled, no aliases. Documentation-only evidence HEAD before this handover was `20ef7dd1d749dda077e0ed0000071d5905581acc`; recheck current HEAD/cleanliness. The final CIAN receipt contains the review link and exact QA identity. Do not substitute documentation HEAD for the tested runtime SHA.

This document holds the complete identity/levelling migration description and chronological per-skill receipts. Later explicit decisions and final receipt sections supersede earlier pending statuses. All fifteen native synthetic workbook/import/Publish/Finish/retry paths passed using real staging functions/DB and mocked Next/admin hooks. Later actual Chrome checks are recorded separately by slice; do not relabel old tests as an all-fifteen browser run on the final SHA. Final CIAN actual Chrome passed named Finish, Build reload/resume, completed reload/dated reopening, 31 immutable snapshot hashes, exactly 14 events, four correct dictation targets and one reflection. One post-completion checkpoint authority rejection is recorded; do not claim its whole log window was clean or weaken the completed-assignment guard. Synthetic/source-known answers are not real learner evidence.

### Final identities and non-negotiable curriculum decisions

Use the fifteen keys in the approved table above, all prefixed `D4_MOR_SUFFIXES_`. The four retiring-key mappings are LY → LY_ALLY, OUS → OUS_IOUS_EOUS, and both TION/SION → ION_NOUNS. NESS, MENT, FUL_LESS, AL, ITY and ABLE_IBLE retain keys. The six new goals are ADJECTIVE_Y, ABLY_IBLY, ATION, ANT_ENT, AGENT_ER_OR_AR and CIAN_PEOPLE. ANT_ENT is the final name; do not use the initially proposed ANT_ENT_FAMILIES or teach ance/ence/ancy/ency here. Existing cial/tial provision remains separate; no new cious/tious lesson was added.

The owner's final ATION/ION separation supersedes earlier overlap proposals: ATION requires the actual canonical suffix ation, its -ate rule was removed, and experimentation replaced celebration. ION teaches tion/sion/ssion and excludes **every word ending in ation**, including celebration/education. Preserve canonical facts and historical issued lessons when deassigning. Check proposed new assignments against these final boundaries.

ABLY follows ABLE and uses the complete related adjective. General LY_ALLY remains separate. Reliable is the adjective used for the reliability teaching step; the deeper rely + able + ity analysis is preserved. Agent er/or/ar requires an action-performing noun sense, not comparative er or unrelated final letters. CIAN is a person spelling pattern; music + ian is preserved, beautician uses beauty + ician with its reviewed change, and politician retains polit + ic + ian while a frozen approved politics noun supplies the complete teaching base. Technician remains technic + ian and is excluded from the CIAN lesson examples; optics/optician were also removed from that lesson's examples rather than changing their shared facts.

### Approved presentation and canonical meaning behaviour

Keep the standard “What is a suffix?” page. The selected compact/example-card designs, themed coloured rule boxes, whole-base displays, visible spelling changes and concise word-sum cards are approved. Do not reintroduce the small inline Adie or the redundant animation caption/duplicate result removed during -y review. Build, Cleaver and Cover must agree on the canonical spelling-ending view while true parts/transformations remain intact. In particular, courage + ous is unchanged; its visible ending eous does not imply adding eous or inventing a transformation.

NESS's activity uses plain “Being ” before the unchanged base definition, with no special highlighting. MENT uses the word's reviewed suffix meaning (The act of / The process of / The result of) and canonical meaning frame. ATION uses The action of / The process of / The result of plus the reviewed base verb's -ing form; these choices must be available in Bulk review, individual editor and actual downloaded workbook. ABLE uses the actual selected word definition at the owner's request; the owner plans to standardise definitions. Other activities must retain their approved canonical frames rather than inventing definitions from a root gloss.

The owner approved British sound-only recordings: OUS /əs/, soft g /dʒ/, and shun /ʃən/. The shun clip is reused for ION and CIAN. Keep the exact approved assets and credits. Device-voice and rejected Google “is”/“J” candidates are superseded and must not be released. Byte/playback-event checks are distinct from the owner's listening approval.

### Resume Production bulk review in this order

1. Recheck actual Production alias, deployed SHA, current flags/canonical-reader coverage, schema and assigned/native pools. The earlier ABLE_IBLE-only canonical activation is historical evidence, not a claim of the current live state. Scope/batch reads; do not load all words/lessons merely to render one page. Old inventory/workbook ZIP and the original 15-word Google Sheet are stale. Refresh from current approved facts.
2. Produce a per-skill matrix covering assigned words, native selectable IDs, exclusions, chosen senses, missing shared facts/families, intro/rule/practice dependencies and publication state. Distinguish existing approved facts from genuinely missing editorial decisions. Flag legacy-only analyses, unresolved/ambiguous complete-base sources and invalid activity meaning choices. Earlier counts (51/56 modern members and 21 resolver mappings, etc.) are dated inventories requiring refresh.
3. Prepare native prefilled review workbooks from that fresh state. The intended workflow is bulk assign → one prefilled workbook → correct missing facts/resolve families → Publish once. Reuse approved facts once in the Teaching Dictionary; lesson controls hold only genuine teaching choices. Keep blank workbooks available. Assigned unresolved/non-Active words must remain visible in Bulk review with blockers/editor links. Active export must exactly equal native selectable IDs. Unchanged imports retain Active; changed facts revalidate. A workbook's existence is not proof of runtime activation.
4. Review the actual Production words with the owner, including introductory/rule/practice dependencies, and resolve editorial gaps. Staging proposal facts are not automatically transferable approvals. Enjoyment's suffix-gloss issue was explicitly queued in the MENT receipt; recheck its current record. Preserve argument's approved definition (“A disagreement, or reasons given to support an opinion.”), noticeable's latest wording (“Able to Easily see or recognise”), slow adjective/slowly adverb, payment's existing pay family, and reviewed famous/mysterious/respectable/responsible facts. Do not repeat approvals already granted. Respectable /rɪˈspek.tə.bəl/ and responsible /rɪˈspɒn.sɪ.bəl/ were specifically approved.
5. Prepare the bounded Production identity migration from fresh inventories. Current migrator `scripts/refactor-suffix-curriculum.mts` intentionally refuses Production; do not blindly remove its guard or rerun private fixtures. Preserve resolver IDs/visibility/evidence, pending-need provenance, collisions/reteach demand/parent holds, in-flight/awaiting-review records, issued JSON, attempts/rewards and deliberate exclusions. Historical evidence projects/deduplicates to successors without rewriting old lessons. Rebuild allocations from distinct approved non-contrast ordinary words at effective levels; preserve overrides and evidence; never sum overlapping TION/SION counts or manufacture mastery. Bound roots remain support entries.
6. Complete bounded staging verification for the exact proposed release: actual downloaded workbooks, genuine new words, invalid choices, partial save/resume, family creation/resolution/inherited meanings, unchanged reimport, actual Publish/rollback/republish where relevant, frozen target/practice/intro facts, shared_authoritative compiler and browser named Finish/reload/retry with no duplicate attempts. Use per-skill final receipts to avoid inventing coverage or rerunning unrelated checks. The broad compiler suite has a documented pre-existing IN_IM_IL_IR illegal_en_gb parity failure; report focused suffix results separately unless that independent defect is resolved.
7. Only after fresh task-specific Production authority, build an isolated release tree from current live main plus bounded approved changes. Follow AGENTS.md exact-SHA Production candidate/AI approval/readback/alias/scheduler/ledger gates. Build Production with --prod --skip-domain and promote the tested build, not a rebuilt Preview. Preserve project hold and disabled main auto-deployment. No manual context-recovery POST. Verify exact identity, pools/export/queue, monitor, logs and natural scheduler delivery after cutover. Standing unchanged-AI permission is not blanket Production rollout authority.

All task Previews must explicitly point to staging qkp and its admin allowlist; the earlier default Preview configuration pointed at Production. Keep credentials/private evidence private. `.tmp` helpers and `outputs` are environment/word/SHA-specific fixtures; inspect before adapting. Preserve current approved facts, family IDs, selected senses/pronunciations and all issued immutable snapshots. Leave the checkout clean after bounded changes.
