"use client";
import { useState } from "react";
import Link from "next/link";
import type { WordLessonProgress } from "@/lib/teaching-dictionary-manager/word-lesson-progress";
import { changeWordLessonAssignment } from "./word-lesson-actions";

const labels = { "already-live": "Already live", "ready-to-publish": "Ready to publish", "needs-attention": "Needs attention", excluded: "Excluded" };
export function WordLessonProgressPanel({ wordId, senseId, rows, state, dirty, name, recheck, assignmentSaved }: {
  wordId: string; senseId: string; rows: WordLessonProgress[]; state: "idle" | "loading" | "ready" | "error";
  dirty: boolean; name: (key: string) => string; recheck: () => void;
  assignmentSaved: (skill: string, assigned: boolean) => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  async function change(row: WordLessonProgress) {
    setPending(row.skillKey); setMessage(null);
    try {
      const assigning = row.status === "excluded";
      const result = await changeWordLessonAssignment({ wordId, skillKey: row.skillKey, senseId,
        action: assigning ? "assign" : "deassign" });
      setMessage({ ok: result.ok, text: result.message });
      if (result.ok) assignmentSaved(row.skillKey, assigning);
    } catch { setMessage({ ok: false, text: "The assignment could not be saved. Recheck and try again." }); }
    finally { setPending(null); }
  }
  return <section aria-label="Readiness by lesson step" className="mb-5 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold">Readiness by lesson step</h3>
        <p className="text-sm text-[color:var(--mid)]">Checks use saved dictionary facts for the selected meaning. A ready step still needs lesson approval and publication.</p></div>
      <button type="button" disabled={state === "loading" || pending !== null} onClick={recheck}
        className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-semibold disabled:opacity-50">
        {state === "loading" ? "Checking readiness…" : "Recheck readiness"}</button>
    </div>
    {dirty && <p role="status" className="rounded bg-amber-50 p-3 text-sm text-amber-950">Unsaved changes. Save the dictionary changes before using these checks to approve a lesson.</p>}
    {state === "error" && <p role="alert" className="text-sm text-rose-800">Readiness checks are unavailable. Recheck before changing lesson assignments.</p>}
    {message && <p role={message.ok ? "status" : "alert"} className="rounded border border-[var(--border)] p-3 text-sm">{message.text}</p>}
    {state === "ready" && rows.filter(row => !row.senseId || row.senseId === senseId).map(row => <article key={row.skillKey}
      aria-label={`${name(row.skillKey)} lesson readiness`} className="rounded-xl border border-[var(--border)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h4 className="font-semibold">{name(row.skillKey)}</h4>
          <p className="text-sm">{row.supportOnly ? "Teaching support — not a spelling target" : labels[row.status]}</p></div>
        {!row.supportOnly && <button type="button" disabled={dirty || pending !== null} onClick={() => change(row)}
          className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-semibold disabled:opacity-50">
          {pending === row.skillKey ? "Saving assignment…" : row.status === "excluded" ? "Assign to lesson again" : "Deassign from lesson"}
        </button>}
      </div>
      {row.supportOnly ? <p className="mt-2 text-sm">The historical language classifies this root. Reviewed member words provide the lesson’s spelling targets.</p> : <>
        <ol className="mt-4 grid gap-2 text-sm xl:grid-cols-2">{row.steps.map(step => <li key={step.key}
          className={`rounded-lg border p-3 ${step.pending ? "border-[var(--border)]" : step.ready ? "border-emerald-200" : "border-amber-200"}`}>
          <p className="flex flex-wrap justify-between gap-2"><strong>{step.label}</strong>
            <span className={`rounded-full px-2 py-0.5 ${step.pending ? "bg-[var(--mist)] text-[color:var(--mid)]" : step.ready ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-950"}`}>{step.pending ? "Not checked" : step.ready ? "✓ Ready" : "Needs attention"}</span></p>
          <p className="mt-1 text-[color:var(--mid)]">{step.detail}</p>
          {!step.ready && step.href && <a className="mt-1 inline-block underline" href={step.href}>Review this step</a>}
        </li>)}</ol>
        {row.blockers.length > 0 && <ul className="mt-3 list-disc pl-5 text-sm">{row.blockers.map(issue => <li key={issue}>{issue}</li>)}</ul>}
        <p className="mt-3 text-sm"><Link href={row.bulkHref} className="font-semibold underline">Open Bulk review and publication</Link></p>
        {row.status === "excluded" && <p className="mt-2 text-sm">This word stays out of this lesson until explicitly assigned again. Its dictionary entry and family membership are kept.</p>}
      </>}
    </article>)}
  </section>;
}
