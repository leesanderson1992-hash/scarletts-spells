"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { persistAdleSpecialistCheckpointR6Action } from "@/app/learn/week/adle/review-r6-actions";
import { createSpecialistCheckpointAutosave } from "@/lib/adle/specialist-checkpoint-autosave";
import {
  recoverSpecialistDraft,
  specialistDraftKey,
  createSpecialistDraftSession,
} from "@/lib/adle/specialist-draft-journal";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import type { AdleSpecialistCheckpointR6View } from "@/lib/adle/review-v3/r6-session-contracts";

type Props = {
  assignmentId: string;
  snapshotFingerprint: string;
  r6SpecialistCheckpoint?: AdleSpecialistCheckpointR6View | null;
};

export function useSpecialistCheckpointWriter(props: Props) {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [recoveredState, setRecoveredState] = useState<unknown>();
  const [recoveryNotice, setRecoveryNotice] = useState("");
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const key = specialistDraftKey(props.assignmentId, props.snapshotFingerprint);
  // An assignment switch must never reuse another session's version or drafts.
  const [session] = useState(() => createSpecialistDraftSession({
    key, version:props.r6SpecialistCheckpoint?.stateVersion ?? 0,
    state:props.r6SpecialistCheckpoint?.checkpointPayload.state,
  }));
  const persistDraft = useCallback(() => {
    try {
      if (session.draft())
        window.localStorage.setItem(key, JSON.stringify(session.draft()));
      else window.localStorage.removeItem(key);
    } catch {
      setStorageUnavailable(true);
    }
  }, [key, session]);
  const writer = useMemo(
    () =>
      createSpecialistCheckpointAutosave({
        setTimer: (callback) => window.setTimeout(callback, 350),
        clearTimer: (timer) => window.clearTimeout(timer as number),
        onError: () => {
          persistDraft();
          setStatus("error");
        },
      }),
    [persistDraft],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(key);
        const draft = recoverSpecialistDraft(raw, {
          stateVersion: session.version(),
          state: session.acknowledgedState(),
          adapterKey: props.r6SpecialistCheckpoint?.adapterKey,
          checkpointSchemaVersion:
            props.r6SpecialistCheckpoint?.checkpointSchemaVersion,
        });
        if (draft) {
          session.restore(draft);
          setRecoveredState(draft.state);
          setStatus("saving");
        } else if (raw) {
          // Preserve a conflicting device draft before the newer server version
          // is loaded. Do not silently overwrite work from another tab/device.
          window.localStorage.setItem(`${key}:recovery`, raw);
          window.localStorage.removeItem(key);
          setRecoveryNotice(
            "A newer saved version was loaded. An earlier device draft has been kept for recovery.",
          );
        }
      } catch {
        setStorageUnavailable(true);
      }
      setReady(true);
    });
    const resume = () => writer.resume();
    const visibility = () => {
      if (document.visibilityState === "hidden") void writer.flushAndStop();
      else writer.resume();
    };
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", visibility);
    writer.resume();
    return () => {
      active = false;
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", visibility);
      void writer.flushAndStop();
    };
  }, [key, session, writer]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback(
    (adapterKey: string, checkpointSchemaVersion: string, state: unknown) => {
      if (
        !props.r6SpecialistCheckpoint &&
        props.snapshotFingerprint === "compatibility"
      )
        return;
      if (
        !session.draft() &&
        semanticJson(session.acknowledgedState()) === semanticJson(state)
      )
        return;
      session.edit(adapterKey, checkpointSchemaVersion, state);
      persistDraft();
      setStatus("saving");
      writer.schedule(async () => {
        session.beginWrite(state);
        persistDraft();
        const result = await persistAdleSpecialistCheckpointR6Action({
          assignmentId: props.assignmentId,
          adapterKey,
          checkpointSchemaVersion,
          lessonSnapshotFingerprint: props.snapshotFingerprint,
          checkpointPayload: { state },
          expectedStateVersion: session.version(),
        });
        session.acknowledge(state, result.stateVersion);
        persistDraft();
        setStatus(session.draft() ? "saving" : "saved");
      });
    },
    [
      props.assignmentId,
      props.r6SpecialistCheckpoint,
      props.snapshotFingerprint,
      session,
      writer,
      persistDraft,
    ],
  );

  return {
    ready,
    save,
    checkpoint: async (adapterKey: string, schema: string, state: unknown) => {
      save(adapterKey, schema, state);
      await writer.flush();
    },
    beforeFinish: writer.stopAndDrain,
    finishFailed: writer.resume,
    durableState:
      recoveredState ?? props.r6SpecialistCheckpoint?.checkpointPayload.state,
    notice: (
      <>
        {status === "saving" ? (
          <p role="status" className="text-sm">
            Saving progress…
          </p>
        ) : null}
        {status === "saved" ? (
          <p role="status" className="text-sm">
            Progress saved.
          </p>
        ) : null}
        {status === "error" ? (
          <p
            role="alert"
            className="brand-card rounded-xl p-3 text-sm text-amber-950"
          >
            Your latest progress has not been confirmed as saved. Keep this page
            open and{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                setStatus("saving");
                writer.resume();
              }}
            >
              retry saving
            </button>
            .
          </p>
        ) : null}
        {storageUnavailable && status !== "saved" ? (
          <p role="alert">
            This browser could not keep a recovery copy. Keep this page open
            until progress shows Saved.
          </p>
        ) : null}
        {recoveryNotice ? <p role="status">{recoveryNotice}</p> : null}
      </>
    ),
  };
}
