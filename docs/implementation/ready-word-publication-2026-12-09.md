# Publish passing words and retain blocked reviews — 9 December 2026

Owner authority: implement across micro-skills, release and verify in Production, without asking for repeated fact approval. Includes the previously tested resumable workbook upload and lesson-scoped draft freshness fix (1c8ba2bb) on Production base 4fde7505ef10116b4bedd457573a6e2b6a9856bb.

## Behaviour

Bulk suffix review and the general lesson release screen compute a publication plan from individually passing, current reviewed snapshots. Only that subset overlays the complete prospective native lesson. Blocked reviews remain visible with their saved facts. Full compiler coverage, selected meanings, assignment/deassignment decisions, canonical fingerprints, approvals, minimum word counts, source profile/head hashes and atomic release gates remain required. A read-only SQL helper excludes snapshots superseded by a newer draft for the same lesson. Different lessons do not supersede each other's drafts.

Suffix publication uses the canonical publisher and publishes the ready subset atomically. Its verification and lost-response acknowledgement operate on the selected release. It does not approve canonical facts. Before a replacement lesson's separate activation, its published words leave the review queue and are identified as prepared for activation; the existing live lesson and its Active export retain their current pool.

Prefix and compound durable jobs retain per-review rejection details and continue checking/assigning the remaining snapshots. Position counters are recomputed over retained indices to avoid skipped/repeated words after reload. Their final preflight is scoped to the saved job's reviews, so an unrelated pending update cannot block or be silently included. One compound is checked/assigned per request. Transient errors remain resumable; confirmed publication mismatches retain rollback behaviour.

Identify the Base retains efficient native batches. When a batch reports a specific blocked word, publication retries its passing subset; unknown transport failures preserve Resume. Comparative/superlative actions continue with other complete adjective sets after a set fails. The fallback Schwa Server Action continues per word; its existing leased-item publisher already isolates failed/blocked words. Homophones already publish complete passing contrast sets; Latin/Greek roots and -ing already build from passing canonical words. These existing group and minimum-pool rules remain requirements, rather than being removed to force a release.

## Coverage and verification

The source audit enumerates every supported workbook skill/route through the curriculum registry (coverage-matrix.json in ignored local evidence). It includes 11 publishing routes, successors and legacy keys. This is publishing-path coverage, not a claim of new learner end-to-end evidence for every registered key.

Focused tests exercise independent rejection, filtered preflight, unchanged approvals, minimum/compiler gates, prefix/compound 30-word jobs with a changed word, lost preparation/launch replies, verification retries and rollback, base publication, canonical suffix target/practice coverage and homophone canonical sets. The real rollback-only staging proof imports existing/new root-based words, publishes three with one held, verifies the held word's Bulk visibility/native exclusion and unchanged fact approval records, retries the publication, then completes the normal lesson Finish/retry/reload proof without duplicate attempts. Post-Preview proof must be restarted against the exact committed source; authenticated HTTP checks run after fixture rollback because its temporary ALTER TABLE fixtures hold transaction locks.

## Release procedure

Apply the two prior upload/freshness migrations and 20261209190000_ready_word_publication.sql in the intended environment. The latter adds only a read-only selection function and blocked-review columns on existing jobs. No lesson activation, curriculum rename, exclusion override or unapproved word fact is part of this release. Preserve the three active replacement suffix flags (NESS, CIAN_PEOPLE, ABLY_IBLY), project AI release hold, disabled main auto deployment and existing AI control settings. Follow exact-SHA Production candidate/public HEAD, provider approval, policy/scheduler, monitor, natural delivery and ledger gates in AGENTS.md.

Evidence and private helpers: outputs/ready-publish-20261209 and .tmp/ready-publish-20261209 in the main checkout. Production results are recorded there after the exact tested candidate is promoted; they must not be inferred from staging.

## Schwa read recovery follow-up

The authenticated Production coverage sweep found a streamed error while reading 64 saved final-al Schwa reviews. The same readonly fingerprint RPC succeeded on retry; the original server log did not include a database error code, so a timeout is not proven. Fingerprint reads now use batches of 20, split failing reads, retry individual reads once, and stop at 32 requests or 15 seconds (5 seconds per request). An unchecked word remains blocked with a retry message rather than a false request to reapprove facts. Successfully checked words remain independently publishable. No source approval is written by this recovery. The regression covers transient recovery, one unreadable word and a persistent outage; an injected failed first RPC against the real Production readonly queue recovered all 64 reviews.

## Shared Bulk review read recovery

The full candidate page sweep found two saved-lesson-request read failures on the -able/-ible and -ably/-ibly pages. Bulk review used the default service client, bypassing the existing Dictionary editor read-recovery boundary. The page now opts into the same bounded two-attempt recovery for REST GETs and the explicitly read-only lesson-review-queue RPC. Writes, approvals, other RPCs and authentication are not replayed. The actual Supabase service-client regression injects a 503 and verifies recovery of the original saved sense identity.

## Stalled read deadline

A delayed Vercel log showed the first final-al Schwa request eventually timed out at 300 seconds after the HTTP harness disconnected at 120 seconds; an isolated retry passed in 37 seconds. Read recovery now applies a 10-second deadline to both response headers and body consumption, retries once, and preserves caller cancellation. It also explicitly covers the readonly Schwa fingerprint RPC used outside the small-batch queue helper. Other POSTs, all writes, approvals and authentication remain outside retries. Focused regressions reproduce both stalled headers and a body that stalls after successful headers.

The read deadline retains its own AbortController and timer until headers and the full body complete, checks cancellation at both boundaries, and clears the timer on every outcome. Repeated stalled-read tests exposed an unsettled-await edge case with an unreferenced timeout signal; the retained timer removes that edge case. Superseded proof attempts remain in their dated output directories.

The wrapper also retains the outbound Request through full body consumption, so its cancellation link remains live. The regression forces garbage collection while headers and bodies are stalled and passes repeatedly; it retains the mocked signal without retaining the mocked Request, exercising the wrapper’s own lifetime guarantee.

The same deadline covers terminal error bodies as well as successful bodies. Denied reads remain non-retryable even if their error body stalls. Forced-GC regressions cover this and the maximum of two attempts.

## Complete shared readiness read recovery

A candidate Greek-root page failed on its dedicated canonical-closure RPC, which was not in the initial read-only allowlist. A direct unchanged-data audit succeeded twice (89 roster components, about 1.7–1.9 seconds per closure). Recovery now explicitly covers all eight verified stable/immutable RPC contracts used by shared readiness and canonical closure checks, including Greek closure and ready-version freshness. The two readiness clients and route-status read client also opt in. Production pg_proc metadata confirms all eight contracts are stable/immutable. Publication, review, stage and assignment RPCs remain excluded from retries.

## Defer optional Schwa enrichment from Publish

The medial-Schwa candidate page failed while loading an optional Dictionary family. Its queue contains 165 saved reviews. Publish/export no longer resolves optional family exploration for every queue row; saved choices have a distinct deferred UI state and are checked only for selected new lessons. Canonical family loading and persistence validation remain strict and unchanged. A fault-injected readonly Production audit of the actual medial-Schwa bulk loader loaded all 165 reviews in 11.4 seconds, made zero optional family lookups, retained 164 saved choices, and returned 17 real review rows. The focused state regression verifies no optional lookup can gate core Publish, and explicit family validation still propagates failures.

A complete source audit found 65 referenced RPC names in the Dictionary/shared loaders. All 19 installed stable/immutable read contracts are now explicitly listed for safe retry; mutating RPCs remain excluded. This includes shared Schwa facts and registry/lexical reads omitted from the initial subset.
