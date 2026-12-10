# Dictionary upload and publication reliability — 10 December 2026

## Incident and source

The Production incident between 13:40 and 13:50 UTC recorded 43 PostgreSQL statement-timeout events. PostgREST independently logged 42 timeout messages; these overlap and must not be added together. Authentication and several unrelated word editors also failed in the same interval. A later health check completed without an active health finding. This was not evidence that one particular word was invalid.

The code amplified a small operation into much larger work:

- Every workbook batch used a Server Action which called updateTag and revalidatePath, including the current review page. Next 16.4 attaches the refreshed server page to that same mutation response, so a saved word could appear to fail while the page was being rebuilt.
- Several review lists left automatic Link prefetch enabled. Linked word editors start dozens of reads, including their family/root/Schwa sections. This can multiply database work while the admin is trying to save a workbook.
- Each batch also scheduled a global waiting-family sweep, including unrelated reviews.
- Each small batch reopened and parsed the same complete XLSX file.
- Suffix Publish combined prospective compilation, atomic publication, another full readiness load, runtime verification, invalidation and redirect in one request. Its catch-all verification path treated an unavailable read as a failed profile and could roll back a valid save.

These sources are established from the request paths, installed Next guides, application code and incident logs. The investigation does not claim that all future provider outages can be eliminated, or that every individual incident was caused by the same database query.

## Change and coverage

| Flow | Result |
| --- | --- |
| All native review workbooks | One authenticated JSON batch endpoint; existing durable per-word checkpoints retained; same-file smaller-batch/reload retries preserve reviews. |
| CSV and compatibility workbook actions | Reuse the same actor-scoped importer; return saved results without an immediate page rebuild. |
| Workbook parsing | Bounded immutable source cache by actor/environment, skill and content hash; independent copies; two concurrent parses; bounded memory and queue; cold starts safely reparse. Current families and Dictionary authority are never cached by this mechanism. |
| Family follow-up | Recheck the affected base, with the existing cron retaining responsibility for the global durable queue. Missing base lookups cannot fall back to a global sweep. |
| All 15 suffix lessons | Separate commit and verify HTTP requests. The immutable launch receipt supports response-loss retry. A completed verification acknowledgement is stored in the existing publish-jobs table. A transport/read failure does not roll back a release. A successfully read compiler mismatch still uses the existing rollback gate. |
| Prefixes, Schwa, compounds and Identify Base | Preserve the existing bounded/staged publishers; temporary authentication errors return recoverable JSON inside their existing boundaries. |
| Latin/Greek roots, -ing, comparative and homophone publication forms | Display the native publication result in place and retain the submitted selection for retry. Opening the refreshed review is a separate navigation. Existing native publication and freshness gates remain responsible for atomicity. |
| Bulk review navigation | Disable speculative preloading for its review/editor/readiness links. |

No new word-fact approvals, Production data changes, lesson activations, schema migration, billing changes or AI configuration changes are part of this code slice. Compatibility Server Actions remain for existing tools; the live suffix UI uses the new endpoints.

## Verification

Focused regressions cover six endpoint authentication/origin boundaries, recoverable JSON responses, detached mutation acknowledgement, source-cache isolation/concurrency/expiry, current family lookup after a source-cache hit, whole-word batch identity, prefix job resume, transient read handling, Schwa workbooks and prefix workbook compatibility.

The disposable staging proof uses the real importer, atomic publishers, assignment/selection and named Finish/retry/reload functions against staging authentication/database state. It deliberately loses an upload acknowledgement and interrupts suffix runtime verification after commit. It verifies unchanged shared approval records, no duplicate release/attempt rows, blocked-word retention, immutable snapshots and assigner-owned exclusions. Next cache/navigation/after hooks are adapted for the CLI harness. This is synthetic evidence, not a real learner session or audible recording test.

Evidence is retained under outputs/dictionary-upload-reliability-20261210/ (ignored local outputs). Preview/browser and exact release identity evidence must be recorded separately. Production remains on its previous approved deployment until the owner authorises this release.

A read-only benchmark on the owner’s 25-word workbook compared ten complete source parses with ten cache-enabled reads: 1,616.2 ms versus 169.5 ms CPU, with identical importer CSV output and zero database writes. These numbers describe parsing only, not end-to-end network latency.

The pre-existing broad Greek workflow regression stops at its unchanged global inventory-order assertion (route_skills_not_strictly_sorted:dynamic_affix_word_lab\0v3), before reaching workbook checks. Its registry and test files were unchanged by this slice. The remaining Greek workbook/route checks were therefore also run as a separately labelled focused proof; this does not claim the original inventory assertion passed.

Recovery tracking offers only unfinished publications recorded by the staged publisher. Historical verified releases are not rediscovered as pending work; completed acknowledgements update the owner/environment/lesson-scoped job and do not create another release. The staging interruption proof checks all three cases.
