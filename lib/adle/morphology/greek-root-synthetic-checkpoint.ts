import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import { greekRootProgressTransitionValid, greekRootProgressValid, greekRootReadyToFinish, type GreekRootProgressContext, type GreekRootProgressV1 } from "./greek-root-progress";

export interface SyntheticCheckpointStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
/** Local synthetic checkpoint + pending journal. Not authentication, ownership,
 * server durability, concurrency/CAS, SQL, evidence or reward authority. */
export function createSyntheticGreekCheckpoint(input: { storage: SyntheticCheckpointStorage; key: string; contentSignature: string; context: GreekRootProgressContext }) {
  let generation = 0, failNext = false, acknowledged: GreekRootProgressV1 | null = null;
  let pending: GreekRootProgressV1[] = [];
  const journalKey = `${input.key}:pending`;
  const encode = (progress: GreekRootProgressV1, localPreviewComplete: boolean) => JSON.stringify({ schemaVersion: 1, contentSignature: input.contentSignature, localPreviewComplete, progress });
  function check(value: unknown): asserts value is GreekRootProgressV1 { if (!greekRootProgressValid(value, input.context) || value.trial.finished) throw new Error("synthetic_checkpoint_progress_invalid"); }
  function writePending(values: GreekRootProgressV1[]) { if (values.length) input.storage.setItem(journalKey, JSON.stringify({ schemaVersion: 1, contentSignature: input.contentSignature, pending: values })); else input.storage.removeItem(journalKey); }
  return {
    load(): { initialProgress?: GreekRootProgressV1; pendingProgress: GreekRootProgressV1[]; localPreviewComplete: boolean } {
      const raw = input.storage.getItem(input.key); let localPreviewComplete = false;
      if (raw !== null) {
        const value = JSON.parse(raw);
        if (!value || value.schemaVersion !== 1 || value.contentSignature !== input.contentSignature || typeof value.localPreviewComplete !== "boolean" || Object.keys(value).some(k => !["schemaVersion", "contentSignature", "localPreviewComplete", "progress"].includes(k))) throw new Error("synthetic_checkpoint_envelope_invalid");
        check(value.progress); if (value.localPreviewComplete && !greekRootReadyToFinish(value.progress, input.context)) throw new Error("synthetic_checkpoint_finish_invalid");
        acknowledged = structuredClone(value.progress); localPreviewComplete = value.localPreviewComplete;
      }
      const rawPending = input.storage.getItem(journalKey); pending = [];
      if (rawPending !== null) {
        const value = JSON.parse(rawPending);
        if (!value || value.schemaVersion !== 1 || value.contentSignature !== input.contentSignature || !Array.isArray(value.pending) || Object.keys(value).some(k => !["schemaVersion", "contentSignature", "pending"].includes(k))) throw new Error("synthetic_pending_envelope_invalid");
        let previous = acknowledged;
        for (const next of value.pending) {
          check(next);
          // Main checkpoint may have committed just before its journal cleanup.
          if (previous && semanticJson(previous) === semanticJson(next)) continue;
          if (!greekRootProgressTransitionValid(previous, next, input.context)) throw new Error("synthetic_pending_transition_invalid");
          pending.push(structuredClone(next)); previous = next;
        }
      }
      return { initialProgress: acknowledged ? structuredClone(acknowledged) : undefined, pendingProgress: structuredClone(pending), localPreviewComplete: localPreviewComplete && !pending.length };
    },
    intent(progress: GreekRootProgressV1) {
      check(progress); const previous = pending.at(-1) ?? acknowledged;
      if (!greekRootProgressTransitionValid(previous, progress, input.context)) throw new Error("synthetic_intent_transition_invalid");
      const next = [...pending, structuredClone(progress)]; writePending(next); pending = next;
    },
    async checkpoint(progress: GreekRootProgressV1) {
      check(progress); const token = generation, fail = failNext; failNext = false;
      await Promise.resolve();
      if (token !== generation) throw new Error("synthetic_checkpoint_reset");
      if (fail) throw new Error("synthetic_checkpoint_injected_failure");
      if (!pending[0] || semanticJson(pending[0]) !== semanticJson(progress)) throw new Error("synthetic_pending_intent_required");
      input.storage.setItem(input.key, encode(progress, false)); acknowledged = structuredClone(progress);
      const rest = pending.slice(1); writePending(rest); pending = rest;
    },
    async complete(progress: GreekRootProgressV1) {
      const token = generation; await Promise.resolve(); check(progress);
      if (token !== generation || pending.length || !acknowledged || semanticJson(acknowledged) !== semanticJson(progress) || !greekRootReadyToFinish(progress, input.context)) throw new Error("synthetic_finish_requires_acknowledged_progress");
      input.storage.setItem(input.key, encode(progress, true));
    },
    failNextCheckpoint() { failNext = true; },
    reset() { generation += 1; failNext = false; acknowledged = null; pending = []; input.storage.removeItem(input.key); input.storage.removeItem(journalKey); },
  };
}
