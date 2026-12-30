# Shared family relationship handling — staging trial

This dated receipt records the staging-only trial. The owner subsequently
authorised the separately verified
[Production release](shared-family-relationship-production-release-2026-12-30.md).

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

Verification is complete on the protected staging Preview at application SHA
`a270f4af38e275a5616f9bd57b152f2549ab2937`. Native browser checks pass for nine
meaning-specific Dictionary views: Actual, Actually, Books, Bookshelf, Feet,
Teeth, Women and both reviewed Looks meanings. Every view returns a 200 native
lesson-readiness response. The three irregular words’ workbook feedback exactly
matches their Dictionary feedback. Bookshelf retains its two component families;
the two Looks meanings retain separate memberships.

Eight complete native workbook imports pass in rollback transactions. They cover
all 15 currently published irregular-plural targets in both current and older
layouts, four-word workbooks for each regular plural route, older Book/Car/Cat/Dog
family keys, and a three-word irregular-past workbook with the optional column.
All selected meanings/pronunciations and current lesson releases/pools remain
unchanged. These are native service imports; browser checks exercise the real
workbook download and inspect its returned bytes without committing an upload.

A fresh labelled disposable learner completes all eight native irregular-plural
stages, including feet, teeth and women, through Finish, stale-tab Finish retry
and reload. The independent verifier confirms one completion, 28 attempt events,
12 skill routes, one reflection, six taught words, five correct-word review
schedules and no duplicate progress/rewards. One deliberate incorrect target
stays pending. Speech controls were exercised; this is not an independent
listening assessment. No progress checkpoint was injected or reset.

The temporary test-child scope was restored through the native revision API.
The completed assignment remains readable after restoration. All 421 original
assignment saved-snapshot values, all original learner evidence, dictionary facts,
classifications, registry groups/aliases, lesson bindings and drafts are unchanged.
The single additional assignment and its evidence belong only to this disposable
staging child. All 54 route release identities and original scopes are preserved;
the scoped test adds/restores revisions only for its own temporary allowlist.

TypeScript, scoped lint, shared-feedback/read-recovery regressions, nine grouped
database checks and authority-document checks pass. The critical security check
completed without findings; the repaired Preview's error/fatal log query returned
no groups in the verification window.

Production was accessed read-only. Its eight checked fact/group/activation
projections, public application and scheduler SHA remain unchanged at
`796addbb1fc6dcba14464826cf13a98cbe0c76a5`; the new relationship reader is absent
there. There was no Production migration, deploy, promotion, control change or
Git push in this trial. Release remains held for owner review.

Preview: https://scarletts-spells-n7s85knd3-leesanderson1992-hashs-projects.vercel.app

Evidence: `outputs/adle-family-alignment/shared-relationships-staging/`.
The three other-thread documents remain untouched and excluded from commits.

The first native Preview reproduced a remaining contradictory empty-state
message: Feet showed its saved relationship, then “No reviewed family is linked”
below. The bounded follow-up changes only the Family display status/details to
recognise the selected meaning’s current reviewed relationship. It changes no
admission, writer or metadata facts. The fresh Preview repeats the native checks
and explicitly rejects that misleading empty message when a relationship exists.
