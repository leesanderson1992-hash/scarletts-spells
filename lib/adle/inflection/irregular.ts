/** Comparison groups describe grammar, never canonical morphological ancestry. */
export const IRREGULAR_COMPARISON_SKILL = "D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS" as const;
export const IRREGULAR_GROUPS = [
  {base: "good", forms: ["good", "better", "best"], supporting: []},
  {base: "bad", forms: ["bad", "worse", "worst"], supporting: []},
  {base: "many", forms: ["many", "more", "most"], supporting: ["much"]},
  {base: "far", forms: ["far", "farther", "farthest"], supporting: ["further", "furthest"]},
] as const;
export function irregularGroup(word: string) {
  return IRREGULAR_GROUPS.find(group => [...group.forms, ...group.supporting].some(form => form === word));
}
export function irregularForms(base: string): [string, string, string] {
  const group = irregularGroup(base);
  if (!group || (base !== group.base && base !== "much"))
    throw new Error("Choose good, bad, many or far as the comparison base; many and much share one quantity group.");
  return [...group.forms];
}
export function irregularPartOfSpeech(base: string) {
  return base === "many" || base === "much" ? "determiner" : base === "far" ? "adverb" : "adjective";
}

export function isIrregularComparisonTarget(word: string): boolean {
  return IRREGULAR_GROUPS.some(group => group.forms.slice(1).some(form => form === word));
}
