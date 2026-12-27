/** Authoring contract only. This does not enable a route, importer or publisher. */
export const REGULAR_PLURAL_SKILL = "D4_INF_PLURALS_S";
export const isPluralWorkbookSkill = (skill: unknown): skill is typeof REGULAR_PLURAL_SKILL =>
  skill === REGULAR_PLURAL_SKILL;

export const PLURAL_WORKBOOK_FIELDS = ["plural_teaching_base", "plural_base_sense", "plural_meaning_activity"] as const;
export const PLURAL_MEANING_ACTIVITIES = { match_only: "Meaning Match", transformation: "Meaning Change" } as const;
export type PluralWorkbookChoice = {
  plural_teaching_base: string;
  plural_base_sense: string;
  plural_meaning_activity: keyof typeof PLURAL_MEANING_ACTIVITIES;
};

export function pluralWorkbookChoice(row: Record<string, string>): PluralWorkbookChoice {
  const activity = Object.entries(PLURAL_MEANING_ACTIVITIES).find(([key, label]) =>
    row.plural_meaning_activity === key || row.plural_meaning_activity === label)?.[0];
  if (!activity) throw new Error("Choose Meaning Match or Meaning Change for the plural meaning activity.");
  const base = row.plural_teaching_base?.trim();
  if (!base || `${base}s`.toLowerCase() !== row.display_word?.toLowerCase())
    throw new Error("The regular plural must keep its complete singular base and add s.");
  if (row.part_of_speech !== "noun") throw new Error("Choose a plural noun meaning for this lesson.");
  return { plural_teaching_base: base, plural_base_sense: row.plural_base_sense?.trim() ?? "",
    plural_meaning_activity: activity as PluralWorkbookChoice["plural_meaning_activity"] };
}
