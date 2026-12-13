"use client";
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
export const LessonFooterContext = createContext<HTMLDivElement | null>(null);
/** Keep the activity's own validated action and handler in the lesson footer. */
export function LessonFooterAction({children}:{children:ReactNode}) {
 const target=useContext(LessonFooterContext);
 return target ? createPortal(children,target) : <>{children}</>;
}
