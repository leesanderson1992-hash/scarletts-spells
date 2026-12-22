import type { ParentAdleSession } from "./parent-session-service";
export function sessionProgressLabel(session: ParentAdleSession): string {
  if (session.state === "archived") return "Archived — outstanding words returned to scheduling";
  if (session.state === "completed") return "Complete";
  if (session.state === "blocked") return "Saved work — preparation needs attention";
  if (session.state === "preparing") return "Review complete — Word Lab is being prepared";
  if (session.reviewComplete) return "Review complete — continue Word Lab";
  if (session.reviewStage === "challenge_selection") return "Review not started";
  if (session.reviewStage) return "Review in progress — saved work";
  return "Word Lab unfinished — saved work";
}
/** One current action; history retains saved and archived sessions. */
export function partitionParentSessions(sessions: readonly ParentAdleSession[]) {
  const ordered = [...sessions].sort((a, b) => b.assignmentDate.localeCompare(a.assignmentDate) || b.sessionNumber - a.sessionNumber);
  const current = ordered.find(session => session.state !== "completed" && session.state !== "archived") ?? null;
  return { current, history: ordered.filter(session => session !== current) };
}
