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


## Verified release — historical receipt, 15 December 2026

- URL: https://scarletts-spells.vercel.app
- Target: Production; status READY; framework Next.js.
- Runtime commit: `5680cfadbbd2e2a17a12dff15aabeaf277081d29`.
- Deployment: `dpl_GNQwUTUoBBvoLG58Q6Em1cJJKtj4` (approximately 42 seconds).
- Same-commit staging Preview: `dpl_3EB61rXBQmAfVMKLTzvXarxag9mr`.

The initial Preview caught a duplicated callback line introduced during a
formatting edit after the first local checks. It was corrected before release;
final application typecheck, focused script typecheck, lint and regression pass.
The failed build was never promoted. Production received the corrected, tested
build without a rebuild during promotion. At verification on 15 December, main pointed to that runtime commit. Later
releases supersede this deployment; these observations are historical evidence.

Actual signed-in browser proofs on staging and public Production completed the
fresh lesson from Learn through BUILD4, Forge4, Split, Meaning4, Recall4,
Dictation4, Reflection and **Finish the Word Lab**. Reflection fill and Finish
were performed in the same tool call, with no pause to wait out the debounce.
Both show the completed page and saved reflection after reload and direct
re-entry. Production also restored the unfinished lesson correctly at dictation
after a mid-lesson reload.

Both environments retain exactly **17 attempt events and one reflection**.
Native SQL checkpoint calls after completion were rejected for four cases:
late changed state, a request marking the draft complete again, wrong owner,
and wrong snapshot fingerprint. Assignment snapshot, complete checkpoint,
reflection and attempt-row hashes remained identical across every rejection.
Production snapshot MD5: `1c44a0913e0c43f473b37dfc252984cc`.
Staging snapshot MD5: `b0c1196486bd242b25e4b255cfea6537`.
No database guard or Server Action authorisation was weakened.

No checkpoint errors appeared in either browser. The new Production deployment's
runtime error scan was clear after the proof. Staging recorded one aborted HEAD
request during automated navigation; no checkpoint POST errors occurred and
completed data stayed durable. Both synthetic test children were reversibly
archived after verification, retaining all evidence. This controlled fixture
proof does not validate the ordinary parent-review or Golden Nugget journey.
Existing real-child assignments, approvals, resolver mappings and learning
history were not changed by this repair.

The exact-SHA provider approval is
`9b75ebdc-1218-4790-b464-260a058efcb1`, using the owner's 2026-10-09 standing
permission and 2026-12-15 repair/release authority. Candidate and public
authenticated HEAD readbacks confirm the exact SHA, matching runtime fingerprint,
valid identity and disabled per-deployment hold. Policy revision
`9479711f-c959-4aec-9837-a8a711a9ef1a` and scheduler job241 bind to that approval
and SHA. Existing AI controls, terms, limits, project-level future hold and
disabled main auto-deployment were preserved.

Private fixture, protection, deployment and health evidence is under
`.tmp/dia-autosave-20261215/`; no credentials are committed. Documentation added
after verification does not change the deployed code SHA.


Final 07:15 UTC health readback: policy ready, monitor passing, scheduler enabled
and bound to the released SHA. Fresh scheduled request2805 returned HTTP200
without timeout after promotion. The new approval's ledger contains zero sent
provider calls and zero runtime mismatches. A final Production runtime error
scan through 07:15 UTC found no errors. No schema migration was required.
