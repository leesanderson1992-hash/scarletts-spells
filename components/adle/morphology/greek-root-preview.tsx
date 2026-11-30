"use client";

import { useEffect, useState } from "react";
import { GreekRootLocalProgressPreview } from "./greek-root-local-progress-preview";
import fixture from "@/data/teaching-dictionary/greek-root-audit/greek-preview-fixture.json";
import { GreekRootLessonPreview } from "./greek-root-lesson-preview";
import type { GreekRootReviewContent } from "./greek-root-review-content";

const REVIEW_CONTENT: GreekRootReviewContent = {
  id: fixture.fixtureId,
  families: fixture.families,
  words: fixture.words,
};

export function GreekRootPreview() {
  const [mode, setMode] = useState<"loading" | "design" | "exercise">("loading");
  useEffect(() => { void Promise.resolve().then(() => { try { setMode(window.sessionStorage.getItem("greek-progress-preview-mode") === "exercise" ? "exercise" : "design"); } catch { setMode("design"); } }); }, []);
  function select(value: boolean) { try { window.sessionStorage.setItem("greek-progress-preview-mode", value ? "exercise" : "design"); } catch { /* Checkpoint storage has its own explicit failure UI. */ } setMode(value ? "exercise" : "design"); }
  if (mode === "loading") return <p role="status">Loading the local design preview…</p>;
  return mode === "exercise" ? <GreekRootLocalProgressPreview content={REVIEW_CONTENT} onBack={() => select(false)} /> : <GreekRootLessonPreview content={REVIEW_CONTENT} reviewTools={<button type="button" className="brand-secondary-btn" onClick={() => select(true)}>Exercise local saved progress</button>} />;
}
