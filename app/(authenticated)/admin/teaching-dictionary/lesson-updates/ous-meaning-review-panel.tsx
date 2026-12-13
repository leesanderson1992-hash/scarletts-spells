import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadLessonReviewRequests } from "@/lib/teaching-dictionary-manager/lesson-review-requests";
import { loadOusMeaningActivityRows } from "@/lib/teaching-dictionary-manager/ous-meaning-choices";
import { OUS_SKILL } from "@/lib/teaching-dictionary-manager/ous-meaning-activity";
import { OusMeaningActivityPanel } from "./ous-meaning-panel";

/** Failure of this optional control must not prevent other reviews from loading. */
export async function OusMeaningReviewPanel({ words }: { words?: readonly { id: string; word: string }[] }) {
  const db = createServiceRoleClient({ retryDictionaryEditorReads: true });
  const result = await (async () => {
    let selected = words;
    if (!selected) {
      const requests = await loadLessonReviewRequests(db, OUS_SKILL);
      const ids = [...requests.keys()];
      selected = [];
      for (let offset = 0; offset < ids.length; offset += 100) {
        const page = await db.from("canonical_teaching_dictionary_words").select("id,display_word").in("id", ids.slice(offset, offset + 100));
        if (page.error) throw new Error("Could not load words needing a meaning activity.");
        selected = [...selected, ...(page.data ?? []).map(row => ({ id: row.id, word: row.display_word }))];
      }
    }
    return loadOusMeaningActivityRows(db, selected);
  })().then(rows => ({ rows, unavailable: false }), () => ({ rows: [], unavailable: true }));
  if (result.unavailable) return <p role="alert" className="rounded border p-4">Meaning activity choices could not load. Your Dictionary facts and approvals are retained. Reload this page to retry; the other review controls remain available.</p>;
  return <OusMeaningActivityPanel rows={result.rows} />;
}
