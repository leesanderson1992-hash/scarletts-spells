"use client";

import { useLinkStatus } from "next/link";

/** Immediate feedback while a dynamic destination is being rendered. */
export function NavigationPending() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="ml-2 text-xs" aria-live="polite">Loading…</span> : null;
}
