"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PrefixPublishJob } from "@/lib/teaching-dictionary-manager/prefix-publish-jobs";
const endpoint = "/api/admin/teaching-dictionary/prefix-publish";
const labels = { checking: "Checking Dictionary facts", assigning: "Approving lesson words", publishing: "Publishing the lesson update", verifying: "Verifying the published words", completed: "Active in ADLE", blocked: "Needs review" };
export function PrefixPublishPanel({ skill, wordIds, draftIds }: { skill: string; wordIds: string[]; draftIds: string[] }) {
  const [job, setJob] = useState<PrefixPublishJob | null>(null);
  const [loading, setLoading] = useState(true), [running, setRunning] = useState(false), [error, setError] = useState("");
  const mounted = useRef(false), stop = useRef(false), requestId = useRef<string | null>(null);
  useEffect(() => {
    mounted.current = true; stop.current = false; const controller = new AbortController();
    fetch(`${endpoint}?${new URLSearchParams({ skill })}`, { signal: controller.signal })
      .then(async response => { const data = await response.json(); if (!response.ok) throw Error(data.error); return data; })
      .then(data => { if (mounted.current) setJob(data.job); })
      .catch(cause => { if (mounted.current && !controller.signal.aborted) setError(cause.message); })
      .finally(() => { if (mounted.current) setLoading(false); });
    return () => { mounted.current = false; stop.current = true; controller.abort(); };
  }, [skill]);
  async function send(action: string, id?: string): Promise<PrefixPublishJob> {
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill, action, jobId: id, requestId: requestId.current, wordIds, draftIds }) });
    const data = await response.json(); if (!response.ok || !data.job) throw Error(data.error || "Could not load publishing progress."); return data.job;
  }
  async function run() {
    if (running) return;
    setError(""); setRunning(true); stop.current = false;
    if (job?.phase === "blocked" || job?.phase === "completed") requestId.current = null;
    requestId.current ??= crypto.randomUUID();
    try {
      let current = job?.phase !== "completed" && job?.phase !== "blocked" && job ? job : await send("start");
      if (mounted.current) setJob(current);
      while (!stop.current && current.phase !== "completed" && current.phase !== "blocked") {
        current = await send("process", current.id);
        if (mounted.current) setJob(current);
        if (current.error) throw Error(current.error);
        if (current.lease_until) { setError("Another request is still finishing. Progress is saved; Resume after it finishes."); break; }
      }
      if (current.phase === "completed" && mounted.current) requestId.current = null;
    } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : "Connection interrupted. Resume your saved progress."); }
    finally { if (mounted.current) setRunning(false); }
  }
  const total = job?.draft_ids.length ?? draftIds.length;
  const done = job ? job.checked_count + job.assigned_count + (job.phase === "verifying" || job.phase === "completed" ? 1 : 0) + (job.phase === "completed" ? 1 : 0) : 0;
  return <section aria-label="Publish prefix words" className="space-y-3 rounded-xl border bg-white p-4">
    <h3 className="font-semibold">Publish reviewed prefix words</h3>
    <p className="text-sm">Checks run in small batches. Progress is saved so you can return and resume. Words become Active after the lesson update is published and verified.</p>
    <p><Link className="underline" href={`/admin/teaching-dictionary/lesson-updates/publish?skill=${skill}`}>Open saved publishing progress</Link></p>
    {job?.phase === "completed" && <Link className="underline" href={`/admin/teaching-dictionary/lesson-updates?skill=${skill}&view=preview`}>Review updated word status</Link>}
    {!loading && !job && !draftIds.length && <p className="text-sm">No unfinished publication for this lesson. Choose ready words in Bulk review to start.</p>}
    {error && <p role="alert" className="text-rose-900">{error}</p>}
    {job && <div role="status" aria-live="polite">
      <p className="font-semibold">{labels[job.phase]}{job.phase === "completed" ? ` · ${total} words` : ""}</p>
      {Boolean(job.blocked_reviews?.length) && <p role="status">{job.blocked_reviews!.length} words stayed in Bulk review. Their saved facts are retained.</p>}
      <p className="text-sm">{job.checked_count} of {total} checked · {job.assigned_count} of {total} approved for the lesson</p>
      <progress className="w-full" aria-label="Prefix publishing progress" value={done} max={total * 2 + 2} />
    </div>}
    {(job || draftIds.length > 0) && (job?.phase !== "completed" || wordIds.some(id => !job.word_ids.includes(id))) && <div className="flex gap-3">
      <button type="button" className="rounded-lg bg-pink-600 px-4 py-2 text-white disabled:opacity-50" disabled={loading || running || (!job || job.phase === "blocked" || job.phase === "completed") && !draftIds.length}
        onClick={() => void run()}>{loading ? "Loading saved progress…" : running ? "Publishing…" : job && job.phase !== "completed" && job.phase !== "blocked" ? "Resume publishing" : `Publish ${draftIds.length} ready words`}</button>
      {running && <button type="button" className="rounded-lg border px-4 py-2" onClick={() => { stop.current = true; }}>Pause after this step</button>}
    </div>}
  </section>;
}
