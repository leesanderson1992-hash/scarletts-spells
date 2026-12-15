# Dia Finish/autosave repair — 2026-12-15

Owner authorises fixing the autosave error, verifying it in Production, and
preserving completed work. Work is isolated from the concurrent outer checkout.
Starting Production SHA: ca04e6ae0887992e73cadd5513c55788eda7c9ea.

The reproduced error was a delayed specialist checkpoint save arriving after
Finish had marked the assignment complete. Completion itself, 17 evidence
events and reflection were durable. The database correctly rejected the late
write. No database or server permission change is needed.

The client now cancels queued draft saves, stops scheduling new ones during
Finish, and waits for dispatched saves to settle before sending final answers.
Failed Finish can resume autosaving; successful framework redirects keep the
writer stopped. Component cleanup also drops queued work. The shared draft
writer is reused; the Finish barrier is wired into the morphology reflection
form used by dia and other morphology Word Labs.

Deterministic regression covers queued timers, a save in flight, a second save
waiting behind it, late renders, save failure, failed-Finish recovery and Strict
Mode setup/cleanup. Existing identical-checkpoint replay regression passes;
changed checkpoints remain conflicts. Application typecheck, focused lint and
whitespace checks pass. The broad scripts typecheck reports errors in unrelated
older route/word fixture scripts; the new regression executes successfully.

Staging and Production proof must each complete a fresh synthetic lesson through
Finish, reload and re-entry, verify unchanged snapshots and event counts, and
explicitly show that late writes to completed work are still rejected. Test
children are archived after verification, retaining their evidence. Real child
assignments, resolver mappings, approvals and learning history are not edited.
