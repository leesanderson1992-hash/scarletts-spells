import { suffixCurriculumEnabled, suffixCurriculumDefinition } from "@/lib/adle/morphology/suffix-curriculum";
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
    "D4_MOR_PREFIXES_DIA",
  ].includes(skill);
}

/** Completed suffix lessons only. The separate rollout switch preserves live
 * legacy pools until their approved snapshots have been reconciled. */
export const CANONICAL_SUFFIX_SKILLS = [
  "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_FUL_LESS",
  "D4_MOR_SUFFIXES_NESS", "D4_MOR_SUFFIXES_MENT", "D4_MOR_SUFFIXES_AL",
  "D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_OUS", "D4_MOR_SUFFIXES_LY",
] as const;
export function canonicalSuffixRevalidationEnabled(skill: string) {
  return canonicalLessonRevalidationEnabled() &&
    process.env.ADLE_CANONICAL_SUFFIX_REVALIDATION === "enabled" &&
    ((CANONICAL_SUFFIX_SKILLS as readonly string[]).includes(skill) ||
      suffixCurriculumEnabled() && Boolean(suffixCurriculumDefinition(skill))) &&
    (!process.env.ADLE_CANONICAL_SUFFIX_REVALIDATION_SKILLS ||
      process.env.ADLE_CANONICAL_SUFFIX_REVALIDATION_SKILLS.split(",").includes(skill));
}

/** One canonical approval/publish path for the audited Dictionary workflows. */
export const canonicalDictionaryWorkflowEnabled = () => canonicalSuffixRevalidationEnabled("D4_MOR_SUFFIXES_ABLE_IBLE");
