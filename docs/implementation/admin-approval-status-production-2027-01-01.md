# Separate approval statuses: Production release

Owner authorised the tested status display for Production and asked for public
Dictionary, family-list and word-editor checks, preserving lessons and levelling.

Application SHA: `77ea7e6d31cd17696439ddaaf96a47726fdd3954`.
Deployment: `dpl_9WReM93TeiawzzRxhtVi7sjkQ8rW`.
The application code is identical to staging SHA
`01cda4ad16e1ef1c12268883e8b544fda2699a73`; the intervening commit records the
completed staging proof. No schema migration or Dictionary/family approval,
membership, assignment, lesson publication or proficiency rule changed.

Dictionary approval, selected-meaning family approval and individual lesson-link
approval are labelled separately. History stays distinct. Unsaved words do not
appear approved, and unavailable reads do not silently become unreviewed.
Existing save, readiness and publication guards remain in place.

Production Log has an existing exact reviewed short-o association
`1adee418-ff1f-4393-949b-5d8b165225a0`. That current approval takes precedence over
the older generic support row, which remains `in_review` without any write.
Production therefore correctly displays Dictionary: Approved, Family: Approved,
and Lesson links: 1 approved. Staging's pending example has different existing
authority and remains covered by the staging proof. The Production checks use
the actual reviewed authority, rather than copying staging's expected label.
An approved link still requires the separate lesson readiness/publication checks.

The candidate was deployed without assigning public domains. Focused regression,
TypeScript, the build and the exact-SHA recovery HEAD passed. The native candidate
proof covered the catalogue, editor, lesson-link panel, all three current Log
families, History, the new-word page and reload, with no browser writes or client
errors. Candidate preservation compared every captured fact and the same learner's
reports exactly with the fresh baseline.

Initial browser access reached Vercel sign-in. An authenticated CLI request set
a temporary deployment-protection cookie; protection settings were not changed.
The full proof then restarted. The first Production assertion also exposed the
legitimate reviewed approval described above; the expectation was corrected from
the read-only authority trace, with no application or approval change.

The verified candidate was promoted after pushing its exact SHA to main.
Public recovery HEAD returned 200 for the same SHA and runtime fingerprint before
the provider policy and scheduler were bound to it. Provider terms, configuration,
runtime, rate card and limits are unchanged under the owner's standing
2026-10-09 permission. The existing disabled/shadow advisory control, five-minute
scheduler job 302, project-level release hold and disabled main auto-deployment
are preserved.

## Completed public verification

The public catalogue, editor, lesson-link panel, three approved Log families,
History, new-word state and reload checks passed with no browser writes or client
errors. The catalogue and editor agree with the existing governed approval.

The exact before/after Production comparison preserved all captured Dictionary
and family facts, approval IDs, word/skill/group mappings and learner evidence.
All 280 saved snapshots, 116 activation heads/currentness states, 297 Parent V2
outcomes and 308 legacy reports are unchanged. A separate integrity comparison
after the completed public browser proof also passed. No new learner evidence
or assignment was created.

During the first public check, a reload hit a root-language read timeout; the
complete public browser retry passed. Background readiness requests also logged
read timeouts during concurrent verification. Separate authenticated, serial
readbacks then returned 200 for both progress (3.8 seconds) and full readiness
(0.34 seconds), retaining the existing approved short-o link. These recovered
read failures are recorded rather than claiming a clean whole-release log.
No root-language, suffix-query or lesson-selection code was changed.

The natural five-minute scheduler delivered at 22:55:00 UTC with the new exact
SHA, status 200 and no timeout. The safety monitor passed and unrecorded sends
remain zero. Temporary local browser authentication/cookie files were removed
after verification; raw learner comparisons remain private.

Evidence: `outputs/adle-family-alignment/admin-approval-status-production-20270101/`.
The final report commit follows the deployed application SHA; disabled automatic
main deployment keeps the verified application and its exact-SHA binding intact.
