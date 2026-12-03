"use client";
import { useState } from "react";
export function ApprovedConnectionButton({ skill, wordId, senseId }: { skill: string; wordId: string; senseId: string }) {
  const [status, setStatus] = useState<"idle" | "saving" | "connected">("idle");
  const [error, setError] = useState("");
  async function connect() {
    setStatus("saving"); setError("");
    try {
      const response = await fetch("/api/admin/teaching-dictionary/lesson-connections", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skill, wordId, senseId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Connection interrupted. Retry to continue.");
      setStatus("connected");
    } catch (cause) { setStatus("idle"); setError(cause instanceof Error ? cause.message : "Connection interrupted. Retry to continue."); }
  }
  return <div className="space-y-2">
    {status === "connected" ? <p role="status">Approved facts connected. <a className="underline" href={"/admin/teaching-dictionary/lesson-updates?skill=" + encodeURIComponent(skill) + "&view=preview"}>Refresh Publish preview</a></p>
      : <button type="button" disabled={status === "saving"} onClick={connect} className="rounded border px-3 py-2 font-semibold disabled:opacity-60">{status === "saving" ? "Connecting…" : "Connect approved facts"}</button>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
