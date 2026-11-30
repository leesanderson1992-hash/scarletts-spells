import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import { greekRootProgressTransitionValid, greekRootProgressValid, initialGreekRootProgress, type GreekRootProgressContext, type GreekRootProgressV1 } from "./greek-root-progress";

export interface GreekProgressSessionView {
  progress: GreekRootProgressV1;
  acknowledged: GreekRootProgressV1 | null;
  pending: number;
  error: string | null;
}
const copy = <T>(value: T): T => structuredClone(value);
/** Client-local acknowledgement coordinator, not ownership/CAS/SQL authority.
 * Failed writes stay at the head of the queue; retries retain original answers.
 * Save promises settle only on acknowledgement, retry success, or disposal. */
export function createGreekProgressSession(input: {
  context: GreekRootProgressContext;
  initialProgress?: unknown;
  pendingProgress?: readonly unknown[];
  onIntent?: (progress: GreekRootProgressV1) => void;
  /** Optional native draft compaction. The in-flight head is never replaced. */
  canReplacePending?: (previous: GreekRootProgressV1, next: GreekRootProgressV1) => boolean;
  onReplaceIntent?: (previous: GreekRootProgressV1, next: GreekRootProgressV1) => void;
  checkpoint: (progress: GreekRootProgressV1) => void | Promise<void>;
}) {
  const restored = input.initialProgress !== undefined;
  if (restored && (!greekRootProgressValid(input.initialProgress, input.context) || input.initialProgress.trial.finished)) throw new Error("greek_restore_invalid");
  let draft = restored ? copy(input.initialProgress as GreekRootProgressV1) : initialGreekRootProgress(input.context);
  let acknowledged: GreekRootProgressV1 | null = restored ? copy(draft) : null;
  const pendingRestores: GreekRootProgressV1[] = [];
  let prior = acknowledged;
  for (const value of input.pendingProgress ?? []) {
    if (!greekRootProgressValid(value, input.context) || !greekRootProgressTransitionValid(prior, value, input.context)) throw new Error("greek_pending_restore_invalid");
    pendingRestores.push(copy(value)); prior = value;
  }
  if (pendingRestores.length) draft = copy(pendingRestores.at(-1)!);
  let started = false, running = false, disposed = false, error: string | null = null;
  const listeners = new Set<() => void>();
  type Task = { intentWritten: boolean; next: GreekRootProgressV1; promise: Promise<void>; resolve: () => void; reject: (error: Error) => void };
  const tasks: Task[] = [];
  const flushWaiters: { resolve: () => void; reject: (error: Error) => void }[] = [];
  let view: GreekProgressSessionView = { progress: draft, acknowledged, pending: 0, error };
  function notify() { view = { progress: draft, acknowledged, pending: tasks.length, error }; listeners.forEach(fn => fn()); }
  function task(next: GreekRootProgressV1): Task {
    let resolve!: () => void, reject!: (error: Error) => void;
    const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
    return { intentWritten: false, next: copy(next), promise, resolve, reject };
  }
  const boot = pendingRestores.length ? pendingRestores : restored ? [] : [initialGreekRootProgress(input.context)];
  for (const value of boot) { const queued = task(value); queued.intentWritten = pendingRestores.length > 0; tasks.push(queued); void queued.promise.catch(() => undefined); }
  view = { ...view, pending: tasks.length };
  async function pump() {
    if (!started || running || disposed || error) return;
    running = true;
    while (tasks.length && !disposed && !error) {
      const head = tasks[0];
      try {
        if (!greekRootProgressTransitionValid(acknowledged, head.next, input.context)) throw new Error("greek_checkpoint_transition_invalid");
        if (!head.intentWritten) { input.onIntent?.(copy(head.next)); head.intentWritten = true; }
        await input.checkpoint(copy(head.next));
        if (disposed) break;
        acknowledged = copy(head.next); tasks.shift(); head.resolve(); notify();
      } catch {
        if (!disposed) { error = "Local checkpoint failed. Retry this save before continuing."; notify(); }
        break;
      }
    }
    running = false;
    if (!disposed && !tasks.length) flushWaiters.splice(0).forEach(w => w.resolve());
  }
  function enqueue(next: GreekRootProgressV1) {
    const tail = tasks.at(-1);
    if (tail && tasks.length > (running ? 1 : 0) && input.onReplaceIntent && input.canReplacePending?.(tail.next, next)) {
      try { input.onReplaceIntent(copy(tail.next), copy(next)); }
      catch { error = "Local pending change could not be journalled. Retry before continuing."; notify(); return Promise.reject(new Error("greek_pending_replace_failed")); }
      tail.next = copy(next); tail.intentWritten = true; draft = copy(next); notify();
      return tail.promise;
    }
    const pending = task(next); tasks.push(pending); draft = copy(next);
    if (started) { try { input.onIntent?.(copy(next)); pending.intentWritten = true; } catch { error = "Local pending change could not be journalled. Retry before continuing."; } }
    notify(); void pump(); return pending.promise;
  }
  return {
    getSnapshot: () => view,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    current: () => copy(draft),
    start() {
      if (disposed || started) return;
      started = true;
      void pump();
    },
    update(edit: (next: GreekRootProgressV1) => void): Promise<void> {
      if (disposed) return Promise.reject(new Error("greek_session_disposed"));
      const next = copy(draft);
      try { edit(next); } catch { return Promise.reject(new Error("greek_progress_edit_invalid")); }
      if (semanticJson(next) === semanticJson(draft)) return tasks.at(-1)?.promise ?? Promise.resolve();
      if (error) return Promise.reject(new Error("greek_checkpoint_retry_required"));
      if (!greekRootProgressTransitionValid(draft, next, input.context)) return Promise.reject(new Error("greek_progress_transition_invalid"));
      return enqueue(next);
    },
    flush(): Promise<void> {
      if (disposed) return Promise.reject(new Error("greek_session_disposed"));
      if (!tasks.length && !running) return Promise.resolve();
      return new Promise<void>((resolve, reject) => { flushWaiters.push({ resolve, reject }); });
    },
    retry() { if (!disposed) { error = null; notify(); void pump(); } },
    dispose() {
      if (disposed) return;
      disposed = true; const failure = new Error("greek_session_disposed");
      tasks.splice(0).forEach(t => t.reject(failure)); flushWaiters.splice(0).forEach(w => w.reject(failure)); listeners.clear();
    },
  };
}
