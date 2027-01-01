# Separate admin approval statuses

Owner requested separate statuses in the admin panel so an approved word or
family is not presented as unreviewed because a lesson link is pending. This
trial is staging-only; no Production release is authorised in this turn.

The installed staging baseline reproduced the issue for Log: the Overview
said **Word details need review** although the Dictionary record and its
families were approved. Its older short-o link remained in review.

The candidate displays saved **Dictionary**, selected-meaning **Family**, and
**Lesson link** statuses separately. The Dictionary catalogue uses the word's
actual stored review state rather than treating complete/incomplete facts or
lesson links as word approval. The word editor keeps unassigned legacy
proposals visible in a compact lesson-link list with a direct review link.
The family list explicitly labels approved revisions and History, and names
its outstanding items as lesson tasks.

Current governed word/skill approvals override older generic proposals in the
display. Explicit withdrawals remain excluded. An approved raw support row
without current governed authority requires current lesson review. Failed
status reads are labelled unavailable, rather than silently unreviewed.

These are display projections over existing facts. No support approval,
family membership, lesson assignment, publication, selection rule, evidence or
proficiency calculation changes. The existing overview/readiness boolean is
retained for save/launch guards; it no longer substitutes for the Dictionary
approval label. Draft edits remain visibly unsaved, and new words are not
shown as approved.

Evidence: `outputs/adle-family-alignment/admin-approval-status-staging-20270101/`.
The focused regression covers independent approvals, stronger governed
decisions, withdrawals, History, new words, unavailable reads and pagination.
The native proof covers the catalogue, word editor, pending short-o link,
three Log families, History, new-word page and reload. The preservation proof
compares staging facts, lesson heads/snapshots and the same learner reports
before and after the display change. Final results follow the Preview proof.
