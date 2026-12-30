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

Full workbook import and protected Preview/native browser checks are still in
progress. The named child proof must reach Finish, stale-tab retry, reload and
verification. Any disposable route-scope extension must be restored afterward.
Evidence: outputs/adle-family-alignment/book-car-cat-dog-staging/. Production
was accessed for read-only source/baseline checks only; its application, data,
release controls and scheduler remain untouched.

The three other-thread dirty documents remain excluded: decision-log.md,
adle-daily-assignment-composer-contract.md and
adle-ready-lesson-selection-fix-2026-12-28.md.

The first admin browser pass reproduced an intermittent word-scoped root-language
RPC timeout while opening Cat. Its POST read was absent from the editor’s
existing bounded retry allowlist. A focused regression reproduces the failure;
adding this named read retains the two-attempt deadline, exact request and
write/authentication exclusions. The repaired Preview restarts the four-word
browser proof from the beginning. No root/family data rules change.
