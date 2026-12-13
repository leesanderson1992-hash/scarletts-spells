export const OUS_SKILL = "D4_MOR_SUFFIXES_OUS_IOUS_EOUS";
export const OUS_MEANING_ACTIVITIES = ["Meaning change", "Meaning Match"] as const;
export type OusMeaningActivity = "meaning_change" | "meaning_match";
export type OusMeaningChoice = { activity: OusMeaningActivity; revision: string };
export const ousMeaningChoiceKey = (wordId: string, senseId: string) => JSON.stringify([wordId, senseId]);
export function parseOusMeaningActivity(value: unknown): OusMeaningActivity | undefined {
  if (value == null || value === "") return undefined;
  if (value === "Meaning change" || value === "meaning_change") return "meaning_change";
  if (value === "Meaning Match" || value === "meaning_match") return "meaning_match";
  throw new Error("Choose Meaning change or Meaning Match under Meaning activity.");
}
export function ousMeaningActivityLabel(value: OusMeaningActivity | undefined) {
  return value === "meaning_change" ? "Meaning change" : value === "meaning_match" ? "Meaning Match" : "";
}
export const OUS_MEANING_ACTIVITY_HELP = "Choose Meaning change when the approved parts clearly explain the modern meaning. Choose Meaning Match for a historical or nonliteral connection: the child matches the whole word to its approved meaning. Meaning Match words never enter Meaning change. Meaning change words may also fill the matching board. This lesson choice does not change Dictionary parts, meanings or approvals. A blank keeps a saved choice; unresolved choices can be completed in Bulk review or on the word page.";
