# Book, Car, Cat and Dog — reviewed equivalence staging trial

Owner approval: test all four merges in staging, keep the newer families, put
older records under History, preserve workbook keys, lessons, levelling and
Bookshelf’s independent Shelf link. No Production changes are authorised here.

Authority: [canonical word map](../contracts/canonical-spelling-word-map-contract.md).

The existing exact-facts equivalence path remains unchanged. A separate explicit
`reviewed_equivalent_base_meaning` decision records the two current meanings,
both pronunciation objects and both whole-base analyses. The succession binds
the decision to its word, old/current family keys, reviewer and source. Only
stress-marker/slash/space formatting may differ in IPA; word class, sound
symbols, syllable count, stress pattern and example target must agree. A changed
meaning, pronunciation or analysis invalidates the mapping. The identity
resolver then requests review before creating another family edition. This is
a reviewed decision, not automatic similarity matching. No meaning or
pronunciation record is normalised or removed.

Migration 20261230190142 was created with the Supabase CLI. It is installed in
staging only. The regression first reproduced the existing rejection, then
proved all four mappings, tamper/staleness rejection, reviewer/source/key
binding, immutable history and service-role-only validation in rollback tests.

Staging already had older meaning-specific family keys in addition to the
newer reviewed families. Four labelled Production-key compatibility records
were added, preserving both Production key formats and the extra staging keys.
The four existing Production levelling identities and their members/aliases
were mirrored as labelled staging fixtures, then kept unchanged through each
merge. Existing staging groups and unrelated links were preserved. No existing
staging meaning, pronunciation, word parts, lesson binding or draft was
overwritten to prepare the proof.

The rollback rehearsal and staging data application both pass: one current
newer family per word; all 17 word/component links preserved; both Shelf links
unchanged; 12 old/current workbook keys resolve identically; original 420 saved
assignment snapshots preserved; native -s and -ves lesson selection/compilation
unchanged; proficiency results match using the same controlled evidence/date.
The retained keys are book_noun_review_base_family, car_noun_review_base_family,
cat_noun_review_base_family and dog_noun_review_base_family.

Full workbook imports pass for all four words using Production older keys,
additional staging older keys and current keys. A fourth complete import also
uses the older base meaning IDs. Each import preserves the selected native
lesson release and all meaning records; test imports were rolled back.

The protected staging Preview at application SHA
`00aebf7d7c8ca05201e66d5b34d661ed278370cb` passes all four native
Dictionary Family/History/reload checks. Bookshelf displays both Book and Shelf;
its two Shelf membership events are unchanged. The native workbook download
also passes.

The disposable native -s lesson containing books, cars, cats and dogs reaches
Finish, stale-tab Finish retry and reload. Its verifier confirms one completion,
22 attempt events, 12 skill routes, one reflection, six taught words and five
correct-word review schedules, with no duplicated evidence or rewards. One
intentional incorrect production/dictation answer stays pending. The four
teaching pages were traversed on the first browser attempt; the test resumed
from saved matching after correcting its regular-plural label expectations.
No learner checkpoint was injected or reset. Speech controls were exercised;
this is not an independent listening assessment.

The temporary test-child route-scope extension is restored through the native
revision API. The completed assignment remains readable after restoration.
All 420 original assignment snapshots, meaning/pronunciation/parts records,
lesson bindings/drafts, levelling groups/members/aliases and other route heads
remain unchanged. The single additional completed assignment belongs to this
labelled disposable staging child.

Checks: reviewed equivalence regression (11 grouped checks), shared family
identity regression (13 checks), bounded editor read recovery, TypeScript,
scoped lint and ADLE authority documentation check pass. The staging critical
security check is complete with no findings; the repaired Preview's error/fatal
runtime-log query returns no groups for this proof window.

Production readbacks confirm unchanged scoped family data and original 280
saved snapshots, absence of the new staging migration, and the existing public
application/scheduler SHA `4022b7152f66994246e9d11d8f91bf6fe31d3be0`.
No Production write, promotion or scheduler/control change was performed.

Preview: https://scarletts-spells-d2fs46u53-leesanderson1992-hashs-projects.vercel.app

Evidence: `outputs/adle-family-alignment/book-car-cat-dog-staging/`, including
`staging-apply.json`, `staging-verify.json`, `full-workbook-proof.json`,
`older-meaning-workbook-proof.json`, `admin-browser-proof.json`,
`native-s-finish-verification.json`, `staging-scope-restored.json`,
`completed-after-scope-restore.json`, `final-preservation.json`,
`production-preservation.json` and `production-readback.json`.

The three other-thread dirty documents remain excluded: decision-log.md,
adle-daily-assignment-composer-contract.md and
adle-ready-lesson-selection-fix-2026-12-28.md.

The first admin browser pass reproduced an intermittent word-scoped root-language
RPC timeout while opening Cat. Its POST read was absent from the editor’s
existing bounded retry allowlist. A focused regression reproduces the failure;
adding this named read retains the two-attempt deadline, exact request and
write/authentication exclusions. The repaired Preview restarts the four-word
browser proof from the beginning. No root/family data rules change.
