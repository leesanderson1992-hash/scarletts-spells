# Review Finish recovery

The saved mixed-policy Review reached `ready_to_complete` with seven successful
original outcomes. Finish rejected older, valid supplied-spelling evidence as
`AUTHENTIC_EVIDENCE_CONFLICT`; it did not lose or invalidate the saved answers.

The evidence repair accepts `parent_verified_supplied_spelling_application` as
valid but nonqualifying for independent retirement. Finish reads only the frozen
Review words, in stable paginated order, and passes each word its own evidence.
Independent retirement still requires verified, active, independently supplied
correct use within the governed date window. Unknown/malformed evidence remains
an error. No history, source labels or existing snapshots are rewritten.

The staging proof then exposed a second boundary defect: the database's locale
orders `schedulerReducerInputState` before `scheduleWordId`, whereas TypeScript's
canonical JSON orders them the other way around. This caused
`review_c2b6_request_fingerprint_conflict` and would also affect the retirement
receipt envelope. Migration `20261222091000_review_finish_canonical_receipts.sql`
adds a Review-specific serializer with explicit `C` ordering and changes only
the two Review completion/retirement writers. It preserves the shared serializer,
existing receipts, ownership/security settings and all completion guards.

The same proof also caught PostgreSQL trimming partial fractional zeros in
timestamps (`.120` becomes `.12`), while the app previously removed only `.000`.
The Review timestamp boundary now uses PostgreSQL's representation for all
millisecond values; a read-only interoperability test checks all 1,000 cases.
Exact historical timestamp comparison retains its separate full precision path.

Final access verification found the hosted Review writers executable by client
roles. Both migrations explicitly reassert the intended server-only grants;
the follow-up migration covers staging installations with the initial receipt
repair already applied. The regression verifies writer and helper privileges
for anonymous, authenticated and service roles. No learner records change.

Verification uses disposable staging data, seven governed original attempts,
six current-policy words, one final-rung target-policy word and 1,001 valid but
nonqualifying supplied-spelling records. The old code reproduces the first
failure. The named endpoint is browser **Finish Review**, followed by reload,
retry and database checks for preserved writing/snapshot/attempts and singular
completion, schedule transitions and evidence. Raw evidence stays in ignored
private outputs. The canonical serializer regression uses hosted PostgreSQL in
a read-only transaction so locale behavior is actually exercised.

The Schwa canonical feeder, dictionary approval facts, allocation/scoring rules
and learner history are outside this change. This work provides no Production
release authority. The project release hold and disabled automatic main
deployment remain in place.
