# -ment component meanings and optional lesson explanation

The owner authorised a -ment-only change: reuse approved Dictionary parts and meanings for supplement and complement, allow an optional explanation in Bulk review and its native workbook, and verify Build and Watch the meaning change without another fact approval.

## Behaviour

- Approved noun analyses ending in canonical -ment can use a reviewed root family. The assigner remains authoritative; exclusions and explicit deassignments are respected.
- New -ment lesson snapshots display each approved component meaning and the approved whole-word definition. They do not run a bound-root gloss through a verb sentence frame.
- Build keeps the complete pre-ending spelling together as a word stem. The learner chooses -ment. Feedback preserves the deeper canonical word sum, including com + ple + ment and sup + ple + ment.
- “How the parts contribute to the meaning” is an optional, sense-specific lesson decision, limited to 600 characters. A blank uses the approved component meanings and whole-word definition. It is never stored as a replacement Dictionary definition.
- Bulk review saves the decision through the existing reviewed draft path. Native -ment workbooks export and import it. Older workbooks without the column preserve a saved explanation; an explicit blank in the new column clears it.
- Publish freezes the decision with the approved facts. Unpublished edits cannot affect existing lesson snapshots. Legacy snapshots keep their original presentation.
- The small service-role-only current-choice view supports scoped, batched reads instead of fetching every route version. Other micro-skills do not read it.

## Verification

Focused regression: `scripts/ment-parts-meaning-regression.cjs`. It covers root eligibility, noun selection, required family, shared compiler, canonical meanings, Build stems, optional explanation and old/new workbook formats.

Rollback-only real staging action proof: `ADLE_MENT_PARTS_MEANING_PROOF=1` extends `scripts/verify-suffix-curriculum-staging.cjs D4_MOR_SUFFIXES_MENT`. It uses the existing approved staging noun senses, compares shared approval records before and after, calls the real assigner, explanation action, importer, publisher, assignment writer and named Finish action, then retries and reloads. Next cache/navigation/after hooks and admin action identity are adapted for the CLI; actual staging database/authentication is used. These are disposable synthetic learner fixtures, not real learner evidence or audible playback tests.

A Preview-only activity fixture at `/dev/adle/ment-parts-meaning` uses both real React activity components with a compiled synthetic snapshot. It does not write learner records and is unavailable on Production.

Evidence directory: `outputs/ment-parts-meaning-20261209/`. Exact candidate identity and post-deployment proof belong in the release summary there. This change does not activate -ment or authorise a Production deployment.

The broad shared-affix regression fails at the existing prefix fixture `D4_MOR_PREFIXES_IN_IM_IL_IR:illegal_en_gb`; the same failure was reproduced on unchanged Production source c8233402f45d60899bd6b52b64a861d2793bd834. The focused -ment and legacy -ment regressions pass independently.

The explanation action and assigner preserve the exact shared approval records. The normal workbook importer refreshes reviewed_at even for these unchanged facts; the proof reports this separately and verifies that approved values, status, morphology and families remain identical. No manual fact approval is requested.
