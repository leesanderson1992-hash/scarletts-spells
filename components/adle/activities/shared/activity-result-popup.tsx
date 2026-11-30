"use client";

/** Brief, non-modal feedback. The owning activity controls retry or advancement. */
export function ActivityResultPopup(props: { correct: boolean; message: string; onRetry?: () => void }) {
  return <div className="activity-result-popup" data-correct={props.correct} role="status" aria-live="assertive" data-adie-inline="off">
    <span className="activity-result-symbol" aria-hidden="true">{props.correct ? "✓" : "×"}</span>
    <strong>{props.correct ? "Correct!" : "Not quite"}</strong>
    <p>{props.message}</p>
    {props.onRetry ? <button type="button" onClick={props.onRetry} className="brand-secondary-btn">Try again</button> : null}
  </div>;
}
