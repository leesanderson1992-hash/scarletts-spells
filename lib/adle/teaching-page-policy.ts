/** A bounded opt-in for four reading pages followed by Meet the Words.
 * Existing snapshots retain their three-page limit. */
export function validTeachingPageCount(count: number, policy?: unknown): boolean {
  return count >= 1 && count <= (policy === "four_reading_pages_v1" ? 4 : 3);
}
