/** Shared with the child lesson page. Projection only; never awards or writes. */
export const ADLE_PART_ONE_SECTION_KEYS = ["review_quick_sort", "review_production", "review_reflection"] as const;
export const ADLE_PART_TWO_SECTION_KEYS = ["lesson_intro", "guided_practice", "lesson_production", "lesson_probe", "lesson_dictation", "lesson_context_choice", "lesson_reflection"] as const;
export function partComplete(items: readonly { status: string }[]): boolean {
  return items.length > 0 && items.every(item => item.status === "completed");
}
export function legacyActivityState(items: readonly { sectionKey: string; status: string }[]): "empty" | "ready" | "completed" {
  const relevant = items.filter(item => [...ADLE_PART_ONE_SECTION_KEYS, ...ADLE_PART_TWO_SECTION_KEYS].some(key => key === item.sectionKey));
  return relevant.length === 0 ? "empty" : partComplete(relevant) ? "completed" : "ready";
}
