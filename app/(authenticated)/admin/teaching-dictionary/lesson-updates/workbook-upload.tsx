"use client";

import { useEffect, useRef, useState } from "react";
import { type MultiSenseImportState } from "../multi-sense-actions";

type Checkpoint = { file: File; offset: number; result: MultiSenseImportState };
const actionClass = "inline-flex rounded-lg bg-[color:var(--scarlett)] px-4 py-2 font-semibold text-[color:var(--ink)] disabled:opacity-50";
async function localCheckpoint(skill: string, value?: Checkpoint | null): Promise<Checkpoint | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("dictionary-workbook-upload", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("uploads");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("uploads", value === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("uploads");
      const request = value === undefined ? store.get(skill) : value === null ? store.delete(skill) : store.put(value, skill);
      tx.oncomplete = () => { db.close(); resolve(value === undefined ? request.result : undefined); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}
function mergeResult(previous: MultiSenseImportState, next: MultiSenseImportState): MultiSenseImportState {
  return { ...next, words: (previous.words ?? 0) + (next.words ?? 0), approved: (previous.approved ?? 0) + (next.approved ?? 0),
    alreadyApproved: (previous.alreadyApproved ?? 0) + (next.alreadyApproved ?? 0),
    lessons: [...previous.lessons ?? [], ...next.lessons ?? []], issues: [...previous.issues ?? [], ...next.issues ?? []],
    familyTasks: [...previous.familyTasks ?? [], ...next.familyTasks ?? []], conflicts: [...previous.conflicts ?? [], ...next.conflicts ?? []] };
}
export function WorkbookUpload({ skill, onResult, onPending, onFileChange }: {
  skill: string; onResult: (result: MultiSenseImportState, finished: boolean) => void;
  onPending: (pending: boolean) => void; onFileChange: () => void;
}) {
  const [saved, setSaved] = useState<Checkpoint>();
  const [size, setSize] = useState(1);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const mounted = useRef(true);
  const pause = useRef(false);
  const busy = useRef(false);
  useEffect(() => {
    mounted.current = true;
    onPending(false);
    localCheckpoint(skill).then(value => { if (mounted.current && value) { setSaved(value); onResult(value.result, false); setMessage(value.result.uploadComplete ? "This workbook is saved. Open Preview to publish the ready words." : "A previous workbook is saved on this device. Resume to continue from its last batch."); } }).catch(() => {});
    return () => { mounted.current = false; pause.current = true; };
  }, [skill, onPending, onResult]);
  async function run(checkpoint: Checkpoint) {
    if (busy.current) return;
    busy.current = true; pause.current = false; setRunning(true); onPending(true);
    let current = checkpoint;
    try {
      for (;;) {
        setSaved(current);
        try { await localCheckpoint(skill, current); } catch { setMessage("This browser cannot keep the file after reload. Saved Dictionary facts remain safe; reselect the same file to resume."); }
        const form = new FormData();
        form.set("workbook_skill", skill); form.set("review_workbook", current.file);
        form.set("workbook_batch_size", String(size)); form.set("workbook_batch_offset", String(current.offset));
        const request = await fetch("/api/admin/teaching-dictionary/workbook-upload", { method: "POST", body: form });
        const response: MultiSenseImportState = await request.json();
        if (response.error || !response.progress) { onResult({ ...current.result, error: response.error ?? "The batch could not finish. Retry to resume safely.", familyReviewHref:response.familyReviewHref }, false); break; }
        const result = mergeResult(current.result, response);
        const finished = response.progress.nextOffset >= response.progress.total;
        result.uploadComplete = finished && !result.issues?.length;
        current = { ...current, offset: response.progress.nextOffset, result };
        setSaved(current);
        // Save the acknowledgement before starting another request. The server
        // checkpoint also protects a response lost before this local write.
        try { await localCheckpoint(skill, current); } catch { /* server checkpoint remains durable */ }
        if (!mounted.current) break;
        onResult(result, finished);
        if (finished) {
          setMessage(result.issues?.length ? "Saved words are retained. Resolve the listed issues, or retry the unfinished stages." : "Selected words saved. Publishing remains your decision.");
          break;
        }
        if (pause.current) { setMessage("Paused after the current batch. Saved facts are retained."); break; }
        if (response.progress.nextOffset <= response.progress.offset) throw new Error("The batch did not advance. Retry to resume safely.");
      }
    } catch {
      setMessage("The connection was interrupted. Saved facts are retained. Resume to retry the unfinished batch safely.");
    } finally { busy.current = false; if (mounted.current) { setRunning(false); onPending(false); } }
  }
  const progress = saved?.result.progress;
  return <div className="space-y-3">
    <p className="text-sm">Approved supporting Dictionary facts are reused by default. Missing supporting entries and meanings save first. In -ing and -ed workbooks, choose “Save reviewed revisions” under Supporting fact action to save reviewed changes to existing bases in the same upload. Supporting entries are not lesson targets. Publish ready words from Preview.</p>
    <form onSubmit={event => {
      event.preventDefault();
      const file = new FormData(event.currentTarget).get("review_workbook");
      if (!(file instanceof File) || !file.size) return;
      onFileChange(); setMessage("");
      void run({ file, offset: 0, result: {} });
    }} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 font-medium">Corrected workbook
        <input type="file" name="review_workbook" accept=".xlsx" required disabled={running} onChange={() => { onFileChange(); setMessage(""); }} className="rounded-lg border border-[var(--border)] p-2" />
      </label>
      <label className="grid gap-1 font-medium">Words per batch
        <select value={size} disabled={running} onChange={event => setSize(Number(event.target.value))} className="rounded-lg border border-[var(--border)] p-2">
          <option value={1}>1 word (smallest)</option><option value={3}>3 words</option><option value={5}>5 words</option>
        </select>
      </label>
      <button disabled={running} className={actionClass}>Check workbook</button>
    </form>
    {saved && <p>Workbook: <strong>{saved.file.name}</strong></p>}
    {progress && <div role="status" aria-live="polite">
      <progress aria-label="Workbook words checked" max={progress.total} value={saved.offset} className="w-full" />
      <p>{saved.offset} of {progress.total} entries checked · {saved.result.words ?? 0} saved</p>
    </div>}
    {running && <p role="status">{progress ? "Saving the next batch and preparing its lesson connections…" : "Checking workbook and saving the first batch…"} Each completed word is saved separately.</p>}
    {message && <p role="status">{message}</p>}
    {running ? <button type="button" className={actionClass} onClick={() => { pause.current = true; setMessage("Pausing when this batch finishes…"); }}>Pause after this batch</button>
      : saved && !saved.result.uploadComplete && <button type="button" className={actionClass} onClick={() => {
        const retry = progress && saved.offset >= progress.total;
        void run(retry ? { ...saved, offset: 0, result: {} } : saved);
      }}>Resume saved workbook</button>}
  </div>;
}
