"use client";

import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from "react";

export const LessonGuideFeedbackContext = createContext<((id: string, message: string | null) => void) | null>(null);

/** Activity feedback is spoken by the scene's guide. Standalone activities keep their inline feedback. */
export function LessonGuideFeedback({ children, className }: { children: ReactNode; className?: string }) {
  const publish = useContext(LessonGuideFeedbackContext);
  const id = useId();
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!publish) return;
    publish(id, content.current?.textContent?.trim() || null);
    return () => publish(id, null);
  }, [children, id, publish]);
  return <div ref={content} hidden={Boolean(publish)} aria-live={publish ? undefined : "polite"} className={className}>{children}</div>;
}
