import { LEGACY_SUFFIX_PROFILE_KEYS } from "../morphology/dynamic-suffix-profile-keys";
import { suffixSkillForNewWork, suffixRuntimeSkillForNewWork, SUFFIX_SKILL_SUCCESSORS, suffixCurriculumDefinition, suffixCurriculumRuntimeEnabled, suffixReviewFirstEnabled, SUFFIX_CURRICULUM_VERSION } from "../morphology/suffix-curriculum";
import type { RawWordSkillRelationshipFact } from "./contracts";
import type { PairDecisionForMerge } from "./base-word-merge";

/** Source rows stay immutable. A deliberate old-pair exclusion survives the
 * merge until explicitly resolved; an unrelated restore must not erase it. */
export function mergeSuffixAuthorityInputs(
  facts: readonly RawWordSkillRelationshipFact[],
  decisions: readonly PairDecisionForMerge[],
  projection: "authoring" | "runtime" = "authoring",
): { facts: RawWordSkillRelationshipFact[]; decisions: PairDecisionForMerge[] } {
  const mapSkill = projection === "runtime" ? suffixRuntimeSkillForNewWork : suffixSkillForNewWork;
  const mergedFacts = facts.filter(fact => !(projection === "runtime" && suffixReviewFirstEnabled() && fact.microSkillKey
    && suffixCurriculumDefinition(fact.microSkillKey) && !suffixCurriculumRuntimeEnabled(fact.microSkillKey)
    && !(LEGACY_SUFFIX_PROFILE_KEYS as readonly string[]).includes(fact.microSkillKey)))
    .map(fact => {
    const key = fact.microSkillKey && mapSkill(fact.microSkillKey);
    return key && key !== fact.microSkillKey ? { ...fact, microSkillKey: key,
      provenanceMetadata: { ...fact.provenanceMetadata,
        originalMicroSkillKey: fact.microSkillKey, curriculumVersion: SUFFIX_CURRICULUM_VERSION } } : fact;
  });
  const groups = new Map<string, PairDecisionForMerge[]>();
  for (const decision of decisions) {
    const key = suffixSkillForNewWork(decision.microSkillKey);
    const groupKey = `${decision.canonicalWordId}\u0000${key}`;
    groups.set(groupKey, [...(groups.get(groupKey) ?? []), decision]);
  }
  return { facts: mergedFacts, decisions: [...groups.values()].flatMap(rows => {
    const currentKey = suffixSkillForNewWork(rows[0].microSkillKey);
    const vetoes = rows.filter(row => row.action === "deassign");
    const explicitRestore = rows.find(row => row.microSkillKey === currentKey && row.action === "restore"
      && row.sequenceNumber !== undefined && vetoes.every(veto => veto.sequenceNumber !== undefined && row.sequenceNumber! > veto.sequenceNumber));
    const chosen = explicitRestore ?? vetoes[0] ?? rows[0];
    const targets = projection === "runtime" ? [...new Set([currentKey, ...Object.keys(SUFFIX_SKILL_SUCCESSORS)
      .filter(old => SUFFIX_SKILL_SUCCESSORS[old] === currentKey)].map(mapSkill))] : [currentKey];
    return targets.map(microSkillKey => ({ ...chosen, microSkillKey }));
  }) };
}
