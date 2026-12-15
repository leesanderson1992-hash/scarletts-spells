export function adleSessionHref(childId: string, assignmentId: string) {
  return `/learn/week/adle?child=${encodeURIComponent(childId)}&mode=child&assignment=${encodeURIComponent(assignmentId)}`;
}
