import { notFound } from "next/navigation";
import { ReviewGuidedSections } from "@/app/courses/review/review-guided-sections";

export default async function ReviewNavigationFixture({ searchParams }: {
  searchParams: Promise<{ section?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  return <main className="mx-auto max-w-3xl p-6">
    <h1>Deferred review panel verification</h1>
    <ReviewGuidedSections storageKey="deferred-review-proof" initialSection="writing" sections={[
      { id: "writing", title: "Original writing", summary: "Ready", keepMounted: true,
        content: <label>Feedback retained<input aria-label="Feedback retained" defaultValue="Keep this note" /></label> },
      { id: "words", title: "Added misspellings", summary: "Load on opening", loaded: params.section === "words",
        content: params.section === "words" ? <p>Spelling decisions loaded from server</p> : null },
      { id: "context", title: "Context analysis", summary: "Load on opening", loaded: params.section === "context",
        content: params.section === "context" ? <p>Context controls loaded from server</p> : null },
    ]} />
  </main>;
}
