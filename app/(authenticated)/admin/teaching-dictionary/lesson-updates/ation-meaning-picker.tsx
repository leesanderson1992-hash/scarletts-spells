"use client";
import { useActionState } from "react";
import { ATION_MEANING_CHOICES } from "@/lib/adle/morphology/ation-activity-presentation";
import { saveAtionMeaning } from "./ation-meaning-actions";

export function AtionMeaningPicker(props: { wordId: string; word: string; senseId: string; reviewedAt: string; meaning: string }) {
  const [result, action, pending] = useActionState<{ error?: string; message?: string; reviewedAt?: string }, FormData>(saveAtionMeaning, {});
  return <form action={action} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_auto] sm:items-end">
    <input type="hidden" name="word_id" value={props.wordId} />
    <input type="hidden" name="sense_id" value={props.senseId} />
    <input type="hidden" name="reviewed_at" value={result.reviewedAt ?? props.reviewedAt} />
    <label className="grid gap-1 text-sm">Suffix meaning for {props.word}
      <select name="suffix_meaning" defaultValue={props.meaning} disabled={pending} required className="rounded border p-2">
        <option value="">Choose a meaning</option>
        {props.meaning && !(ATION_MEANING_CHOICES as readonly string[]).includes(props.meaning) && <option value={props.meaning} disabled>Current: {props.meaning}</option>}
        {ATION_MEANING_CHOICES.map(choice => <option key={choice} value={choice}>{choice}</option>)}
      </select>
    </label>
    <button type="submit" disabled={pending} className="rounded border px-3 py-2 text-sm font-semibold disabled:opacity-50">{pending ? "Saving…" : "Save suffix meaning"}</button>
    {result.error && <p role="alert" className="text-sm text-rose-900 sm:col-span-2">{result.error}</p>}
    {result.message && <p role="status" className="text-sm sm:col-span-2">{result.message}</p>}
  </form>;
}
