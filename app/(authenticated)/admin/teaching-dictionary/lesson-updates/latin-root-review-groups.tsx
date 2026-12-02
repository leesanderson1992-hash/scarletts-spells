import {rootWorkflow,isRootReviewSkill,DEFAULT_ROOT_SKILL} from "@/lib/teaching-dictionary-manager/root-workflow";
import Link from "next/link";
import type { LatinRootReviewGroup } from "@/lib/teaching-dictionary-manager/latin-root-review-groups";
import { LATIN_ROOT_REVIEW_BATCH_SIZE } from "@/lib/teaching-dictionary-manager/latin-root-review-groups";
import { LATIN_ROOT_REVIEW_SKILL } from "@/lib/teaching-dictionary-manager/latin-root-review";

function ExportLinks({ group,skill }: { group: LatinRootReviewGroup;skill:string }) {
  const batches = Math.ceil(group.rows.length / LATIN_ROOT_REVIEW_BATCH_SIZE);
  return batches ? <div className="flex flex-wrap gap-3">{Array.from({ length: batches }, (_, index) =>
    <a key={index} download className="font-semibold underline"
      href={`/admin/teaching-dictionary/export/review-workbook?skill=${skill}&status=${group.key}&batch=${index + 1}`}>
      Download {group.label}{batches > 1 ? ` · batch ${index + 1} of ${batches}` : ` (${group.rows.length} words)`}
    </a>)}</div> : <p className="text-sm">No {group.label.toLowerCase()} words to export.</p>;
}

export function LatinRootReviewExports({ groups,skill=DEFAULT_ROOT_SKILL }: { groups: readonly LatinRootReviewGroup[];skill?:string }) {
  const attention = groups.find(group => group.key === "needs-attention")!;
  return <div className="space-y-3">
    <p>Needs attention is the default export. Each word has separate columns for spreadsheet fixes, lesson development and other publishing requirements. Existing meanings and dropdowns are retained.</p>
    <ExportLinks group={attention} skill={skill} />
    <details className="border-t border-[var(--border)] pt-3">
      <summary className="cursor-pointer font-semibold">Optional exports</summary>
      <div className="space-y-3 pt-3">{groups.filter(group => group.key !== "needs-attention").map(group =>
        <div key={group.key}><ExportLinks group={group} skill={skill} /></div>)}</div>
      <p className="mt-3 text-sm">Already live words need no new review. Excluded words start with No under Use in lesson. Exporting does not change their assignment.</p>
    </details>
  </div>;
}

function Steps({ steps }: { steps: readonly string[] }) {
  return steps.length ? <ul className="list-disc space-y-1 pl-4">{steps.map(step => <li key={step}>{step}</li>)}</ul> : <span className="text-slate-500">None</span>;
}

export function LatinRootReviewGroups({ groups,skill=DEFAULT_ROOT_SKILL }: { groups: readonly LatinRootReviewGroup[];skill?:string }) {
  return <section aria-label="Root word status" className="space-y-4">
    <h2 className="text-xl font-semibold">{isRootReviewSkill(skill)?rootWorkflow(skill).language:""} root word status</h2>
    <p>{groups.reduce((sum, group) => sum + group.rows.length, 0)} words in this flow. Published words do not need to be reviewed again.</p>
    <nav aria-label="Word status groups" className="flex flex-wrap gap-x-5 gap-y-2">
      {groups.map(group => <a key={group.key} className="font-semibold underline" href={`#latin-${group.key}`}>{group.label} ({group.rows.length})</a>)}
    </nav>
    {groups.map(group => <details key={group.key} id={`latin-${group.key}`} open={group.key === "needs-attention" || group.key === "ready-to-publish"} className="border-t border-[var(--border)] pt-3">
      <summary className="cursor-pointer font-semibold">{group.label} ({group.rows.length})</summary>
      <p className="my-2 text-sm">{group.description}</p>
      {group.rows.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead><tr className="border-b"><th scope="col" className="py-2 pr-4">Word</th><th scope="col" className="py-2 pr-4">Root</th>{group.key === "needs-attention" ? <>
          <th scope="col" className="py-2 pr-4">Fix in spreadsheet</th><th scope="col" className="py-2 pr-4">Needs lesson development</th><th scope="col" className="py-2">Other publishing requirements</th>
        </> : <th scope="col" className="py-2">Status</th>}</tr></thead>
        <tbody>{group.rows.map(row => <tr key={row.id} className="border-b align-top">
          <td className="py-3 pr-4"><Link prefetch={false} className="font-semibold underline" href={row.href}>{row.word}</Link></td>
          <td className="py-3 pr-4">{row.root || "Not selected"}</td>
          {group.key === "needs-attention" ? <>
            <td className="py-3 pr-4"><Steps steps={row.spreadsheetFixes} /></td>
            <td className="py-3 pr-4"><Steps steps={row.lessonDevelopment} /></td>
            <td className="py-3"><Steps steps={row.publicationRequirements} /></td>
          </> : <td className="py-3">{row.nextSteps.length ? <Steps steps={row.nextSteps} />
            : group.key === "already-live" ? "Published in ADLE."
            : group.key === "excluded" ? "Excluded or deassigned. Leave out unless explicitly reassigned."
            : "Ready to add to the published lesson pool."}</td>}
        </tr>)}</tbody>
      </table></div> : <p className="text-sm">No words in this group.</p>}
    </details>)}
  </section>;
}
