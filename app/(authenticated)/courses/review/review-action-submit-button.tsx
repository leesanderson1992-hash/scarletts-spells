"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

const DecisionContext = createContext<{ busy: boolean; release: () => void } | null>(null);

export function ReviewDecisionGroup({ children, className }: { children: ReactNode; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState(false);
  return <DecisionContext.Provider value={{ busy, release: () => setBusy(false) }}>
    <div className={className} onInvalidCapture={() => setInvalid(true)}
      onSubmitCapture={() => { setInvalid(false); setBusy(true); }}>
      {children}
      {invalid ? <p role="alert" className="text-sm text-amber-950">Check the required review confirmations before continuing.</p> : null}
    </div>
  </DecisionContext.Provider>;
}

/** Hold completion while a newly added item has not yet been read back from the server. */
export function ReviewActionSubmitButton(props: {
  disabled: boolean;
  className: string;
  children: ReactNode;
  pendingLabel?: string;
  pendingMessage?: string;
}) {
  const { pending } = useFormStatus();
  const decisions = useContext(DecisionContext);
  const wasPending = useRef(false);
  useEffect(() => {
    if (pending) wasPending.current = true;
    else if (wasPending.current) {
      wasPending.current = false;
      decisions?.release();
    }
  }, [pending, decisions]);
  const [newItemPendingRefresh, setNewItemPendingRefresh] = useState(false);
  useEffect(() => {
    const onAdded = () => setNewItemPendingRefresh(true);
    const onRefreshed = () => setNewItemPendingRefresh(false);
    window.addEventListener("review-word-added", onAdded);
    window.addEventListener("review-data-refreshed", onRefreshed);
    return () => {
      window.removeEventListener("review-word-added", onAdded);
      window.removeEventListener("review-data-refreshed", onRefreshed);
    };
  }, []);
  return <>
    <button type="submit" className={props.className} aria-busy={pending}
    disabled={pending || decisions?.busy || props.disabled || newItemPendingRefresh}
    title={newItemPendingRefresh ? "Open the updated Context or Misspellings section before completing review." : undefined}>
    {pending ? props.pendingLabel ?? "Saving review…" : props.children}
    </button>
    {pending ? <p role="status" aria-live="polite" className="text-sm text-sky-900">
      {props.pendingMessage ?? "Saving your review. Please wait."}
    </p> : null}
  </>;
}
