import type { MentExplanationRow } from "@/lib/teaching-dictionary-manager/ment-lesson-choices";
import { MENT_EXPLANATION_LIMIT } from "@/lib/teaching-dictionary-manager/ment-lesson-facts";
import { ActionSubmitButton } from "../action-submit-button";
import { saveMentLessonExplanation } from "./ment-explanation-actions";

export function MentExplanationPanel({ rows }: { rows: MentExplanationRow[] }) {
  return <section className="space-y-4 rounded-xl border p-5" aria-label="Optional -ment explanations">
    <h2 className="text-xl font-semibold">How the parts contribute to the meaning</h2>
    <p>Optional for each word. Leave blank to use the approved word parts and whole-word definition. This does not change Dictionary facts. Publish applies saved changes to new lessons.</p>
    {rows.map(row => <form key={row.id} action={saveMentLessonExplanation} className="space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">{row.word}</h3><p className="text-sm">{row.definition || "Complete the missing Dictionary meaning first."}</p>
      <input type="hidden" name="word_id" value={row.id} /><input type="hidden" name="sense_id" value={row.senseId} /><input type="hidden" name="version_id" value={row.versionId} />
      <label className="grid gap-1 text-sm">How the parts contribute to the meaning for {row.word} (optional)
        <textarea name="parts_meaning_explanation" defaultValue={row.explanation} maxLength={MENT_EXPLANATION_LIMIT} rows={3} disabled={!row.canEdit} className="rounded border p-2" />
      </label>
      {row.canEdit ? <ActionSubmitButton className="rounded border px-4 py-2 font-semibold" pendingLabel="Saving lesson explanation…">Save explanation</ActionSubmitButton> : <p className="text-sm">Complete the missing Dictionary meaning, parts and family before saving this lesson explanation.</p>}
    </form>)}
  </section>;
}
