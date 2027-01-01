"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { familyRelationshipFeedback, familyRoleLabel } from "@/lib/teaching-dictionary-manager/family-relationship";
import { familyCloseoutTask } from "@/lib/teaching-dictionary-manager/family-closeout-tasks";
import { familyManagementHref, familyResolutionLinks, familyReviewWordHref, groupManagedMembers, type ManagedFamily, type ManagedFamilyDetail, type ManagedMember } from "@/lib/teaching-dictionary-manager/family-management-contract";
import { savedReviewTaskHref, savedReviewWordHref } from "@/lib/teaching-dictionary-manager/saved-review-task-links";
import type { FamilyReviewQueueRow } from "@/lib/teaching-dictionary-manager/family-review-queue";
import { CoreFamilyReview } from "./core-review";
import { removeManagedFamilyMember } from "./actions";
import { ApprovalStatus } from "../approval-status";
import { familyApprovalStatus } from "@/lib/teaching-dictionary-manager/admin-approval-status";

type Removal = { family: ManagedFamily; word: string; choices: ManagedMember[]; member: ManagedMember | null; requestId: string };
const wordHref = (member: ManagedMember) => savedReviewWordHref(member.link.canonical_word_id, member.link.sense_id, false);

export function FamilyManagementList({ families, members, initialFamily, initialDetail, queueRows = {}, reviewControls = false, comparison = false }: {
  families: ManagedFamily[]; members: Record<string, ManagedMember[]>; initialFamily?: string; initialDetail?: ManagedFamilyDetail; queueRows?: Record<string,FamilyReviewQueueRow>; reviewControls?: boolean; comparison?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(initialFamily ?? "");
  const [details, setDetails] = useState<Record<string, ManagedFamilyDetail>>(() => initialDetail ? { [initialDetail.family.family_key]: initialDetail } : {});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [reviewFocus,setReviewFocus]=useState({key:"",sequence:0});
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();

  const load = useCallback(async (key: string) => {
    setLoading(previous => ({ ...previous, [key]: true }));
    setErrors(previous => ({ ...previous, [key]: "" }));
    try {
      const response = await fetch(`/api/admin/teaching-dictionary/families/detail?family=${encodeURIComponent(key)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("The family details could not load. Retry.");
      const detail = await response.json() as ManagedFamilyDetail;
      setDetails(previous => ({ ...previous, [key]: detail }));
    } catch {
      setErrors(previous => ({ ...previous, [key]: "The family details could not load. Retry." }));
    } finally { setLoading(previous => ({ ...previous, [key]: false })); }
  }, []);

  function toggle(family: ManagedFamily) {
    const next = open === family.family_key ? "" : family.family_key;
    setOpen(next);
    if (next && !details[next] && !loading[next]) void load(next);
  }

  function confirmRemoval() {
    if (!removal?.member) return;
    const selected = removal;
    const selectedMember = removal.member;
    start(async () => {
      try {
        const result = await removeManagedFamilyMember({ wordId: selectedMember.link.canonical_word_id,
          membershipId: selectedMember.link.id, requestId: selected.requestId });
        if (!result.ok) { setErrors(previous => ({ ...previous, [selected.family.family_key]: result.error ?? "The link could not be removed." })); return; }
        setRemoved(previous => new Set([...previous, selectedMember.link.id]));
        setNotice(`${selectedMember.word}: the selected meaning/component membership was removed. Original records and other links are kept.`);
        setRemoval(null);
        await load(selected.family.family_key);
        router.refresh();
      } catch {
        setErrors(previous => ({ ...previous, [selected.family.family_key]: "The result could not be confirmed. Retry this same decision or reload to check it." }));
      }
    });
  }

  return <div className="family-management-list">
    <div className="family-list-columns" aria-hidden="true"><span>Family and meaning</span><span>Current reviewed members</span><span>Lesson tasks</span></div>
    {!families.length && <p className="p-4 text-sm">No families match this search and filter.</p>}
    {families.map(family => {
      const key = family.family_key;
      const closeoutTask = family.is_current_family && family.reviewReasons.length ? familyCloseoutTask(key) : null;
      const detail = details[key];
      const expanded = open === key;
      const currentMembers = (detail?.members ?? members[key] ?? []).filter(member => !removed.has(member.link.id));
      const outstanding = detail?.tasks.filter(task => task.status !== "ready");
      const lessonGroups = new Map<string, NonNullable<typeof outstanding>>();
      for (const task of outstanding ?? []) lessonGroups.set(task.lesson, [...(lessonGroups.get(task.lesson) ?? []), task]);
      return <article key={key} className={`family-list-entry ${expanded ? "family-list-open" : ""}`} data-family-key={key}>
        <div className="family-list-row">
          <div className="family-list-name">
            <button className="text-left font-semibold" type="button" aria-expanded={expanded} aria-controls={`family-detail-${key}`}
              onClick={() => toggle(family)}><span aria-hidden="true">{expanded ? "▾" : "▸"} </span>{family.base_lemma}</button>
            <p className="text-xs text-[color:var(--mid)]" data-family-role>{familyRoleLabel(family.base_kind)} · {family.base_part_of_speech}{!family.is_current_family ? " · History" : ""}</p>
            <ApprovalStatus scope="Family" status={familyApprovalStatus(family.review_status, family.is_current_family)} />
            <p className="mt-1 text-xs">{family.core_meaning ?? family.base_meaning}</p>
            {closeoutTask ? <div className="mt-1 text-xs" data-family-closeout-task><p>{closeoutTask.detail}</p><a className="font-semibold underline" href={closeoutTask.href ?? familyReviewWordHref(family, closeoutTask.view)}>{closeoutTask.label} →</a></div> : queueRows[key] && <p className="mt-1 text-xs text-amber-900">{queueRows[key].reason}</p>}
            {reviewControls && family.is_current_family && !closeoutTask && <button type="button" className="mt-1 text-xs font-semibold underline" onClick={()=>{setOpen(key);setReviewFocus(previous=>({key,sequence:previous.sequence+1}));if(!detail)void load(key);}}>Review this core →</button>}
            {family.is_current_family && family.reviewReasons.length > 0 && !queueRows[key] && !closeoutTask && <p className="mt-1 text-xs text-amber-900">{family.reviewReasons.join(" · ")}</p>}
            {family.is_current_family && family.reviewReasons.length > 0 && (!closeoutTask || comparison || family.reviewReasons.includes("Compare records sharing this meaning")) && <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs" data-family-resolution-links>
              {(comparison ? [{ label: "Review this family", href: familyReviewWordHref(family) }] : familyResolutionLinks(family)).map(link => <a key={link.href} className="font-semibold underline" href={link.href}>{link.label} →</a>)}
            </div>}
            {comparison && <details className="mt-1 text-xs"><summary className="cursor-pointer">Record · revision {family.revision}</summary><code className="break-all">{family.family_key}</code></details>}
          </div>
          <div className="family-list-members">
            {family.is_current_family ? groupManagedMembers(currentMembers).map(group => {
              const member = group.members[0];
              const choices = group.members.filter(candidate => candidate.removable);
              return <span className="family-list-member" key={group.wordId} data-member-word={group.word} data-membership-id={member.link.id}>
                <a href={wordHref(member)} title={group.members.map(candidate => `${candidate.meaning} · ${String(candidate.link.component?.sourceText ?? "reviewed")} component`).join("; ")}>{group.word}{group.members.length > 1 && <span className="text-[color:var(--mid)]"> · {group.members.length} links</span>}</a>
                {choices.length > 0 && <button type="button" disabled={pending} className="family-list-remove"
                  aria-label={`Review removal of ${group.word} from ${family.base_lemma}`}
                  onClick={() => { setNotice(""); setRemoval({ family, word: group.word, choices, member: choices.length === 1 ? choices[0] : null, requestId: crypto.randomUUID() }); setOpen(key); if (!detail) void load(key); }}>×</button>}
              </span>;
            }) : <span className="text-xs text-[color:var(--mid)]">Older record retained</span>}
            {family.is_current_family && !currentMembers.length && <span className="text-xs text-[color:var(--mid)]">No current exact-meaning members. Older references are in details.</span>}
          </div>
          <div className="text-xs">
            {detail && <p>{outstanding?.length ?? 0} outstanding lesson {outstanding?.length === 1 ? "task" : "tasks"}</p>}
            <button type="button" className="mt-1 underline" onClick={() => toggle(family)}>{expanded ? "Hide details" : "View tasks"} →</button>
          </div>
        </div>
        {removal?.family.family_key === key && <div className="family-list-confirm" role="region" aria-label="Review membership removal">
          <strong>Remove a {removal.word} membership from this family?</strong>
          {removal.choices.length > 1 && <label className="my-2 grid gap-1 text-xs">Choose the exact meaning and component
            <select className="min-w-0 rounded border bg-[var(--white)] px-2 py-2 text-sm" value={removal.member?.link.id ?? ""} disabled={pending}
              onChange={event => setRemoval({ ...removal, member: removal.choices.find(candidate => candidate.link.id === event.target.value) ?? null, requestId: crypto.randomUUID() })}>
              <option value="">Choose a reviewed link</option>{removal.choices.map(candidate => <option key={candidate.link.id} value={candidate.link.id}>{candidate.meaning} · {String(candidate.link.component?.sourceText ?? "reviewed")} ({candidate.link.component_part_id})</option>)}
            </select></label>}
          {removal.member && <p>{removal.member.meaning}</p>}
          <p className="text-xs">Only the selected meaning/component is removed. Other meanings/components, workbook keys and saved lessons stay intact. Future lesson readiness may need review.</p>
          <div className="mt-2 flex flex-wrap gap-3"><button type="button" disabled={pending || !removal.member} className="rounded border px-3 py-1 font-semibold disabled:opacity-50" onClick={confirmRemoval}>{pending ? "Removing…" : "Remove membership"}</button>
            <button type="button" disabled={pending} className="underline" onClick={() => setRemoval(null)}>Cancel</button></div>
        </div>}
        {errors[key] && <p className="px-4 pb-3 text-sm text-rose-900" role="alert">{errors[key]} <button type="button" className="underline" onClick={() => void load(key)}>Reload details</button></p>}
        <div id={`family-detail-${key}`} className="family-list-details" hidden={!expanded}>
          {loading[key] && <p role="status" className="text-sm">Loading saved family details…</p>}
          {detail && <>
            {!family.is_current_family && <p className="mb-3 text-sm">This record is kept under History. {detail.retainedFamilyKey || family.canonical_family_key !== family.family_key
              ? <a className="underline" href={familyManagementHref({ family: detail.retainedFamilyKey ?? family.canonical_family_key })}>Open the retained family</a>
              : <a className="underline" href={family.canonical_base_word_id ? `/admin/teaching-dictionary/${family.canonical_base_word_id}#td-family-review` : `/admin/teaching-dictionary?q=${encodeURIComponent(family.base_lemma)}`}>Review current word relationships</a>}.</p>}
            {!family.is_current_family && (detail.retainedFamilies?.length??0)>1 && <p className="mb-3 text-xs">Reviewed destinations: {detail.retainedFamilies!.map((target,i)=><span key={target.key}>{i>0?' · ':''}<a className="underline" href={familyManagementHref({family:target.key})}>{target.base}: {target.meaning}</a></span>)}</p>}
            {!family.is_current_family && <a className="mb-3 inline-block text-xs font-semibold underline" href={`/admin/teaching-dictionary/families/history-review?family=${key}`}>Review older workbook links →</a>}
            {!!detail.nativeForms?.length&&<div className="mb-3 text-xs"><strong>Grammatical forms</strong>{detail.nativeForms.map(link=><p key={`${link.familyKey}:${link.wordId}:${link.senseId}`} className="mt-1"><a className="underline" href={`/admin/teaching-dictionary/${link.wordId}?sense=${encodeURIComponent(link.senseId)}#td-family-review`}>{link.base} → {link.word}</a> · {link.current?link.grammaticalForm.startsWith('present_')?'Reviewed present form; learn the changed spelling':'Reviewed irregular past; learn the changed spelling':'Earlier decision needs re-review'} · <a className="underline" href={link.historyAvailable?`/admin/teaching-dictionary/families/history-review?family=${link.familyKey}`:`/admin/teaching-dictionary/${link.wordId}?sense=${encodeURIComponent(link.senseId)}#td-family-review`}>{link.historyAvailable?"Review older workbook links":"Review grammatical relationship"} →</a></p>)}</div>}
            {expanded && reviewControls && family.is_current_family && <CoreFamilyReview key={`${key}:${reviewFocus.key===key?reviewFocus.sequence:0}`} autoOpen={reviewFocus.key===key} familyKey={key} onSaved={() => load(key)} />}
            <h2 className="mt-3 text-sm font-semibold">Outstanding lesson tasks</h2>
            {!outstanding?.length && <p className="py-2 text-xs">No outstanding saved review tasks for these memberships. Lesson approval and publication remain separate.</p>}
            {[...lessonGroups].map(([lesson, tasks]) => <section key={lesson} className="border-b border-[var(--border)] py-2">
              <h3 className="text-sm font-medium">{lesson}</h3>
              {tasks.map(task => <div key={task.id} className="mt-1 flex flex-wrap items-start justify-between gap-2 text-xs" data-family-task={task.id}>
                <div className="min-w-0 flex-1"><a className="underline" href={savedReviewWordHref(task.wordId, task.senseId, task.familyResolved)}>{task.word}</a> · {task.detail}</div>
                <a className="underline" href={savedReviewTaskHref(task)}>Open lesson task →</a>
              </div>)}
            </section>)}
            <details className="mt-3 text-xs"><summary className="cursor-pointer font-medium">Meaning, members and spelling explanations</summary>
              <ul className="divide-y divide-[var(--border)]">{currentMembers.map(member => <li key={member.link.id} className="py-2">
                <a className="underline" href={wordHref(member)}>{member.word}</a> · {member.meaning}
                <p>{familyRelationshipFeedback(member.link, member.word)}</p>
                {member.removalReason && <p className="text-[color:var(--mid)]">{member.removalReason}</p>}
              </li>)}</ul>
              {family.canonical_base_word_id && <a className="inline-block py-2 underline" href={familyReviewWordHref(family)}>Manage the family meaning in Dictionary →</a>}
            </details>
            <details className="mt-3 text-xs"><summary className="cursor-pointer font-medium">History and older references</summary>
              {detail.reviews?.map(review => <p className="mt-2" key={review.requestId}><strong>{({ keep: "Shared core confirmed", merge: "Duplicate merged", retire: "Unused family retired", member: "Member added" } as Record<string,string>)[review.action] ?? "Family reviewed"}</strong> · {new Date(review.at).toLocaleDateString("en-GB",{timeZone:"UTC"})}<br />{review.reason}</p>)}
              {detail.history.map(row => <p className="mt-2" key={`${row.familyKey}:${row.revision}`}><a className="underline" href={familyManagementHref({ filter: "history", family: row.familyKey })}>{row.label ?? `Earlier ${family.base_lemma} family`}</a> · revision {row.revision} · {row.status}<br />{row.meaning}<br /><code className="break-all">{row.familyKey}</code><br /><a className="underline" href={`/admin/teaching-dictionary/families/history-review?family=${row.familyKey}`}>Review older workbook links →</a></p>)}
              {!detail.history.length && <p className="mt-2">No earlier family revisions in this source.</p>}
              {detail.legacyMembers.length > 0 && <div className="mt-2"><p>Older member references need exact-meaning review; they are not new approvals:</p>
                <div className="mt-1 flex flex-wrap gap-3">{detail.legacyMembers.map(word => <a key={word.wordId} className="underline" href={`/admin/teaching-dictionary/${word.wordId}#td-base-family`}>{word.word}</a>)}</div></div>}
              <p className="mt-2">Older workbook keys and original records are retained. Levelling groups are unchanged by this list.</p>
            </details>
            <button className="mt-3 text-xs underline" type="button" disabled={loading[key]} onClick={() => void load(key)}>Refresh saved tasks</button>
          </>}
        </div>
      </article>;
    })}
    {notice && <p className="border-t p-3 text-sm" role="status">{notice}</p>}
  </div>;
}
