import {
  degreeRuleForSkill,
  type ComparativeMicroSkill,
} from "@/lib/adle/inflection/contracts";

export const COMPARATIVE_FIELDS = [
  "comparison_base",
  "comparison_base_sense",
  "comparison_eligibility",
  "comparison_paired_sentence",
] as const;
export type ComparativeWorkbookFacts = Record<
  (typeof COMPARATIVE_FIELDS)[number],
  string
>;
export const COMPARATIVE_ELIGIBILITY = [
  "Review",
  "Reviewed gradable adjective accepting -er/-est",
] as const;
export function comparativeWorkbookFacts(
  row: Record<string, string>,
): ComparativeWorkbookFacts {
  const facts = Object.fromEntries(
    COMPARATIVE_FIELDS.map((key) => [key, row[key]?.trim() ?? ""]),
  ) as ComparativeWorkbookFacts;
  if (facts.comparison_base && !/^[a-z]+$/.test(facts.comparison_base))
    throw new Error(
      "Enter the complete adjective base using ordinary letters.",
    );
  if (
    facts.comparison_eligibility &&
    !COMPARATIVE_ELIGIBILITY.includes(
      facts.comparison_eligibility as (typeof COMPARATIVE_ELIGIBILITY)[number],
    )
  )
    throw new Error("Choose a listed adjective eligibility decision.");
  if (facts.comparison_paired_sentence.length > 2000)
    throw new Error("Use a paired comparison sentence under 2,000 characters.");
  return facts;
}
export function comparativeForms(
  base: string,
  skill: ComparativeMicroSkill,
): [string, string, string] {
  const rule = degreeRuleForSkill(skill);
  const stem =
    rule === "drop_e"
      ? base.slice(0, -1)
      : rule === "y_to_i"
        ? base.slice(0, -1) + "i"
        : rule === "double_final_consonant"
          ? base + base.at(-1)
          : base;
  return [base, stem + "er", stem + "est"];
}
export const comparativeWorkbookSource = (skill: string) =>
  `comparative-workbook-v2:${skill}`;
