import Link from "next/link";
import type { LatinRootReviewGroup } from "@/lib/teaching-dictionary-manager/latin-root-review-groups";

export function LatinRootReviewGroups({ groups }: { groups: readonly LatinRootReviewGroup[] }) {
  return <section aria-label="Latin root word status" className="space-y-4">
    <h2 className="text-xl font-semibold">Latin root word status</h2>
    <p>{groups.reduce((sum, group) => sum + group.rows.length, 0)} words in this flow. Published words do not need to be reviewed again.</p>
    <nav aria-label="Word status groups" className="flex flex-wrap gap-x-5 gap-y-2">
      {groups.map(group => <a key={group.key} className="font-semibold underline" href={`#latin-${group.key}`}>{group.label} ({group.rows.length})</a>)}
    </nav>
    {groups.map(group => <details key={group.key} id={`latin-${group.key}`} open={group.key === "needs-attention" || group.key === "ready-to-publish"} className="border-t border-[var(--border)] pt-3">
      <summary className="cursor-pointer font-semibold">{group.label} ({group.rows.length})</summary>
      <p className="my-2 text-sm">{group.description}</p>
      {group.rows.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead><tr className="border-b"><th scope="col" className="py-2 pr-4">Word</th><th scope="col" className="py-2 pr-4">Root</th><th scope="col" className="py-2">{group.key === "needs-attention" ? "What needs fixing" : "Status"}</th></tr></thead>
        <tbody>{group.rows.map(row => <tr key={row.id} className="border-b align-top">
          <td className="py-3 pr-4"><Link prefetch={false} className="font-semibold underline" href={row.href}>{row.word}</Link></td>
          <td className="py-3 pr-4">{row.root || "Not selected"}</td>
          <td className="py-3">{row.nextSteps.length ? <ul className="list-disc space-y-1 pl-4">{row.nextSteps.map(step => <li key={step}>{step}</li>)}</ul>
            : group.key === "already-live" ? "Published in ADLE."
            : group.key === "excluded" ? "Excluded or deassigned. Leave out unless explicitly reassigned."
            : "Ready to add to the published lesson pool."}</td>
        </tr>)}</tbody>
      </table></div> : <p className="text-sm">No words in this group.</p>}
    </details>)}
  </section>;
}
