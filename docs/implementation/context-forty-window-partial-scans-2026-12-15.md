# Forty-window context scans with an explicit remainder

The owner authorised 40-window context scans and leaving writing beyond that
limit unchecked on 15 December 2026. Provider model, endpoint, retention terms,
daily request/spend caps and per-request cost limits remain unchanged.

Workers explicitly request a validated prefix of at most 40 windows. Strict
planning remains the default for coverage and authentic-use credit, so a
successful prefix never represents full context coverage. Every field hash is
validated before accepting the prefix. The remainder is never sent.

Course scan summaries persist the partial flag and scan ceiling. Parent review
shows Partially checked and the exact unchecked text. Send-back and approval
require a separate manual-remainder confirmation, enforced on the server even
when authentic-use review is disabled or a manual award review was confirmed.
ADLE review similarly checks stored window receipts and requires confirmation.

The existing reservation function's submission ceiling changes from 32 to 40.
The migration preserves its identity, access grants and every other guard; a
rollback-only staging test verifies the exact definition difference and
idempotence. Work can defer across worker runs or the UTC daily-budget reset.

This also allows Scarlett's existing 38-window writing to fit a complete scan.
Existing uncaptured work needs a source-hash-bound operator replay grant; the
historical snapshot and parent decisions must remain unchanged.
