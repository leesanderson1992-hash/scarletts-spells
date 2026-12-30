"use client";
import { useState, useTransition } from "react";
import { ResolveWorkbookFamilies } from "./resolve-workbook-families";
import { assignSavedReviewFamily } from "./family-dependency-actions";
import type { WorkbookFamilyTask } from "@/lib/teaching-dictionary-manager/review-workbook";

export type SavedFamilyTask = WorkbookFamilyTask & { dependencyId: string; wordId: string; updatedAt: string; detail: string };
export function SavedFamilyAssignments({ tasks, skill, focusedTask }: { tasks: SavedFamilyTask[]; skill: string; focusedTask?: string }) {
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const visibleTasks = tasks.filter(task => !saved.has(`${task.dependencyId}:${task.updatedAt}`));
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return <div className="space-y-3">
    {visibleTasks.length < tasks.length && <p role="status">Family choice saved. Checking the lesson facts; you can leave and return while this finishes.</p>}
    {error && <p role="alert" className="text-rose-900">{error}</p>}
    <ResolveWorkbookFamilies tasks={focusedTask ? [...visibleTasks].sort((a, b) => Number(b.dependencyId === focusedTask) - Number(a.dependencyId === focusedTask)) : visibleTasks} skill={skill} saving={pending}
      savedWordIds={Object.fromEntries(tasks.map(task => [task.row, task.wordId]))}
      onResolve={decision => {
        const task = tasks.find(task => task.row === decision.row);
        if (!task) return;
        setError("");
        start(async () => {
          try {
            const result = await assignSavedReviewFamily({ id: task.dependencyId, expectedUpdatedAt: task.updatedAt,
              familyKey: decision.familyKey, createSenseId: decision.createSenseId });
            if (!result.ok) setError(result.error ?? "Could not save the family. Try again.");
            else setSaved(previous => new Set(previous).add(`${task.dependencyId}:${task.updatedAt}`));
          } catch { setError("Could not save the family. Your review is retained; retry."); }
        });
      }} />
    {tasks.length > 0 && <ul className="space-y-1 text-sm">{tasks.map(task => <li key={task.dependencyId} id={`saved-review-task-${task.dependencyId}`} className="scroll-mt-6"><strong>{task.word}</strong> · {task.detail}</li>)}</ul>}
  </div>;
}
