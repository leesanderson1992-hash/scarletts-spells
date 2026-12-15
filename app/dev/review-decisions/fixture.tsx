"use client";

import { useEffect, useRef, useState } from "react";
import { ReviewActionSubmitButton, ReviewDecisionGroup } from "@/app/courses/review/review-action-submit-button";
import { ReviewSendBackButton } from "@/app/courses/review/review-send-back-button";

/** No persistence: hold a real React form action until the browser test releases it. */
export function ReviewDecisionsFixture() {
  const finish = useRef<(() => void) | null>(null);
  const [result, setResult] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  async function submit(data: FormData) {
    await new Promise<void>((resolve) => { finish.current = resolve; });
    setResult(`Saved: ${String(data.get("parent_review_note") ?? "")}`);
  }
  return <main>
    {ready ? <p data-testid="ready">Ready</p> : null}
    <label>Parent note<textarea name="parent_review_note" form="send-back" /></label>
    <ReviewDecisionGroup><form id="send-back" action={submit} aria-label="Send back">
      <label><input type="checkbox" name="confirmed" required />I reviewed the work</label>
      <ReviewSendBackButton />
    </form>
    <form action={submit} aria-label="Approve">
      <ReviewActionSubmitButton disabled={false} className="brand-primary-btn" pendingLabel="Approving…">
        Approve / mark complete
      </ReviewActionSubmitButton>
    </form>
    </ReviewDecisionGroup>
    <button type="button" onClick={() => finish.current?.()}>Finish request</button>
    <p data-testid="result">{result}</p>
  </main>;
}
