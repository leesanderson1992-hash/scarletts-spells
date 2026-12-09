import { effectiveComplexityLevel, APPROVED_SUPPORT_REVIEW_STATUSES,
  type DictionaryWordFact, type WordSupportFact, type WordBandingFact, type BandingOverrideFact,
  type BandingVersionFact, type SkillLevelAllocationFact } from "../dictionary-eligibility";
import { suffixCurriculumEnabled, suffixRuntimeSkillForNewWork, suffixCurriculumRuntimeEnabled, SUFFIX_CURRICULUM, SUFFIX_SKILL_SUCCESSORS } from "./suffix-curriculum";

/** Allocations are word counts, never sums/averages of old skill levels.
 * Canonical word complexity and overrides remain unchanged. */
export function mergeSuffixLevelInputs(input: {
  words: readonly Pick<DictionaryWordFact, "canonicalWordId" | "rowStatus" | "ordinaryTargetEligible">[];
  supports: readonly WordSupportFact[]; bandings: readonly WordBandingFact[];
  overrides: readonly BandingOverrideFact[]; version: BandingVersionFact;
  allocations: readonly SkillLevelAllocationFact[];
}): { supports: WordSupportFact[]; allocations: SkillLevelAllocationFact[] } {
  if (!suffixCurriculumEnabled()) return { supports: [...input.supports], allocations: [...input.allocations] };
  const supports = input.supports.map(row => ({ ...row, microSkillKey: suffixRuntimeSkillForNewWork(row.microSkillKey) }));
  const skills = new Set<string>(SUFFIX_CURRICULUM.filter(skill => suffixCurriculumRuntimeEnabled(skill.key)).map(skill => skill.key));
  const banding = new Map(input.bandings.filter(row => row.rowStatus === "active" && row.bandingVersion === input.version.bandingVersion)
    .map(row => [row.canonicalWordId, row]));
  const overrides = new Map(input.overrides.filter(row => row.rowStatus === "active").map(row => [row.canonicalWordId, row]));
  const activeWords = new Set(input.words.filter(word => word.rowStatus === "active" && word.ordinaryTargetEligible !== false).map(word => word.canonicalWordId));
  const counts = new Map<string, Set<string>>();
  for (const row of supports) {
    if (!activeWords.has(row.canonicalWordId) || !skills.has(row.microSkillKey) || row.rowStatus !== "active" || row.supportRole === "contrast"
      || !APPROVED_SUPPORT_REVIEW_STATUSES.includes(row.reviewStatus)) continue;
    const level = effectiveComplexityLevel(banding.get(row.canonicalWordId) ?? null,
      overrides.get(row.canonicalWordId) ?? null, input.version);
    if (level === null) continue;
    const key = `${row.microSkillKey}:${level}`;
    const words = counts.get(key) ?? new Set<string>();
    words.add(row.canonicalWordId);
    counts.set(key, words);
  }
  const allocations = input.allocations.filter(row => !skills.has(row.microSkillKey) && !(SUFFIX_SKILL_SUCCESSORS[row.microSkillKey] && skills.has(SUFFIX_SKILL_SUCCESSORS[row.microSkillKey])));
  for (const skill of skills) for (let level = 1; level <= input.version.levelCount; level++) {
    allocations.push({ microSkillKey: skill, complexityLevel: level,
      allocation: counts.get(`${skill}:${level}`)?.size ?? 0,
      bandingVersion: input.version.bandingVersion, rowStatus: "active" });
  }
  return { supports, allocations };
}
