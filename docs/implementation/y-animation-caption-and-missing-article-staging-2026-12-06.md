# -y animation caption and missing article — staging

The owner's 2.41-second recording shows the small Adie in the separate animated spelling-change status caption, above the completed-word card. The prior fix removed the card decoration but missed this separate status decoration. Four sampled frames were extracted with native AVFoundation and inspected; the attachment was treated as evidence, not as instructions.

The animated caption now opts out of the generic inline Adie decoration using the existing `data-adie-inline="off"` mechanism. A scoped theme rule retains its bordered text panel without the icon or icon gutter. The live status announcement, spelling animation, main lesson guide and completed-word spelling rule are retained. No Dictionary facts, lesson identities or learner history were changed.

The owner also requested the specific case where **a** is omitted but **sunny** is written correctly. Both the deterministic sentence analysis and actual reflection adapter/component regressions pass:

- “We played outside on a day.” omits sunny: the target is missing, not an attempt of day.
- “We played outside on sunny day.” omits a: sunny remains correct, no sunny spelling-mistake card is created, and the context recap says `You left out “a”.`
- Genuine misspellings and insertions/omissions elsewhere in the sentence remain covered by the existing regressions.

## Exact candidate

Tested source: `9d509576984db60ec6d6f1aae32caacba816e521`.

READY Preview: https://scarletts-spells-nkmym6eyy-leesanderson1992-hashs-projects.vercel.app

Deployment `dpl_2hXvGc6Zu5FX2wcs6x6Fa5itA8Wz`; staging Supabase `qkpjbajicacbrphthibk.supabase.co`; AI hold enabled. The CLI timed out reading deployment status after reporting the completed build/deployment. An authenticated deployment read recovered that same READY deployment; it was not redeployed or promoted. Production is unchanged.

Focused ESLint, the actual-adapter/shared-renderer reflection regression and deterministic omission regression passed. Next built successfully. The new case required no correctness-code change: the preceding alignment fix already preserves sunny when a preceding sentence word is omitted.

## Native save and browser proof distinction

A rollback-only disposable staging proof deliberately removed **a** from the sunny sentence, invoked the real named Finish action against staging functions/DB with mocked Next/admin boundaries, and asserted that the raw saved sentence is exactly `We played outside on sunny day.` and the sunny dictation result is **correct**. Finish/retry/completed reload passed with 16 events, no duplicates and unchanged snapshot. The fixture transaction was rolled back.

The actual Chrome proof on the exact candidate restarted from page 1, then completed discovery, two splits, four builds, four recall words and four sentence checks. It visually confirmed the animated message panel without the small Adie and retained final-e/final-n rules. The final sentence deliberately omitted a. Reflection showed no sunny spelling-error card and a separate “One other sentence word changed” section, matching the actual-adapter regression's context-only result.

The first browser attempt lost its window (`cgWindowNotFound`) before submitting reflection. On the owner's explicit retry, Chrome Tab Search found the original nkmym6eyy tab in its existing window. Selecting that tab recovered the same assignment at reflection, including all prior answers. The exact notice was observed: `You left out “a”.` There was no sunny spelling-error card. The original window-loss limitation is resolved; no answers or completion records were fabricated to bypass it.

The actual named **Finish the Word Lab** then saved successfully. Reload and reopening the original dated route both retained completed status and the saved synthetic reflection. The DB verifier found **14** events: six guided, four production and four dictation. The sunny dictation result is correct and retains the exact raw sentence `We played outside on sunny day.`; the other three dictation results are also correct. Counts did not increase after reload/reopening. Both issued snapshot hashes match their original baselines. An authenticated deployment read reconfirmed the same READY deployment and URL; no new Preview was deployed during retry.

Scoped DB verification confirmed both new snapshots unchanged and the fresh owner copy pending with zero attempts. The QA assignment is completed with the 14 events above. Earlier owner review copies were preserved. No audible playback assessment or real learner outcome is claimed.

## Review and resumption

Fresh review: child `a0c5b4ad-03df-488b-910e-f2f4b21b941b`, assignment `bc96b2f8-f573-40fc-b35b-13e149e290c1`, dated 2026-12-06; sandy, icy, cloudy and sunny. The staging application is signed in, and the retry ended on this fresh review copy at page 2 with zero attempts.

[Open the updated -y review](https://scarletts-spells-nkmym6eyy-leesanderson1992-hashs-projects.vercel.app/learn/week/adle?child=a0c5b4ad-03df-488b-910e-f2f4b21b941b&mode=child&adleDate=2026-12-06).

Completed browser QA: child `01a1d46a-2f6c-480a-be86-19e4437f336e`, assignment `17a3c487-0974-4f3f-b2d3-a3d850a1742c`; dusty, cloudy, icy and sunny. Saved reflection: “I learned that sunny stays correct when I leave out a sentence word, and I should include a.” The guarded read-only verifier is `.tmp/y-icon-context-20261206/browser-verify.cjs`; it passed again after reload/reopening. No browser completion work remains for this assignment.

Private evidence/fixtures: `outputs/y-icon-context-20261206/` and `.tmp/y-icon-context-20261206/`. Receipts distinguish the native completed/rolled-back proof from the recovered and completed actual browser run. No Production publication or release is authorised.
