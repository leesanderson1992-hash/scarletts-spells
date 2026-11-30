"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GreekRootReviewContent } from "./greek-root-review-content";
import { GreekRootProgressPreview } from "./greek-root-progress-preview";
import { syntheticGreekProgressContext } from "./greek-root-synthetic-context";
import { createSyntheticGreekCheckpoint } from "@/lib/adle/morphology/greek-root-synthetic-checkpoint";
import type { GreekRootProgressV1 } from "@/lib/adle/morphology/greek-root-progress";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import { PreviewThemeControl } from "@/app/dev/adle/preview/preview-theme-control";

type Loaded = { adapter: ReturnType<typeof createSyntheticGreekCheckpoint>; initialProgress?: GreekRootProgressV1; pendingProgress?: GreekRootProgressV1[]; localPreviewComplete: boolean };
/** Explicit browser-local synthetic adapter, mounted only by the guarded dev page. */
export function GreekRootLocalProgressPreview({ content, onBack }: { content: GreekRootReviewContent; onBack: () => void }) {
  const context = useMemo(() => syntheticGreekProgressContext(content), [content]);
  const signature = useMemo(() => semanticJson({ content, context }), [content, context]);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [run, setRun] = useState(0);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [armed, setArmed] = useState(false);
  const storageKey = `scarletts-spells:synthetic-greek-progress:${content.id}`;
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      const adapter = createSyntheticGreekCheckpoint({ storage: window.localStorage, key: storageKey, contentSignature: signature, context });
      const restored = adapter.load();
      if (active) { setLoaded({ adapter, ...restored }); setLoadError(false); }
    }).catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [context, signature, storageKey]);
  const checkpoint = useCallback(async (progress: GreekRootProgressV1) => { if (!loaded) throw new Error("synthetic_adapter_not_ready"); await loaded.adapter.checkpoint(progress); if (mounted.current) setArmed(false); }, [loaded]);
  if (!loaded) return <section className="brand-card p-5"><h1>Local saved-progress exercise</h1><p>{loadError ? "The local checkpoint is invalid or browser storage is unavailable. No saved state was silently replaced." : "Loading the local synthetic checkpoint…"}</p>{loadError ? <button type="button" className="brand-secondary-btn" onClick={() => { window.localStorage.removeItem(storageKey); window.location.reload(); }}>Reset this local checkpoint</button> : null}<button type="button" className="brand-secondary-btn" onClick={onBack}>Back to design review</button></section>;
  const reset = () => { loaded.adapter.reset(); setLoaded({ adapter: loaded.adapter, localPreviewComplete: false }); setArmed(false); setRun(value => value + 1); };
  return <GreekRootProgressPreview key={`${content.id}:${run}`} content={content} initialProgress={loaded.initialProgress} pendingProgress={loaded.pendingProgress} onIntent={value => loaded.adapter.intent(value)} initialLocalComplete={loaded.localPreviewComplete} onCheckpoint={checkpoint} onLocalComplete={progress => loaded.adapter.complete(progress)} reviewTools={<>
    <div className="flex flex-wrap gap-2"><button type="button" className="brand-secondary-btn" onClick={() => { loaded.adapter.failNextCheckpoint(); setArmed(true); }}>{armed ? "Next local save will fail" : "Fail next local save"}</button><button type="button" className="brand-secondary-btn" onClick={() => window.location.reload()}>Reload saved checkpoint</button><button type="button" className="brand-secondary-btn" onClick={reset}>Restart local exercise</button><button type="button" className="brand-secondary-btn" onClick={onBack}>Back to design review</button></div>
    <PreviewThemeControl />
  </>} />;
}
