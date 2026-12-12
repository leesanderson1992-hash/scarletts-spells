# -ant/-ent approved family connections — 12 December 2026

Owner authority: resolve the eleven remaining family connections using the already approved workbook facts, without another fact review. Publishing and activating the lesson were not requested.

## Saved Production data

The owner-approved workbook was not yet imported. Saved its 29 entries through importReviewedMultiSenseAsActor in three-entry resumable batches (12 supporting entries and 17 selected lesson words). Each application query/RPC used its own transaction; Next cache and after hooks were stubbed in the CLI bridge. This was not a browser-driven upload.

Created or reused ten Latin bound-root/stem families (fid, sist, dist, domin, hesit, noc, intellig, migr, lev, luct), and the free-base absorb family. Connected the exact eleven saved dependencies. All eleven have family_resolved=true. Meaning/pronunciation approval records and current morphology hashes were unchanged between the post-import snapshot and completion of family creation/linking. Existing family IDs and other lesson publications were preserved. Root entries remain supporting entries, not spelling targets.

Frequent remains explicitly de-assigned and retains the previously approved whole-base analysis and meaning. The live Google Sheet now carries saved word IDs, source revisions and family choices. Another upload is unnecessary.

## Remaining code gate

The -ant/-ent curriculum already permits nouns/adjectives with bound-root parts, but evaluateLessonCandidate omitted ANT_ENT from its explicit allowsRoot list. This rejected the ten newly linked root-based words and important, which already had its port family.

The bounded fix adds ANT_ENT to that list. It does not relax the required suffix, part alignment, selected sense, family link, or support-only root checks. The rule revision remains unchanged because the change widens eligibility without invalidating existing approvals.

## Verification

- Focused ant-ent-root-family-regression reproduces the baseline rejection, then passes for root + suffix, prefix + root + suffix, and ordinary base + suffix. Missing families, wrong senses, standalone root support and frequent without a suffix remain blocked.
- Typecheck and scoped lint passed. Existing canonical morphology regression passed in the client-compatible harness.
- Read-only checks against all 17 saved Production word bundles pass corrected eligibility, prepareAbleIbleWord, publication/route blockers and published canonical projection. No draft or publication was written by this check.
- The broad suffix-curriculum regression fails at its older ION successor assertion (line 48) on both the untouched baseline and the change. It was not altered in this slice.
- No learner interaction, audio playback, Finish test, code deployment, lesson publication or activation was performed in this task.

## Release status

The family data work is complete. The live Production code at 78f2e52f still rejects the eleven root-based words. The fix requires a separately authorised exact-SHA Production release and release gates before those words can be staged as ready. Do not run the edited service against Production to bypass that release boundary.

Evidence is in outputs/ant-ent-review-20261212 under the containing owner checkout: family-resolution-result.json, family-resolution-approved-facts-before.json, created-eleven-families.json, root-eligibility-readonly-proof.json, family-upload-progress.json and family-sheet-readback.json. Helpers are private, scoped and resumable; do not blindly rerun mutation helpers. The workbook on disk is google-approved-upload.xlsx in the matching .tmp directory.
