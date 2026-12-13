import { suffixRuntimeSkillForNewWork } from "../morphology/suffix-curriculum";

/** Parent evidence stays immutable. Both the admin view and intake evaluator
 * interpret it through the same governed receipt and active successor map. */
export function canonicalIntakeSourceSkill(original: string, receipt?: {
  old_micro_skill_key?: string | null;
  new_micro_skill_key: string;
  resolver_change?: boolean;
} | null): string {
  if (receipt && !receipt.resolver_change && receipt.old_micro_skill_key !== original)
    throw new Error("Canonical intake reclassification does not match its parent source");
  return suffixRuntimeSkillForNewWork(receipt?.new_micro_skill_key ?? original);
}
