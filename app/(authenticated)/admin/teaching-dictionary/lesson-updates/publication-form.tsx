"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { PublicationActionResult } from "@/lib/teaching-dictionary-manager/publication-action-response";
type Saved = [string, string][];
export function PublicationForm({
  action,
  skill,
  children,
  className,
}: {
  action: (form: FormData) => Promise<PublicationActionResult | void>;
  skill: string;
  children: ReactNode;
  className?: string;
}) {
  const [running, setRunning] = useState(false),
    [saved, setSaved] = useState<Saved | null>(null),
    [result, setResult] = useState<PublicationActionResult | null>(null),
    [error, setError] = useState("");
  const busy = useRef(false),
    mounted = useRef(true),
    key = "dictionary-publication-v1:" + skill;
  useEffect(() => {
    mounted.current = true;
    Promise.resolve().then(() => {
      try {
        const value = JSON.parse(sessionStorage.getItem(key) || "null");
        if (
          mounted.current &&
          Array.isArray(value) &&
          value.length <= 250 &&
          value.every(
            (r) =>
              Array.isArray(r) &&
              r.length === 2 &&
              r.every((v) => typeof v === "string"),
          )
        )
          setSaved(value);
      } catch {}
    });
    return () => {
      mounted.current = false;
    };
  }, [key]);
  function retain(value: Saved | null) {
    setSaved(value);
    try {
      if (value) sessionStorage.setItem(key, JSON.stringify(value));
      else sessionStorage.removeItem(key);
    } catch {}
  }
  async function run(form: FormData) {
    if (busy.current) return;
    busy.current = true;
    form.set("inline_publish", "1");
    retain(
      [...form].filter(
        (row): row is [string, string] => typeof row[1] === "string",
      ),
    );
    setRunning(true);
    setError("");
    try {
      const response = await action(form);
      if (mounted.current) {
        if (!response)
          throw Error(
            "Could not confirm the result. Resume to check saved progress.",
          );
        setResult(response);
        if (response.error) setError(response.error);
        else retain(null);
      }
    } catch {
      if (mounted.current)
        setError(
          "The connection was interrupted. Saved facts and completed publications are retained. Resume to check the original selection.",
        );
    } finally {
      busy.current = false;
      if (mounted.current) setRunning(false);
    }
  }
  return (
    <div className="space-y-3">
      <form
        className={className}
        onSubmit={(event) => {
          event.preventDefault();
          void run(new FormData(event.currentTarget));
        }}
      >
        <fieldset disabled={running}>{children}</fieldset>
      </form>
      {running && (
        <p role="status">
          Checking and publishing the reviewed selection. Saved facts are
          retained.
        </p>
      )}
      {error && (
        <p role="alert" className="text-rose-900">
          {error}
        </p>
      )}
      {saved && !running && (
        <button
          type="button"
          className="rounded border px-3 py-2"
          onClick={() => {
            const form = new FormData();
            for (const [key, value] of saved) form.append(key, value);
            void run(form);
          }}
        >
          Resume saved publication
        </button>
      )}
      {result && (!result.error || Boolean(result.published)) && (
        <p role="status">
          Publication saved and checked
          {typeof result.published === "number"
            ? " · " + result.published + " published"
            : ""}
          .{" "}
          <Link prefetch={false} className="underline" href={result.href}>
            Open current word status
          </Link>
        </p>
      )}
    </div>
  );
}
