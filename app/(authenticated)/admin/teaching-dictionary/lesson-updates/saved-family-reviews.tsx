import {isEdSoundSkill,ED_SOUND_SKILLS} from '@/lib/adle/ed-sounds/contracts';
import Link from "next/link";
import { savedReviewWordHref } from "@/lib/teaching-dictionary-manager/saved-review-task-links";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadSavedFamilyReviews } from "@/lib/teaching-dictionary-manager/family-dependencies";
import { loadReviewedMeaningBundles } from "@/lib/teaching-dictionary-manager/multi-sense-export";
import { SavedFamilyReviewRefresh } from "./saved-family-review-refresh";
import { SavedFamilyAssignments, type SavedFamilyTask } from "./saved-family-assignments";
import { isSchwaWorkbookSkill, SCHWA_WORKBOOK_FIELDS } from "@/lib/teaching-dictionary-manager/weak-vowel-workbook";
import { loadSchwaWorkbookQueue } from "@/lib/teaching-dictionary-manager/schwa-bulk-review";
import { saveSchwaWorkbookDetails } from "./schwa-actions";
import { ActionSubmitButton } from "../action-submit-button";
import { familyDisplayName, lexicalFamilyDisplayName } from "@/lib/teaching-dictionary-manager/family-display-name";

export async function SavedFamilyReviews({ db, environment, skill, focusedTask }: {
  db: ReturnType<typeof createServiceRoleClient>; environment: string; skill: string; focusedTask?: string;
}) {
  const rows = isEdSoundSkill(skill)?(await Promise.all(ED_SOUND_SKILLS.map(key=>loadSavedFamilyReviews(db,environment,key,undefined,focusedTask)))).flat():await loadSavedFamilyReviews(db, environment, skill, undefined, focusedTask);
  if (!rows.length) return <p>No saved family assignments for this lesson. Upload a reviewed workbook to add words.</p>;
  const bundles = await loadReviewedMeaningBundles(db, [...new Set(rows.map(row => row.canonical_word_id))]);
  const multiple = bundles.filter(bundle => bundle.analyses.some(analysis => (analysis.familyLinks?.length ?? 0) > 1));
  const lessons = isSchwaWorkbookSkill(skill) && multiple.length
    ? await loadSchwaWorkbookQueue(db, skill, multiple.map(bundle => bundle.wordId), false) : [];
  const pending = rows.filter(row => !row.family_resolved);
  const lessonNeeded = rows.filter(row => row.family_resolved && row.status !== "ready");
  const ready = rows.filter(row => row.family_resolved && row.status === "ready");
  const familyKeys = [...new Set(rows.flatMap(row => row.confirmed_family_key ? [row.confirmed_family_key] : []))];
  const familyNames = new Map<string, string>();
  if (familyKeys.length) {
    const families = await db.from("teaching_dictionary_families_with_current_meaning")
      .select("family_key,revision,base_lemma,base_meaning,base_part_of_speech,base_kind")
      .in("family_key", familyKeys).order("revision", { ascending: false });
    if (families.error) throw new Error("Could not load reviewed family names.");
    for (const family of families.data) if (!familyNames.has(family.family_key)) familyNames.set(family.family_key, lexicalFamilyDisplayName(family));
  }
  const tasks: SavedFamilyTask[] = pending.map((row, index) => {
    const bundle = bundles.find(bundle => bundle.wordId === row.canonical_word_id);
    const sense = bundle?.senseSet.senses.find(sense => sense.id === row.sense_id);
    return { row: index + 1, dependencyId: row.id, wordId: row.canonical_word_id, updatedAt: row.updated_at,
      word: bundle?.displayWord ?? row.base_form, meaning: sense?.definition ?? row.expected_meaning,
      sentence: sense?.dictationSentence ?? "", base: row.base_form, baseKind: row.base_kind as "free_base" | "bound_root",
      baseMeaning: row.expected_meaning, senseId: row.sense_id, componentPartId: row.component_part_id, detail: row.detail };
  });
  return <div className="space-y-4">
    <p>Saved tasks for this lesson. Resolve the relationship first, then complete any lesson information. Publishing remains your decision.</p>
    <SavedFamilyReviewRefresh skill={skill} pending={pending.length > 0}
      signature={JSON.stringify(rows.map(({ id, status, detail, updated_at }) => ({ id, status, detail, updated_at })))} />
    <details open={pending.some(row => row.id === focusedTask) || (!lessonNeeded.length && pending.length > 0)} className="border-b pb-3">
      <summary className="cursor-pointer font-semibold">Relationships to resolve ({pending.length})</summary>
      <div className="mt-3"><SavedFamilyAssignments tasks={tasks} skill={skill} focusedTask={focusedTask} /></div>
    </details>
    <section aria-label="Lesson information needed">
      <h3 className="font-semibold">Lesson information needed ({lessonNeeded.length})</h3>
      {!lessonNeeded.length && <p className="text-sm">No outstanding lesson information in these saved reviews.</p>}
      <ul className="divide-y">{lessonNeeded.map(row => {
        const bundle = bundles.find(bundle => bundle.wordId === row.canonical_word_id);
        const sense = bundle?.senseSet.senses.find(sense => sense.id === row.sense_id);
        return <li key={row.id} id={`saved-review-task-${row.id}`} className="scroll-mt-6 py-2">
          <strong>{bundle?.displayWord ?? row.base_form}</strong> · {sense?.definition ?? row.expected_meaning}
          <p className="text-sm">{row.detail}</p>
          <Link prefetch={false} className="text-sm underline" href={savedReviewWordHref(row.canonical_word_id, row.sense_id, true)}>Open lesson information</Link>
        </li>;
      })}</ul>
    </section>
    {lessons.map(lesson => {
      const bundle = multiple.find(bundle => bundle.wordId === lesson.wordId)!;
      const analysis = bundle.analyses.find(analysis => analysis.senseId === lesson.payload.skillSenseIds?.[skill]);
      return <form key={lesson.id} action={saveSchwaWorkbookDetails} className="space-y-2 rounded-xl border p-4">
        <h3 className="font-semibold">{bundle.displayWord} · Family exploration</h3>
        <p className="text-sm">All component families remain linked. Choose the family this lesson explores.</p>
        <input type="hidden" name="skill" value={skill} /><input type="hidden" name="word_id" value={lesson.wordId} /><input type="hidden" name="draft_id" value={lesson.id} />
        {SCHWA_WORKBOOK_FIELDS.map(key => <input key={key} type="hidden" name={key} value={key === "family_exploration" ? "Use approved family" : lesson.fields[key]} />)}
        <label className="grid gap-1">Lesson family<select className="rounded border p-2" name="lesson_family_key" required defaultValue={lesson.fields.lesson_family_key ?? ""}>
          <option value="">Choose a linked family</option>
          {analysis?.familyLinks?.map(link => { const part = analysis.parts.find(part => part.id === link.componentPartId); return <option key={`${link.familyKey}:${link.componentPartId}`} value={link.familyKey}>{familyNames.get(link.familyKey) ?? familyDisplayName({ base: part?.sourceText ?? "Family", meaning: part?.gloss, kind: part?.kind === "root" ? "bound_root" : "free_base" })}</option>; })}
        </select></label>
        <ActionSubmitButton pendingLabel="Saving lesson family…" className="rounded border px-3 py-2">Save lesson family and recheck</ActionSubmitButton>
      </form>;
    })}
    <details open={ready.some(row => row.id === focusedTask)} className="border-t pt-3">
      <summary className="cursor-pointer font-semibold">Ready for lesson review ({ready.length})</summary>
      <ul className="mt-3 divide-y">{ready.map(row => <li key={row.id} id={`saved-review-task-${row.id}`} className="scroll-mt-6 py-2">
        <Link prefetch={false} className="font-semibold underline" href={savedReviewWordHref(row.canonical_word_id, row.sense_id, true)}>
          {bundles.find(bundle => bundle.wordId === row.canonical_word_id)?.displayWord ?? row.base_form} · {familyNames.get(row.confirmed_family_key ?? "") ?? familyDisplayName({ base: row.base_form, meaning: row.expected_meaning, kind: row.base_kind })}</Link>
        <p className="text-sm">{row.detail}</p>
      </li>)}</ul>
    </details>
    <Link prefetch={false} className="font-semibold underline" href={`?skill=${encodeURIComponent(skill)}&view=preview`}>Open current lesson checks and publish preview</Link>
    {rows.length >= 100 && <p className="text-sm">Showing the latest 100 saved reviews per lesson, plus the linked task when older.</p>}
  </div>;
}
