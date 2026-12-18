import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { adjectiveFamilyBlockers, type AdjectiveFamilyV1 } from "@/lib/adle/inflection/contracts";
import { IRREGULAR_COMPARISON_SKILL } from "@/lib/adle/inflection/irregular";
import { comparativeTeachingPages } from "@/lib/adle/inflection/presentation";
import { COMPARATIVE_REFLECTION_PROMPT } from "@/lib/adle/inflection/content";

/** Pure initial package inputs. No activation or approvals are created here. */
export function irregularBootstrapPackage(families: AdjectiveFamilyV1[]) {
  if (families.length < 2 || new Set(families.map(f => f.familyKey)).size !== families.length || families.some(f => f.microSkillKey !== IRREGULAR_COMPARISON_SKILL || adjectiveFamilyBlockers(f).length))
    throw new Error("Review at least two complete irregular comparison groups before first Publish. Blocked groups remain in review.");
  const teaching = comparativeTeachingPages({families: [families[0], families[1]], words: []});
  const projections = [
    ["adjective_degree_families", {schemaVersion:1, microSkillKey:IRREGULAR_COMPARISON_SKILL, families, canonicalFactsRequired:true}],
    ["teaching_content", {schemaVersion:1, microSkillKey:IRREGULAR_COMPARISON_SKILL, sharedPage:teaching.pages[0], rulePage:teaching.pages[1], reflectionPrompt:COMPARATIVE_REFLECTION_PROMPT}],
    ["teaching_dictionary_closure", {schemaVersion:1, microSkillKey:IRREGULAR_COMPARISON_SKILL, capability:"paired_degree_word_audio", words:families.flatMap(f => f.words), supportingWords:families.flatMap(f => f.supportingWords ?? []), pairedSentences:families.map(f => f.content.pairedSentence)}],
  ] as const;
  const authorities = projections.map(([type, projection]) => ({authority_type:type, authority_key:`irregular-initial:${type}`, schema_version:1, semantic_projection:projection, semantic_fingerprint:fingerprintSnapshotValue(projection)}));
  return {manifest:{schemaVersion:2, releaseKey:"irregular-comparisons-canonical-v1", route:{routeId:"comparative_superlative_word_lab", routeVersion:"v1", activationRouteKey:"comparative_superlative_word_lab:v1", payloadVersion:1}, approvalRefs:[] as string[], microSkills:[{schemaVersion:1, microSkillKey:IRREGULAR_COMPARISON_SKILL, dependencies:authorities.map(a => ({authorityType:a.authority_type, authorityKey:a.authority_key, authoritySchemaVersion:1, semanticFingerprint:a.semantic_fingerprint}))}]}, authorities};
}
