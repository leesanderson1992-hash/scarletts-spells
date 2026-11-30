"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

/** A visual adapter only: BalloonPop owns rounds, choices, checking and scoring. */
export function ArcheryArena(props: { choices: readonly { word: string }[]; round: number; active: boolean; answer: string; onChoose: (word: string) => void }) {
  const arena = useRef<HTMLDivElement>(null);
  const marker = useId().replaceAll(":", "");
  const reduced = useReducedMotion();
  const [aim, setAim] = useState({ x: 500, y: 110 });
  const [shot, setShot] = useState<{ x: number; y: number; id: number; correct: boolean } | null>(null);
  const [firing, setFiring] = useState(false);
  const pendingShot = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pendingShot.current) clearTimeout(pendingShot.current); }, []);
  const choices = useMemo(() => {
    const items = [...props.choices];
    // Deterministic per-round rotation prevents a fixed correct-answer position.
    const shift = props.round % Math.max(items.length, 1);
    return [...items.slice(shift), ...items.slice(0, shift)];
  }, [props.choices, props.round]);
  function point(clientX: number, clientY: number) {
    const rect = arena.current?.getBoundingClientRect();
    return rect ? { x: (clientX - rect.left) / rect.width * 1000, y: (clientY - rect.top) / rect.height * 400 } : { x: 500, y: 110 };
  }
  function focusTarget(button: HTMLButtonElement) {
    const rect = button.getBoundingClientRect();
    return point(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }
  return <div ref={arena} className="greek-archery-arena" aria-label="Archery target boards" onPointerMove={event => setAim(point(event.clientX, event.clientY))}>
    <div className="greek-targets">{choices.map(entry => <button type="button" key={entry.word} className="greek-target-board" disabled={!props.active || firing} aria-label={`Shoot ${entry.word}`} onFocus={event => setAim(focusTarget(event.currentTarget))} onClick={event => {
      if (firing) return;
      const target = focusTarget(event.currentTarget);
      setAim(target); setShot({ ...target, id: Date.now(), correct: entry.word === props.answer }); setFiring(true);
      pendingShot.current = setTimeout(() => { setFiring(false); props.onChoose(entry.word); }, reduced ? 0 : 350);
    }}><span className="greek-target-rings" aria-hidden="true" /><strong>{entry.word}</strong></button>)}</div>
    <svg viewBox="0 0 1000 400" preserveAspectRatio="none" className="greek-archery-overlay" aria-hidden="true">
      <defs><marker id={marker} markerWidth="12" markerHeight="12" refX="10" refY="5" orient="auto"><path d="M0 0 L11 5 L0 10 L3 5Z" fill="currentColor" /></marker></defs>
      {shot ? <g key={shot.id} className={reduced ? "" : "greek-arrow-flight"} style={{ color: shot.correct ? "#b38216" : "#bd4979" }}><line x1="500" y1="355" x2={shot.x} y2={shot.y} stroke="currentColor" strokeWidth="4" markerEnd={`url(#${marker})`} /><circle cx={shot.x} cy={shot.y} r="23" fill="none" stroke="currentColor" strokeWidth="4" /></g> : null}
      <g data-bow-angle={Math.round(Math.atan2(aim.y - 355, aim.x - 500) * 180 / Math.PI + 90)} transform={`translate(500 355) rotate(${Math.atan2(aim.y - 355, aim.x - 500) * 180 / Math.PI + 90})`}>
        <path d="M-65 -5 Q0 -95 65 -5" fill="none" stroke="#9c661d" strokeWidth="13" strokeLinecap="round" /><path d="M-65 -5 L0 18 L65 -5" fill="none" stroke="#f3d88d" strokeWidth="3" /><path d="M0 28 L0 -82 M-10 -69 L0 -86 L10 -69" fill="none" stroke="#f8e4ad" strokeWidth="5" />
      </g>
    </svg>
    <p className="greek-archery-hint">Move to aim. Click a board to shoot. You can also focus a board and press Enter.</p>
  </div>;
}
