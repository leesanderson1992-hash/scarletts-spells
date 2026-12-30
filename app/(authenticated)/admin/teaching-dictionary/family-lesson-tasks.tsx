"use client";
import { useState } from "react";
import Link from "next/link";
import { savedReviewTaskHref, type SavedReviewTaskLink } from "@/lib/teaching-dictionary-manager/saved-review-task-links";

export function FamilyLessonTasks({ wordId, senseId, name }: {
  wordId: string; senseId: string; name: (key: string) => string;
}) {
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [tasks, setTasks] = useState<SavedReviewTaskLink[]>([]);
  const [limited, setLimited] = useState(false);
  async function load() {
    setState("loading");
    try {
      const response = await fetch(`/api/admin/teaching-dictionary/${wordId}/family-tasks?sense=${encodeURIComponent(senseId)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("TASK_READ_FAILED");
      const data = await response.json() as { tasks: SavedReviewTaskLink[]; latestHundred: boolean };
      setTasks(data.tasks); setLimited(data.latestHundred); setState("ready");
    } catch { setState("error"); }
  }
  return <details className="mt-3 text-sm" onToggle={event => {
    if (event.currentTarget.open && state === "idle") void load();
  }}>
    <summary className="w-fit cursor-pointer font-medium">Lesson tasks for this meaning{state === "ready" ? ` (${tasks.length})` : ""}</summary>
    <div className="mt-2 space-y-2">
      {state === "loading" && <p role="status">Loading saved tasks…</p>}
      {state === "error" && <p role="alert">Saved tasks could not load.</p>}
      {state === "ready" && !tasks.length && <p>No outstanding saved review tasks for this meaning. Lesson approval and publication remain separate.</p>}
      <ul className="divide-y divide-[var(--border)]">{tasks.map(task => <li key={task.id} className="py-2">
        <strong>{name(task.skillKey)}</strong>
        <p>{task.detail}</p>
        <Link prefetch={false} className="underline" href={savedReviewTaskHref(task)}>Open lesson task</Link>
      </li>)}</ul>
      {limited && <p>Showing tasks from the latest 100 saved reviews for this meaning.</p>}
      <button type="button" className="underline" disabled={state === "loading"} onClick={() => void load()}>Refresh tasks</button>
    </div>
  </details>;
}
