# Shared family relationship handling — staging trial

The owner authorised staging implementation and verification, with results for
review before release. Production changes are not authorised for this trial.
Authority: [canonical word map](../contracts/canonical-spelling-word-map-contract.md).

The first implementation slice makes saved exact-sense/component relationships
one shared read, while retaining the separate spelling projection and native
lesson admission. It adds no family, meaning, assignment, classification or
proficiency policy. A complete teaching base may retain deeper morphology;
separate component memberships and distinct meanings remain separate.

Migration `20261230202408` adds the bounded backend-only
`teaching_dictionary_reviewed_family_relationships_v1` reader. Each row retains
its approval, exact word/sense, current morphology, source/current family keys,
component, relationship kind and historical grammatical classification. The
existing spelling view is unchanged; its membership is carried explicitly as a
compatibility projection, rather than being called universal spelling usefulness.
Withdrawals, changed meaning, stale analyses and explicit removals remain excluded.

The canonical saved-irregular-plural adapter and both older environment-named
wrappers delegate to that shared read. Approved current noun meanings, current
family, exact whole-base morphology and changed plural spelling are still
required. There is no word-name whitelist or grammatical-provenance deletion.
A saved relationship still requires the native lesson’s reviewed choices,
binding, assignment, publication and current-fact checks. The adapter produces
the same staged cohort as before.

Reviewed meaning bundles retain their existing spelling-only `familyLinks`
projection for compatibility. They additionally carry the complete reviewed
relationships as read-only metadata. Every native review workbook can display
one optional read-only “Saved relationship (from Dictionary)” column, using the
same feedback function as the individual Family editor. Existing workbook keys,
meaning IDs and layouts remain supported. Editing feedback text cannot approve
a relationship or admit a word to a lesson.

The feedback separates saved kind, spelling explanation and lesson requirements.
It distinguishes retained base/root spelling, a verified canonical spelling
change, a changed whole form to learn, and an explanation needing review.
Historical derived/grammatical ambiguity, such as Led/Least, stays a review case.
Irregularity does not itself determine spelling usefulness. Existing Family
member/removal controls and compact task links remain in place.

The database regression reproduced feet/teeth’s hidden spelling-projection gap.
The shared reader returns all 1,765 existing spelling memberships unchanged plus
the two currently valid grammatical plural links. It rejects withdrawn/stale/
removed facts and unsafe scopes, and remains service-role-only. Tests roll back.

A before/after comparison using the previous application readers confirms all
five plural review pools and native compiled lessons are unchanged, as is the
32-word irregular-past review pool. All 180,096 word/skill group resolutions and
four fixed-evidence/date proficiency results match. This does not replace the
specialist verb-form, comparison, root or affix authorities, nor make every saved
family membership eligible for their teaching purpose. Broader adapter retirement
remains phased work after adoption and review.

Full workbook and protected Preview/native Finish verification are in progress.
Any disposable test-child scope extension must be restored. The pretrial
baseline contains 421 existing assignment saved-snapshot values; original
learner evidence and dictionary/registry/lesson records must remain unchanged.

Evidence: `outputs/adle-family-alignment/shared-relationships-staging/`.
The three other-thread documents remain untouched and excluded from commits.

The first native Preview reproduced a remaining contradictory empty-state
message: Feet showed its saved relationship, then “No reviewed family is linked”
below. The bounded follow-up changes only the Family display status/details to
recognise the selected meaning’s current reviewed relationship. It changes no
admission, writer or metadata facts. The fresh Preview repeats the native checks
and explicitly rejects that misleading empty message when a relationship exists.
