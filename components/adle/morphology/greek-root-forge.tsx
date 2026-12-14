"use client";

import { useEffect, useRef, useState } from "react";
import { canonicalSnapshotJson } from "@/lib/adle/composable-lesson/canonical-json";
import type { GreekRootReviewWord } from "@/components/adle/morphology/greek-root-review-content";
import type { LatinRootPartRole } from "@/lib/adle/morphology/latin-root-morphology";
import { SnapRail } from "@/components/adle/activities/shared/snap-rail";
import { LessonGuideFeedback } from "./lesson-guide-feedback";
import { AnswerFeedback } from "@/components/adle/activities/shared/answer-feedback";
import { ActivityResultPopup } from "@/components/adle/activities/shared/activity-result-popup";
import { createForgeSoundPlayer } from "@/components/adle/morphology/greek-root-effects";
import { createActivityCheckpointGate, emptyForgeProgress, forgeProgressValid, forgeSignature, greekForgeBank, forgeWithRail, scheduleActivityAdvance, type GreekForgeProgress } from "@/lib/adle/morphology/greek-activity-progress";

export interface GreekRootForgeProps {
  word: Pick<GreekRootReviewWord, "id" | "definition" | "parts">; words: readonly Pick<GreekRootReviewWord, "id" | "definition" | "parts">[];
  /** Other morphology lessons can retain the connection for an explicit Continue. */
  autoAdvance?: boolean;
  presentation?: "prefix";
  continueLabel?: string;
  meaningConnection?: string;
  muted: boolean;
  /** Native lessons supply the exact immutable assigned bank. */
  frozenBank?: ReturnType<typeof greekForgeBank>;
  initialProgress?: GreekForgeProgress;
  onProgress?: (progress: GreekForgeProgress) => void;
  onCheckpoint?: (progress: GreekForgeProgress) => void | Promise<void>;
  onNext: () => void;
}
export function GreekRootForge(props: GreekRootForgeProps) { return <ForgeRun key={props.word.id} {...props} />; }
function ForgeRun(props: GreekRootForgeProps) {
  const prefix = props.presentation === "prefix";
  const tiles = props.word.parts.map(part => ({ id: part.id, text: part.surfaceText, role: part.kind as LatinRootPartRole, gloss: part.gloss }));
  const bank = props.frozenBank ?? greekForgeBank(tiles, props.words.flatMap(entry => entry.parts.map(part => ({ text: part.surfaceText, role: part.kind as LatinRootPartRole, gloss: part.gloss }))));
  const [progress, setProgress] = useState<GreekForgeProgress>(() => {
    const initial = props.initialProgress ?? emptyForgeProgress(tiles.length);
    if (!forgeProgressValid(initial, tiles.map(t => t.id), bank.map(t => t.id), { allowRetryPending: prefix })) throw new Error("forge_restore_invalid");
    return initial;
  });
  const current = useRef(progress);
  const blocked = useRef(false);
  const [railVersion, setRailVersion] = useState(0);
  const [initialRail, setInitialRail] = useState(() => ({ placedIds: [...progress.placedIds], completed: progress.completed }));
  const [restoredComplete] = useState(() => progress.completed);
  const [result, setResult] = useState<"correct" | "wrong" | null>(() => prefix && progress.retryPending ? "wrong" : null);
  const [impact, setImpact] = useState(0);
  const [pending, setPending] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const retry = useRef<(() => void) | null>(null);
  const gate = useRef<ReturnType<typeof createActivityCheckpointGate> | null>(null);
  const player = useRef<ReturnType<typeof createForgeSoundPlayer> | null>(null);
  const onNext = useRef(props.onNext);
  useEffect(() => { onNext.current = props.onNext; }, [props.onNext]);
  useEffect(() => {
    const checkpointGate = createActivityCheckpointGate(), mountedPlayer = createForgeSoundPlayer();
    gate.current = checkpointGate; player.current = mountedPlayer;
    return () => { checkpointGate.dispose(); gate.current = null; mountedPlayer.dispose(); player.current = null; };
  }, []);
  useEffect(() => { if (props.muted) player.current?.stop(); }, [props.muted]);
  useEffect(() => scheduleActivityAdvance({ restored: restoredComplete, completed: result === "correct" && props.autoAdvance !== false, delayMs: 1500, advance: () => onNext.current(), schedule: (fn, ms) => window.setTimeout(fn, ms), clear: id => window.clearTimeout(id as number) }), [result, restoredComplete, props.autoAdvance]);

  function commit(next: GreekForgeProgress, after?: () => void) {
    current.current = next; setProgress(next); props.onProgress?.(next);
    function save() {
      setSaveError(false); setPending(Boolean(props.onCheckpoint)); blocked.current = Boolean(props.onCheckpoint);
      gate.current?.run(next, props.onCheckpoint, () => { blocked.current = false; setPending(false); retry.current = null; after?.(); }, () => { blocked.current = true; setPending(false); setSaveError(true); });
    }
    retry.current = save; save();
  }
  function resetAfterExplanation() {
    const next = emptyForgeProgress(tiles.length);
    commit(next, () => {
      setInitialRail({ placedIds: [...next.placedIds], completed: false });
      setRailVersion(version => version + 1);
      setResult(null);
    });
  }
  return <section className="greek-forge grid gap-5 text-center" data-forge-strike={impact} data-forge-presentation={props.presentation} aria-busy={pending}>
    {prefix ? <div className="prefix-forge-task" aria-label="Your task">
      <span className="prefix-forge-task-label">Your task</span>
      <p className="greek-forge-instruction">Pick the parts of the words to make this meaning:</p>
      <div className="greek-meaning-box">{props.word.definition}</div>
    </div> : <>
      <p className="greek-forge-instruction">{tiles.length === 1 ? "Choose the retained root block, then check the word meaning:" : "Pick the blocks and forge them together to build the word meaning:"}</p>
      <div className="greek-meaning-box">{props.word.definition}</div>
    </>}
    {!prefix && props.meaningConnection && <p className="greek-forge-help"><strong>How the meanings connect:</strong> {props.meaningConnection}</p>}
    {prefix && <p className="forge-edit-hint">Tap a placed tile to remove it and choose another.</p>}
    <fieldset disabled={pending || saveError} className="contents">
    <SnapRail key={railVersion} layout="forge" bankHeading={prefix ? "Word parts" : undefined} placedTileAction={prefix ? "remove" : undefined} tiles={bank} expectedIds={tiles.map(tile => tile.id)} initialProgress={initialRail}
      onProgress={rail => { const next = forgeWithRail(current.current, rail, { allowRetryEdit: prefix }); if (canonicalSnapshotJson(next) !== canonicalSnapshotJson(current.current)) { setResult(null); commit(next); } }}
      showPartMeanings completionSound={false} successAnnouncement={tiles.length===1?"Root block checked successfully":undefined} label="Forge word blocks" muted={props.muted} checkMode="manual" showCheckControl={progress.weldedJoinIndices.length === tiles.length - 1 && !progress.completed}
      onComplete={() => commit({ ...current.current, completed: true }, () => setResult("correct"))}
      onInvalid={() => commit({ ...current.current, weldedJoinIndices: [], completed: false, ...(prefix ? { retryPending: true } : {}) }, () => setResult("wrong"))}
      renderJoinControl={({ index, placedIds, ready, check }) => {
        const signature = forgeSignature(placedIds), joined = progress.placementSignature === signature && progress.weldedJoinIndices.includes(index);
        const left = bank.find(tile => tile.id === placedIds[index])?.text, right = bank.find(tile => tile.id === placedIds[index + 1])?.text;
        return <button type="button" className="greek-forge-joint" data-joined={joined} disabled={!ready || joined || progress.completed || pending || saveError}
          aria-label={`Hammer join ${index + 1}${left && right ? ` between ${left} and ${right}` : ""}`} onClick={() => {
            if (blocked.current || current.current.completed || (current.current.placementSignature === signature && current.current.weldedJoinIndices.includes(index))) return;
            const joins = [...(current.current.placementSignature === signature ? current.current.weldedJoinIndices : []), index];
            void player.current?.play("single", props.muted); setImpact(value => value + 1);
            commit({ placedIds: [...placedIds], placementSignature: signature, weldedJoinIndices: joins, completed: false }, () => { if (joins.length === tiles.length - 1) check(); });
          }}><span aria-hidden="true">{joined ? "✦" : "⚒"}</span><small>{joined ? "Joined" : prefix ? `Join ${index + 1}` : "Smash"}</small></button>;
      }} />
    </fieldset>
    {pending ? <p role="status">Saving your word…</p> : null}
    {saveError ? <p role="alert">Your word could not be saved. <button type="button" onClick={() => retry.current?.()}>Try saving again</button>.</p> : null}
    {impact > 0 && !prefix ? <span key={impact} className="greek-forge-impact" aria-hidden="true">✦</span> : null}
    {props.autoAdvance === false && <AnswerFeedback enabled correct={restoredComplete ? true : result === null ? null : result === "correct"} muted={props.muted} attemptKey={impact} sound={result !== "wrong"} />}
    {(restoredComplete || props.autoAdvance === false && result === "correct") ? <div className="grid justify-items-center gap-2"><strong>{props.autoAdvance === false ? "Word forged!" : "This word is already forged."}</strong><button type="button" className="brand-primary-btn" onClick={props.onNext}>{props.continueLabel ?? "Continue"}</button></div> : null}
    {prefix && result === "wrong" && <div className="forge-retry" data-forge-retry>
      <LessonGuideFeedback><strong>Not quite.</strong> {props.meaningConnection} Let’s try again.</LessonGuideFeedback>
      <button type="button" className="brand-primary-btn" disabled={pending || saveError} onClick={resetAfterExplanation}>Let’s try again</button>
    </div>}
    {!prefix && result && (result !== "correct" || props.autoAdvance !== false) ? <ActivityResultPopup correct={result === "correct"} message={result === "correct" ? "Word forged!" : "Those parts do not build the word for this meaning. Change a block or its order."} onRetry={result === "wrong" ? () => setResult(null) : undefined} /> : null}
  </section>;
}
