# -y review changes and omitted-word correction — staging

The owner requested four examples to fit page 2 above the fold, removal of the small Adie from the completed-word box, a spelling rule in that box, and correction of reflection that called the following word “day” an attempt to spell an omitted “sunny”. This work is staging-only. It adds no Production authority.

## Result

Page 2 uses cloudy, dusty, muddy and icy: four cards retaining examples of all three spelling operations. Both explanatory paragraphs and all four cards are visible without scrolling at the actual Chrome desktop size tested (1440 × 759 logical pixels). An initial four-card Preview left part of the closing explanation below the panel; a separate bounded spacing adjustment fixed that. Mobile remains scrollable rather than shrinking text to force one screen. The three rule boxes and page 1 are retained. Matching older six-example teaching can be reflowed to the selected four examples for display without changing its immutable stored facts.

The shared completed-word card has no small Adie or reserved icon gutter, including the narrow-screen rule. Its new Spelling rule area uses the guarded frozen transformation explanation. For sunny it says “Double the final n before adding -y.” For icy it says “Drop the final e before adding -y.” Unchanged -y bases say to add -y without changing that base. The separate spelling animation and main lesson guide are unchanged.

Suffix reflection and suffix Word Lab completion now use the existing deterministic sentence alignment, as the dynamic prefix completion already does. Fixed token positions shifted the target when sentence words were omitted or inserted. A second issue was nullish fallback from an aligned omission to fixed-index extraction; an aligned omission now remains an empty target attempt. Reflection explicitly renders “Missing word”, “Not included in your sentence”, and “Word to include: sunny”, while true misspellings retain attempted-versus-correct spelling feedback. Context-only sentence changes do not create target errors. Raw submitted sentences remain intact in the attempt ledger; no historical learner evidence is rewritten.

## Source, deployment and data boundaries

`f638dbddcd7626a0ad41ef7d46963926a1d936b3` implements four examples, the rule card and omission correction. Follow-up `4d57f503205ba9d322cfdab35cb1b7e1bd14af4a` fits the complete discovery page at desktop height.

Exact tested Preview: https://scarletts-spells-jnoflovbx-leesanderson1992-hashs-projects.vercel.app

READY deployment: `dpl_7p2ZunDebp7sz43L2xp49LRzLCf2`, project `prj_PShWdOn82RyJ4P6BND0DBZ1TSIEl`, staging Supabase `qkpjbajicacbrphthibk.supabase.co`. AI hold is enabled. Production alias/settings and Dictionary facts were not changed.

All 17 native -y words compiled as authentic targets with native practice and four-example introductions. The existing 17 reviewed bundles in the scoped preservation set still exactly match their earlier audit. Earlier -ful/-less snapshot hashes also matched. Only disposable staging learners/assignments were created for this proof; prior owner lessons were preserved.

## Verification

Focused ESLint, TypeScript noEmit, suffix curriculum regressions, the new dictation omission regression and canonical Group 2 LessonReflection regressions passed. The new actual-adapter regression renders the shared reflection component and verifies an omitted sunny produces an empty attempt/omission card, not day. It also exercises context omission/insertion with a correctly written target and a genuine suny misspelling. The older dynamic-prefix feedback script reaches its pre-existing source-string assertion requiring direct `<LessonReflection` JSX; the current baseline already uses the canonical activity registry. Its earlier alignment/evidence checks passed, and the canonical Group 2 registry-aware regression passed. That obsolete source check was not weakened or claimed green.

The authenticated native Finish/retry proof used real staging functions/DB with mocked Next/admin boundaries. It deliberately removed sunny from its sentence, preserved the raw submitted sentence, saved incorrect target status, passed Finish/retry/completed reload with no duplicate attempts and unchanged snapshot, and rolled the disposable transaction back. Native fixture count: 16 attempt events.

The final exact Preview passed authenticated blank/prefilled workbook downloads, Active export and lesson admin preview. Export exactly equals 17 native selectable IDs.

Actual Chrome proof started at page 1 on the final Preview. It inspected the four-example page above the fold, retained rule boxes and full source bases. It completed all four meaning choices, two splits, four builds and four recall words. The completed sunny card was visually inspected: no small Adie, complete word sum, meaning and the final-n rule. The icy build displayed its final-e rule. In dictation, the test entered “We played outside on a day.” and completed the other three sentences correctly. Reflection visibly identified sunny as missing rather than claiming day was its spelling attempt.

The named **Finish the Word Lab** saved. Reload and reopening the original dated route both retained completion and the reflection. The scoped DB verifier found 14 attempt events: six guided, four production and four dictation, without duplicates after reload/reopening. The sunny dictation row retains the exact omitted-word sentence and is incorrect; the other three dictation rows are correct. Both issued snapshot hashes match their baselines. No audible playback assessment or real learner outcome is claimed.

## Owner review

Fresh unanswered review child `67769720-6c29-4c4f-8fa7-e4e0f86bbabb`, assignment `39cf5526-9b97-402a-af29-c0f53e559f27`, dated 2026-12-06: cloudy, sunny, sandy and icy. Signed in and left on page 2, pending with zero attempts.

Browser QA child `094f7f0d-f19b-4ba2-aadd-37be9f57fd11`, assignment `536b8ba8-b4c0-46f5-8608-b8f1fb06fb52`: sunny, cloudy, icy and dusty, completed with the deliberate omission.

[Open the updated -y staging review](https://scarletts-spells-jnoflovbx-leesanderson1992-hashs-projects.vercel.app/learn/week/adle?child=67769720-6c29-4c4f-8fa7-e4e0f86bbabb&mode=child&adleDate=2026-12-06).

Private environment-bound fixtures/receipts: `.tmp/y-review-fixes-20261206/` and `outputs/y-review-fixes-20261206/`, especially browser-verification.json, browser-baseline.json, reflection-ui.json, coverage-preservation.json, real-word-finish-ADJECTIVE_Y.json and http/summary.json. Inspect before reuse. The first native proof assertion expected an empty raw ledger sentence and was corrected: the ledger properly preserves the full typed sentence; extracted target correctness is separate.

| Skill | Teaching/build UI | Canonical coverage / workbook | Completion | Editorial / Production |
| --- | --- | --- | --- | --- |
| ADJECTIVE_Y | Four examples above fold; rule in icon-free completed card | 17 target/practice cases; no new word facts; blank/prefilled/export passed | Actual omitted-word reflection, named Finish, reload/reopen and DB proof passed | Owner lesson review pending; Production fact review/release remain separate |
