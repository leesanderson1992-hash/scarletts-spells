"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OUS_MEANING_ACTIVITIES, OUS_MEANING_ACTIVITY_HELP, ousMeaningActivityLabel } from "@/lib/teaching-dictionary-manager/ous-meaning-activity";
import type { OusMeaningActivityRow } from "@/lib/teaching-dictionary-manager/ous-meaning-choices";
import { saveOusMeaningActivity } from "./ous-meaning-actions";

function MeaningActivityChoice({ row }: { row: OusMeaningActivityRow }) {
  const router = useRouter();
  const [value, setValue] = useState(ousMeaningActivityLabel(row.activity || undefined));
  const [revision, setRevision] = useState(row.revision);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return <form className="space-y-2 rounded-lg border p-4" action={form => startTransition(async () => {
    const result = await saveOusMeaningActivity(form);
    setMessage(result.message); setFailed(!result.ok);
    if (result.ok) { setRevision(result.revision ?? revision); router.refresh(); }
  })}>
    <h3 className="font-semibold"><Link prefetch={false} className="underline" href={"/admin/teaching-dictionary/" + row.id + "#td-ous-meaning-activity"}>{row.word}</Link></h3>
    <p className="text-sm">{row.definition}</p>
    <input type="hidden" name="word_id" value={row.id} /><input type="hidden" name="sense_id" value={row.senseId} /><input type="hidden" name="revision" value={revision} />
    <label className="grid gap-1 text-sm">Meaning activity for {row.word}
      <select name="meaning_activity" required value={value} disabled={pending || !row.senseId} onChange={event => { setValue(event.target.value); setMessage(""); }} className="rounded border p-2">
        <option value="">Choose an activity</option>
        {OUS_MEANING_ACTIVITIES.map(label => <option key={label} value={label}>{label}</option>)}
      </select>
    </label>
    <button type="submit" disabled={pending || !value || !row.senseId} className="rounded border px-4 py-2 font-semibold disabled:opacity-50">{pending ? "Saving choice…" : "Save meaning activity"}</button>
    {!row.senseId && <p className="text-sm"><Link className="underline" href={"/admin/teaching-dictionary/" + row.id + "#td-overview"}>Open the teaching meaning</Link></p>}
    {message && <p role={failed ? "alert" : "status"} className="text-sm">{message}</p>}
  </form>;
}

export function OusMeaningActivityPanel({ rows }: { rows: OusMeaningActivityRow[] }) {
  if (!rows.length) return null;
  return <section id="td-ous-meaning-activity" className="scroll-mt-6 space-y-4 rounded-xl border p-5" aria-label="Meaning activities for -ous/-ious/-eous">
    <h2 className="text-xl font-semibold">Meaning activity · -ous/-ious/-eous</h2>
    <p className="text-sm">{OUS_MEANING_ACTIVITY_HELP}</p>
    <p className="text-sm">You can save this choice while a family or another fact is missing. Saving does not publish or assign the word.</p>
    {rows.map(row => <MeaningActivityChoice key={row.id + ":" + row.senseId} row={row} />)}
  </section>;
}
