"use client";
import Link from "next/link";
import { useActionState } from "react";
import {
  generateTodayAdleAction,
  type TodayAdleActionState,
} from "./todays-adle-actions";
import type { ParentAdleSession } from "@/lib/adle/parent-session-service";

export type TodayAdleChildRow = {
  childId: string;
  childName: string;
  initialState: TodayAdleActionState;
  generationRequestId?: string;
  sessions?: ParentAdleSession[];
};
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/London",
  }).format(new Date(`${value}T12:00:00Z`));
function TodayAdleRow({ row }: { row: TodayAdleChildRow }) {
  const [state, action, pending] = useActionState(
    generateTodayAdleAction,
    row.initialState,
  );
  const sessions = row.sessions ?? [];
  const requestId =
    state.state === "ready"
      ? (state.nextRequestId ?? row.generationRequestId)
      : state.state === "failed"
        ? (state.requestId ?? row.generationRequestId)
        : row.generationRequestId;
  return (
    <li className="border-t border-[var(--border)] px-4 py-4 first:border-t-0">
      <p className="font-semibold text-[color:var(--ink)]">{row.childName}</p>
      <p className="mt-1 text-sm text-[color:var(--mid)]">
        Review and Word Lab stay together. Saved sessions remain available when
        you generate another.
      </p>
      {sessions.length > 0 ? (
        <ul
          aria-label={`Saved ADLE sessions for ${row.childName}`}
          className="mt-3 divide-y divide-[var(--border)]"
        >
          {sessions.map((session) => (
            <li
              key={session.assignmentId}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-sm font-semibold">
                  {dateLabel(session.assignmentDate)} · Session{" "}
                  {session.sessionNumber}
                </p>
                <p className="text-sm text-[var(--mid)]">
                  {session.state === "completed"
                    ? "Complete"
                    : session.state === "blocked"
                      ? "Preparation needs a parent check"
                      : session.state === "preparing"
                        ? "Lesson preparation pending"
                        : session.reviewComplete
                          ? "Review complete · continue Word Lab"
                          : "Continue this session"}
                </p>
              </div>
              <Link
                prefetch={false}
                href={session.href}
                className="brand-secondary-btn"
              >
                {session.state === "completed"
                  ? "View session"
                  : "Resume session"}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {pending ? (
        <p role="status" className="mt-3 text-sm">
          Preparing a new ADLE session…
        </p>
      ) : null}
      {state.state === "ready" ? (
        <div role="status" className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-sm">
            {state.assignmentDate
              ? `${dateLabel(state.assignmentDate)} · Session ${state.sessionNumber} ready`
              : "Lesson ready"}
          </p>
          <Link
            href={state.href}
            prefetch={false}
            className="brand-primary-btn"
          >
            Open lesson
          </Link>
        </div>
      ) : null}
      {state.state === "failed" || state.state === "rejected" ? (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {state.state === "failed"
            ? (state.message ?? "We couldn't prepare this session. Try again.")
            : "This child could not be verified."}
        </p>
      ) : null}
      <form action={action} className="mt-3">
        <input type="hidden" name="childId" value={row.childId} />
        <input type="hidden" name="requestId" value={requestId ?? ""} />
        <button
          type="submit"
          disabled={pending}
          className="brand-primary-btn disabled:opacity-60"
        >
          {pending
            ? "Preparing…"
            : state.state === "failed"
              ? "Retry preparation"
              : sessions.length || state.state === "ready"
                ? "Generate another ADLE session"
                : "Generate today’s ADLE lesson"}
        </button>
      </form>
    </li>
  );
}
export function TodaysAdleSection({ rows }: { rows: TodayAdleChildRow[] }) {
  return (
    <section className="brand-card overflow-hidden rounded-3xl">
      <div className="px-5 py-4">
        <p className="brand-eyebrow">What matters now</p>
        <h2 className="mt-1 text-2xl font-semibold">Ready for you</h2>
      </div>
      <ul className="border-t border-[var(--border)]">
        {rows.map((row) => (
          <TodayAdleRow key={row.childId} row={row} />
        ))}
      </ul>
    </section>
  );
}
