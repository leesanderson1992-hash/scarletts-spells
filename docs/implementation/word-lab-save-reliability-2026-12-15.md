# Word Lab saving and completion — 15 December 2026

## Incident evidence

Scarlett's 9 December Review completed at 10:57:37 GMT. Its Base Word specialist
items were not created until 15 December at 09:25:05 GMT. The session has no
committed specialist attempts or reflection; its checkpoint is at the teaching
introduction. This supports an interrupted Review-to-lesson preparation path.
Historical preparation errors were overwritten, so the original error cannot
be reconstructed. A rolled-back Finish would also leave no attempt rows: these
records must not be interpreted as proof the child did not press Finish.

Two earlier lessons containing playing completed on 1 December at 13:57 and
8 December at 10:54. Both have 18 saved attempts and a reflection. They share
act, action, play, played, player and playing. The pending lesson shares the
play family and substitutes scroll/scrolling for act/action. Their completed
status and evidence are preserved; repetition of content is a separate question
from whether completion was saved.

## Reliability changes

The existing [parent session contract](../contracts/adle-daily-assignment-composer-contract.md)
keeps old work resumable while permitting explicit new sessions. This change
adds recovery around the specialist checkpoint transport:

- Persist an assignment- and snapshot-scoped device journal before sending a
  checkpoint. Restore an unsynced draft only when it matches the server version
  it came from, or the exact in-flight write whose acknowledgement was lost.
- Retain and replay a failed write before sending subsequent edits. Accept a
  stale-version retry only for an identical, owned, unfinished checkpoint under
  the same frozen snapshot. Different content remains a conflict.
- Show saving, acknowledged save, and recoverable failure states. Retry on
  reconnect; flush when the page is hidden or unmounted. Another device's newer
  server state is preserved; conflicting local drafts retain a recovery copy.
- Base Word Finish drains dispatched drafts, displays pending state, and keeps
  answers available after an unconfirmed save. Next redirects still propagate.
- Clear local recovery data only when the server renders completion.
- Record started/confirmed/unconfirmed completion events outside the canonical
  save transaction, without spelling, sentences, reflections or raw errors.
  Diagnostic failures do not block learning.
- Validate both legitimate Base Word shapes: 19 items after completed Review,
  and 18 in a parent-requested session with a frozen empty Review cohort.

The canonical completion RPC remains atomic and authoritative for attempts,
reflection, schedules, item status and overall assignment completion. Neither
a device draft nor a completion diagnostic grants completion or rewards.

## Verification

Focused regressions cover delayed/failed saves, lost acknowledgements followed
by newer edits, Finish ordering, device recovery, snapshot/version isolation,
and exact checkpoint replay. Disposable staging and Preview verification cover
actual checkpoint readback, reload and the Base Word Finish boundary. Production
release follows the repository's exact-SHA provider approval and scheduler gate.
