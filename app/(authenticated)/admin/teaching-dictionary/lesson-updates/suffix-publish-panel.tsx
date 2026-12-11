"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { recoverSuffixPublication } from "@/lib/teaching-dictionary-manager/suffix-publication-recovery";
import type { SuffixPublicationProgress } from "@/lib/teaching-dictionary-manager/suffix-publication-service";
const endpoint = "/api/admin/teaching-dictionary/suffix-publish";
type Saved = {
  fingerprint: string;
  phase: "publishing" | "verifying" | "completed";
  completedWords?: number;
  totalWords?: number;
  versionIds?: string[];
};
export function SuffixPublishPanel({
  skill,
  fingerprint,
  versionIds,
  ready,
  held,
}: {
  skill: string;
  fingerprint: string;
  versionIds: string[];
  ready: boolean;
  held: boolean;
}) {
  const [saved, setSaved] = useState<Saved | null>(null),
    [running, setRunning] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const router = useRouter();
  const generation = useRef(0);
  const busy = useRef(false),
    mounted = useRef(true);
  const key = "dictionary-suffix-publication:" + skill;
  function retain(value: Saved) {
    setSaved(value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* The atomic server receipt still survives response loss. */
    }
  }
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    const recoveryGeneration = generation.current;
    let local: Saved | null = null;
    try {
      const data = JSON.parse(localStorage.getItem(key) || "null");
      if (
        data &&
        /^[a-f0-9]{64}$/.test(data.fingerprint) &&
        ["publishing", "verifying", "completed"].includes(data.phase)
      )
        local = data;
    } catch {}
    if (local) {
      Promise.resolve(local).then((value) => {
        if (mounted.current) {
          setSaved(value);
        }
      });
    }
    {
      fetch(endpoint + "?" + new URLSearchParams({ skill }), {
        signal: controller.signal,
      })
        .then(async (r) => {
          const data = await r.json();
          if (!r.ok) throw Error(data.error);
          return data.progress as SuffixPublicationProgress | null;
        })
        .then((progress) => {
          if (mounted.current && generation.current === recoveryGeneration) {
            const recovered = recoverSuffixPublication(local, progress, fingerprint);
            setSaved(recovered);
            try {
              if (recovered) localStorage.setItem(key, JSON.stringify(recovered));
              else localStorage.removeItem(key);
            } catch { /* Server progress remains authoritative without browser storage. */ }
          }
        })
        .catch((cause) => {
          if (mounted.current && !controller.signal.aborted)
            setError(cause.message);
        })
        .finally(() => {
          if (mounted.current) setLoading(false);
        });
    }
    return () => {
      mounted.current = false;
      controller.abort();
    };
  }, [skill, key, fingerprint]);
  async function run() {
    if (busy.current) return;
    busy.current = true;
    generation.current++;
    setRunning(true);
    setError("");
    let current =
      saved && saved.phase !== "completed"
        ? saved
        : { fingerprint, versionIds, phase: "publishing" as const };
    retain(current);
    try {
      while (current.phase !== "completed" && mounted.current) {
        const action = current.phase === "verifying" ? "verify" : "publish";
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            skill,
            fingerprint: current.fingerprint,
            action,
            versionIds: current.versionIds ?? versionIds,
          }),
        });
        const data = await response.json();
        if (response.status === 409 && data.code === "SUFFIX_PREVIEW_CHANGED") {
          // Reconcile first: another tab or a lost response may have saved a plan.
          // Only a successful server read with no receipt can clear this intent.
          const recovery = await fetch(endpoint + "?" + new URLSearchParams({ skill }), { cache: "no-store" });
          const recovered = await recovery.json();
          if (!recovery.ok) throw Error(recovered.error || "Could not check saved progress. Resume shortly.");
          if (recovered.progress) {
            current = recovered.progress;
            if (mounted.current) retain(current);
            continue;
          }
          if (mounted.current) {
            setSaved(null);
            try { localStorage.removeItem(key); } catch {}
            setError(data.error);
            router.refresh();
          }
          return;
        }
        if (!response.ok || !data.progress)
          throw Error(
            data.error ||
              "Connection interrupted. Resume to check the saved publication.",
          );
        current = data.progress;
        if (mounted.current) retain(current);
        if (current.phase === "completed") { router.refresh(); break; }
      }
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Connection interrupted. Resume saved progress.",
        );
    } finally {
      busy.current = false;
      if (mounted.current) setRunning(false);
    }
  }
  const completed = saved?.phase === "completed",
    pending = saved && !completed;
  return (
    <section
      aria-label="Suffix publishing progress"
      className="space-y-3 rounded-lg border bg-white p-4"
    >
      <p>
        Ready words publish in small batches, with verification after each batch. Saved progress can be resumed
        without approving the word facts again.
      </p>
      {saved && (
        <p role="status">
          {saved.totalWords !== undefined && !completed && (
            <>{saved.completedWords ?? 0} of {saved.totalWords} words published and verified. </>
          )}
          {completed
            ? held
              ? "Published and ready for lesson activation."
              : "Published and verified for ADLE."
            : saved.phase === "verifying"
              ? "Checking the current batch…"
              : "Checking and publishing the ready words…"}
        </p>
      )}
      {error && (
        <p role="alert" className="text-rose-900">
          {error}
        </p>
      )}
      {(ready || pending) &&
        !(completed && saved.fingerprint === fingerprint) && (
          <button
            type="button"
            disabled={loading || running}
            onClick={() => void run()}
            className="rounded-lg bg-pink-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {loading
              ? "Loading saved progress…"
              : running
                ? "Publishing…"
                : pending
                  ? "Resume publishing"
                  : "Publish ready words"}
          </button>
        )}
      {error && pending && ready && saved.fingerprint !== fingerprint && (
        <button
          type="button"
          disabled={running}
          onClick={() => void (async () => {
            setRunning(true);
            try {
              const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ skill, fingerprint: saved.fingerprint, action: "cancel" }) });
              const data = await response.json();
              if (!response.ok || !data.cancelled) throw Error(data.error || "Could not refresh the selection. Resume shortly.");
            setSaved(null);
            setError("");
            try {
              localStorage.removeItem(key);
            } catch {}
            } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not refresh the selection."); }
            finally { setRunning(false); }
          })()}
          className="underline"
        >
          Use refreshed preview
        </button>
      )}
      {saved && (
        <p>
          <Link
            prefetch={false}
            className="underline"
            href={"?" + new URLSearchParams({ skill, view: "preview" })}
          >
            Open current word status
          </Link>
        </p>
      )}
    </section>
  );
}
