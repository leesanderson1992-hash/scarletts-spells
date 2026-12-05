"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { BasePublishResult } from "@/lib/teaching-dictionary-manager/base-word-bulk-publication";
import { BASE_PUBLISH_BATCH_SIZE, type BasePublishChoice } from "@/lib/teaching-dictionary-manager/base-word-publication-contract";

type Row = { id: string; word: string; choices: { id: string; definition: string }[] };
const storageKey = "identify-base-publication-v1";
const storageEvent = "identify-base-publication-changed";
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener); window.addEventListener(storageEvent, listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener(storageEvent, listener); };
}
function snapshot() { try { return sessionStorage.getItem(storageKey); } catch { return null; } }
const noSubscription = () => () => {};
function savedChoices(raw: string | null): BasePublishChoice[] | null {
  try {
    const saved = JSON.parse(raw ?? "null");
    return Array.isArray(saved) && saved.length > 0 && saved.length <= 2000 &&
      saved.every(item => typeof item?.wordId === "string" && typeof item?.senseId === "string") ? saved : null;
  } catch { return null; }
}
export function BaseWordPublishPanel({ rows }: { rows: Row[] }) {
  const router = useRouter(), stop = useRef(false), mounted = useRef(false);
  const [selected, setSelected] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.filter(row => row.choices.length === 1).map(row => [row.id, row.choices[0].id])));
  const plan = savedChoices(useSyncExternalStore(subscribe, snapshot, () => null));
  const loading = !useSyncExternalStore(noSubscription, () => true, () => false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ checked: 0, total: 0, active: 0 });
  const [error, setError] = useState(""), [blocked, setBlocked] = useState<{ id: string; reason: string }[]>([]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stop.current = true; };
  }, []);
  function persist(remaining: BasePublishChoice[]) {
    try {
      if (remaining.length) sessionStorage.setItem(storageKey, JSON.stringify(remaining));
      else sessionStorage.removeItem(storageKey);
      window.dispatchEvent(new Event(storageEvent));
    } catch { /* Reloading the review still shows only words needing publication. */ }
  }
  async function run() {
    if (running) return;
    let remaining = plan ?? Object.entries(selected).map(([wordId, senseId]) => ({ wordId, senseId }));
    if (!remaining.length) return;
    stop.current = false; setRunning(true); setError(""); setBlocked([]);
    setProgress({ checked: 0, total: remaining.length, active: 0 }); persist(remaining);
    try {
      while (remaining.length && !stop.current) {
        const batch = remaining.slice(0, BASE_PUBLISH_BATCH_SIZE);
        const response = await fetch("/api/admin/teaching-dictionary/base-word-publish", { method: "POST",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choices: batch }) });
        const result: BasePublishResult = await response.json();
        if (!response.ok) throw Error(result.error || "Could not check publishing progress. Resume to retry.");
        if (result.error) throw Error(result.error);
        remaining = remaining.slice(batch.length);
        persist(remaining);
        if (mounted.current) {
          setProgress(previous => ({ ...previous, checked: previous.checked + batch.length,
            active: previous.active + result.publishedWordIds.length + result.alreadyActiveWordIds.length }));
          setBlocked(previous => [...previous, ...result.blocked]);
          setSelected(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !batch.some(word => word.wordId === id))));
        }
      }
      if (mounted.current) router.refresh();
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Connection interrupted. Resume to check the remaining words.");
    } finally { if (mounted.current) setRunning(false); }
  }
  const chosen = rows.filter(row => selected[row.id] && row.choices.some(choice => choice.id === selected[row.id]));
  const locked = loading || running || plan !== null;
  return <section aria-label="Publish ready Base Words" className="space-y-3 rounded-lg border p-4">
    <h3 className="text-lg font-semibold">Approve and publish ready words</h3>
    <p>Reuse the approved Dictionary facts. Words are checked and published in batches; any word that needs more information stays in review.</p>
    {plan && !running && <p role="status">{plan.length} words in your saved selection. Resume to check which still need publishing.</p>}
    {error && <p role="alert" className="text-rose-900">{error}</p>}
    {progress.total > 0 && <div role="status" aria-live="polite">
      <p>{progress.checked} of {progress.total} checked · {progress.active} confirmed Active</p>
      <progress className="w-full" aria-label="Base Word publishing progress" value={progress.checked} max={progress.total} />
    </div>}
    {blocked.length > 0 && <div><p>These words remain in review:</p><ul className="list-disc pl-5">
      {blocked.map(row => <li key={row.id}><Link className="underline" href={"/admin/teaching-dictionary/" + row.id}>
        {rows.find(word => word.id === row.id)?.word ?? "Open word review"}</Link>: {row.reason}</li>)}
    </ul></div>}
    {rows.length > 0 && <>
      <div className="flex gap-3">
        <button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={locked}
          onClick={() => setSelected(Object.fromEntries(rows.flatMap(row => {
            const sense = selected[row.id] || (row.choices.length === 1 ? row.choices[0].id : "");
            return sense ? [[row.id, sense]] : [];
          })))}>Select all with a chosen meaning</button>
        <button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={locked}
          onClick={() => setSelected({})}>Clear selection</button>
      </div>
      <ul className="divide-y">{rows.map(row => <li key={row.id} className="space-y-2 py-3">
        <label className="flex items-center gap-2">
          <input type="checkbox" disabled={locked || row.choices.length > 1 && !selected[row.id]}
            checked={Boolean(selected[row.id])} onChange={event => setSelected(previous => {
              const next = { ...previous }; if (event.target.checked) next[row.id] = row.choices[0].id;
              else delete next[row.id]; return next;
            })} />
          <span>Publish {row.word}</span>
        </label>
        <label className="grid gap-1">Teaching meaning for {row.word}
          <select disabled={locked} value={selected[row.id] ?? ""} className="rounded border p-2"
            onChange={event => setSelected(previous => { const next = { ...previous };
              if (event.target.value) next[row.id] = event.target.value; else delete next[row.id]; return next; })}>
            <option value="">{row.choices.length === 1 ? "Not selected" : "Choose a meaning"}</option>
            {row.choices.map(choice => <option key={choice.id} value={choice.id}>{choice.definition}</option>)}
          </select>
        </label>
      </li>)}</ul>
    </>}
    <div className="flex flex-wrap gap-3">
      <button type="button" disabled={loading || running || !(plan?.length || chosen.length)}
        className="rounded-lg bg-pink-600 px-4 py-2 text-white disabled:opacity-50" onClick={() => void run()}>
        {loading ? "Loading selection…" : running ? "Publishing…" : plan ? "Resume publishing" : "Approve and publish " + chosen.length + " selected words"}
      </button>
      {running && <button type="button" className="rounded border px-3 py-2" onClick={() => { stop.current = true; }}>Pause after this batch</button>}
      {plan && !running && <button type="button" className="rounded border px-3 py-2" onClick={() => { persist([]); setError(""); }}>
        Choose different words</button>}
    </div>
    {!rows.length && !plan && <p>No words are currently ready to publish.</p>}
  </section>;
}
