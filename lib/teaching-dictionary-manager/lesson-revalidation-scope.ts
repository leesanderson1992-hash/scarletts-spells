import { ingReviewEnvironment } from "./ing-staging-scope";

/** Deploy readers first; cut over each environment only after its proof. */
export function canonicalLessonRevalidationEnabled() {
  return ingReviewEnvironment() !== null && process.env.ADLE_CANONICAL_LESSON_REVALIDATION === "enabled";
}

/** Only the audited prefix pools are part of this cutover. Other prefix
 * lessons keep their current reader until their own reconciliation proof. */
export function canonicalPrefixRevalidationEnabled(skill: string) {
  return canonicalLessonRevalidationEnabled() && [
    "D4_MOR_PREFIXES_UN", "D4_MOR_PREFIXES_IN_IM_IL_IR", "D4_MOR_PREFIXES_SUB_INTER_SUPER",
    "D4_MOR_PREFIXES_RE_PRE",
  ].includes(skill);
}
