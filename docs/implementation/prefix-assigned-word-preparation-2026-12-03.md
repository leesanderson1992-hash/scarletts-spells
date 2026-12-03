# Approved assignments without existing prefix lesson members

## Problem

Unfortunately had approved canonical facts and a saved un- assignment request, but no current prefix member or lesson binding. Bulk review listed it as ready while its Publish batch stayed empty. Reconciliation considered only existing eligible prefix members, creating a circular prerequisite for first publication.

## Change

The audited canonical prefix reconciliation flow now starts from the union of eligible existing members, saved lesson-assignment requests and governed assignments already read by the caller. A word can be prepared from its approved Dictionary facts without a previous lesson member or saved lesson draft. No reads create membership, approve facts or make a word Active.

The existing meaning choice is reused; exactly one valid meaning can be selected automatically. Multiple/conflicting meanings, missing approvals, missing facts, deassignments and legacy exclusions remain blocked or visibly awaiting review. Existing current publications are omitted. Publisher retries with an unfamiliar word ID recheck its scoped assignment authority, so old drafts/tokens alone cannot assign a word.

A new word receives a deterministic UUID token bound to its approved teaching meaning and prepared payload. Changed facts invalidate stale selections. The existing resumable publisher replaces this token atomically with a staged immutable draft, runs the governed checks, creates the lesson member at launch and verifies native selection. No new importer or manual fact-approval step was added.

The status reader reuses its existing governed assignment read and request map. Canonical fact/sense reads are batched in groups of at most 100. The Publish/resume fallback reads only requested identities through the scoped authority reader instead of scanning all words.

Scope: the existing canonical prefix cutover (un-, in-/im-/il-/ir-, sub-/inter-/super-). This does not cut over unaudited lesson readers.

## Evidence

- Focused reconciliation regression covers no member/draft, reused meaning, stable/fact-bound tokens, scoped authority, exclusions/deassignments, missing approvals, ambiguous/conflicting meanings, current Active facts and selected-only publication.
- Existing publishing/resume, API, canonical un-, example, import-continuity, assignment-continuity and workbook identity regressions passed. TypeScript and targeted ESLint passed.
- A read-only check using Production facts now prepares unfortunately with zero blockers. No Production word or approval was changed by that check.
- Real staging proof used the disposable unpeg fixture: saved its original member, removed only that fixture's current member, added a fixture assignment request, and ran the actual reconciliation/publisher. The word completed publication and native selection; saved reload/resume and completion retry retained the launch. Its approved canonical facts were unchanged. The synthetic launch was rolled back, original member ID restored and fixture request removed.
- The staging proof used application functions and database/auth scope in a CLI harness with Next cache hooks stubbed. It was not a browser-driven learner or audible-audio test.

Production deployment and unfortunately publication require the release gates and task-specific authorization. This implementation checkpoint does not claim they have happened.
