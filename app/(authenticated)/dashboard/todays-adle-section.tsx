"use client";
import Link from "next/link";
import { partitionParentSessions, sessionProgressLabel } from "@/lib/adle/parent-session-presentation";
import { useActionState } from "react";
import {
  generateTodayAdleAction,
  archiveAdleSessionAction,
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
function ArchiveSessionControl({ session, childId }: { session: ParentAdleSession; childId: string }) {
  const [state, action, pending] = useActionState(archiveAdleSessionAction, { state: "idle" });
  return <form action={action} className="mt-2 text-sm">
    <input type="hidden" name="assignmentId" value={session.assignmentId} />
    <input type="hidden" name="childId" value={childId} />
    <p className="text-[var(--mid)]">Archive keeps saved work and returns unanswered words to scheduling. It awards no completion credit.</p>
    <button type="submit" className="brand-secondary-btn mt-2" disabled={pending || state.state === "archived"}>
      {pending ? "Archiving…" : "Archive and release unanswered words"}</button>
    {state.message ? <p role={state.state === "failed" ? "alert" : "status"}>{state.message}</p> : null}
  </form>;
}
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
  const { current, history } = partitionParentSessions(sessions);
  const sessionRow = (session: ParentAdleSession, historical = false) => <li key={session.assignmentId}
    className="flex flex-wrap items-center justify-between gap-3 py-3">
    <div><p className="text-sm font-semibold">{dateLabel(session.assignmentDate)} · Session {session.sessionNumber}</p>
      <p className="text-sm text-[var(--mid)]">{sessionProgressLabel(session)}</p>
      {historical && session.state === "ready" && (!session.reviewStage || session.reviewStage === "challenge_selection" || session.reviewComplete)
        ? <ArchiveSessionControl session={session} childId={row.childId} /> : null}</div>
    <Link prefetch={false} href={session.href} className="brand-secondary-btn">
      {session.state === "archived" ? "View archived session" : session.state === "completed" ? "View completed session" : "Resume session"}</Link>
  </li>;
  return (
    <li className="border-t border-[var(--border)] px-4 py-4 first:border-t-0">
      <p className="font-semibold text-[color:var(--ink)]">{row.childName}</p>
      <p className="mt-1 text-sm text-[color:var(--mid)]">
        Review and Word Lab stay together. Saved sessions remain available when
        you generate another.
      </p>
      {current ? <ul aria-label={`Current ADLE session for ${row.childName}`} className="mt-3">{sessionRow(current)}</ul>
        : <p className="mt-3 text-sm">No unfinished current session.</p>}
      {history.length > 0 ? <details className="mt-3 border-t border-[var(--border)] pt-3">
        <summary className="cursor-pointer text-sm font-semibold">Saved session history ({history.length})</summary>
        <p className="mt-2 text-sm text-[var(--mid)]">Older unfinished work is still saved. You can resume it here.</p>
        <ul aria-label={`Saved ADLE session history for ${row.childName}`} className="mt-2 divide-y divide-[var(--border)]">
          {history.map(session => sessionRow(session, true))}</ul>
      </details> : null}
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
