import Link from "next/link";
import { requireAdminUser } from "@/lib/admin/access";
import { prefixWorkbookEnabled } from "@/lib/teaching-dictionary-manager/prefix-workbook";
import { PrefixPublishPanel } from "../prefix-publish-panel";

/** Recovery page intentionally does not load or compile the review queue. */
export default async function PrefixPublishingProgress({ searchParams }: {
  searchParams: Promise<{ skill?: string }>;
}) {
  await requireAdminUser();
  const { skill } = await searchParams;
  return <main className="mx-auto max-w-4xl space-y-5 p-6">
    <h1 className="text-3xl font-semibold">Saved publishing progress</h1>
    {prefixWorkbookEnabled(skill) ? <>
      <PrefixPublishPanel key={skill} skill={skill} wordIds={[]} draftIds={[]} />
      <Link className="underline" href={"/admin/teaching-dictionary/lesson-updates?skill=" + skill + "&view=preview"}>Back to word review</Link>
    </> : <Link className="underline" href="/admin/teaching-dictionary/lesson-updates">Choose a lesson in Bulk review</Link>}
  </main>;
}
