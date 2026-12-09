# Resumable Dictionary workbook upload — 9 December 2026

## Problem and resulting behaviour

Bulk review previously imported every selected spelling in one Server Action. The UI displayed one pending message until all facts and lesson drafts finished saving. A failed response could leave saved facts with no usable progress acknowledgement.

The shared native workbook UI now sends batches of 1 (default), 3 or 5 complete spellings, keeping all meanings together. It shows completed/total progress, supports pausing after the current batch and restores the selected file and position from IndexedDB on the same device. If local storage is unavailable, reselecting the identical workbook is safe: server checkpoints remain authoritative. Server batches yield between words after 20 seconds; this is a scheduling budget, not a guarantee that an individual database operation finishes within 20 seconds.

A service-only checkpoint commits canonical meanings, morphology, family dependencies and nonblank spoken divisions atomically. Its identity includes actor, exact workbook bytes, current successor skill and spelling. A completed word returns its saved result. An interrupted lesson stage reads current approved facts and does not replay the original facts. Actual missing facts/families remain visible for resolution; saving does not Publish or activate a lesson. Legacy CSV and individual-family import entry points retain their existing interfaces.

## Stale draft cause and correction

A read-only Production audit found physical's -al route older than a Schwa draft. The atomic launch function rejected any newer draft for the spelling, regardless of lesson. The shared guard now rejects a newer draft that contains the same route and micro-skill. Existing canonical Dictionary fingerprint, Overview approval, route approval, profile, assignment, compiler and transaction checks remain in force. Genuine same-lesson staleness has an actionable suffix error message.

## Verification

- Real importer and rollback-only staging database: 1-word batches, 3-word resume, response loss immediately after the atomic fact save, unchanged approved sense timestamps on retry, Publish/retry, canonical target/practice facts, named Finish/retry/reload (16 attempts without duplicates), assignment and exclusion continuity, unchanged reimport without new drafts.
- Real SQL stale guard: newer same-lesson draft rejected; unrelated newer draft retained while Publish succeeds.
- Headless Chrome component test: actual upload component, controlled Server Action responses, pause, reload with stored file, failed connection, same-position retry and final progress. This is a component browser test, not browser-driven learner interaction or a deployed real-workbook upload.
- Whole-word/multiple-meaning batching and actor/file/skill checkpoint isolation regressions; -al root/scope and workbook-prefill regressions; 8-skill canonical suffix regression (32 target cases); typecheck and relevant lint.
- First staging attempt reached Publish but authentication failed at Finish. A fresh disposable staging session was obtained without sending email; the full proof then restarted and passed.

## Release boundaries

Changes are based on Production 4fde7505ef10116b4bedd457573a6e2b6a9856bb in the existing bounded candidate checkout. No Production schema, facts, assignments, publication, activation, alias, AI control or scheduler was changed for this task. The -al lesson is not activated by this fix.

Before a Production release, apply and verify migrations 20261209180000_workbook_upload_checkpoints.sql and 20261209181000_lesson_scoped_draft_freshness.sql, build/test an exact-SHA Production candidate, and complete AGENTS.md release gates with task-specific Production authority. Checkpoint DDL is additive and retryable. Rolling code back does not require deleting checkpoints or approved facts. Keep the project release hold and main automatic deployment settings unchanged.

Evidence is retained under outputs/workbook-resume-20261209 and private .tmp/workbook-resume-20261209 helpers in the main checkout. Post-Preview proof and release identity belong in the evidence receipt, not inferred from the pre-Preview proof.
