import type { RegularIngTeachingV2 } from "./regular-teaching";
import { fingerprintSnapshotValue } from "../composable-lesson/canonical-fingerprint";
import { validateAdleCurriculumReleaseManifestV2, type AdleCurriculumReleaseManifestV2 } from "../curriculum-release-authority";
import { ED_Y_TO_I_SKILL, ED_DOUBLING_SKILL, ED_DROP_E_SKILL, isEdEndingSkill, ING_MICRO_SKILLS, ING_ROUTE_KEY, ingWordBlockers, type IngDictionaryWordV1,type IngMicroSkill } from "./contracts";
import { reviewedDoublingTeaching } from "./doubling-teaching";
import { compileIngLesson } from "./lesson";

export interface IngReleasePackageV1 {
  schemaVersion: 1;
  activation: "inactive";
  manifest: AdleCurriculumReleaseManifestV2;
  authorities: { authorityKey: string; authorityType: "ing_word_members" | "teaching_content" | "teaching_dictionary_closure"; schemaVersion: 1; semanticProjection: Record<string, unknown>; semanticFingerprint: string }[];
  packageSha256: string;
}

/** Package reviewed facts only. This function cannot publish or activate them. */
export function buildIngReleasePackage(words: readonly IngDictionaryWordV1[], releaseKey: string, approvalRefs: readonly string[], regularTeaching?: RegularIngTeachingV2, teachingPagesVersion?: 3): IngReleasePackageV1 {
  if (!releaseKey.trim() || !approvalRefs.length || approvalRefs.some(ref => !ref.trim())) throw new Error("ing_release_approval_missing");
  if (words.some(word => ingWordBlockers(word).length) || new Set(words.map(word => word.canonicalWordId)).size !== words.length || new Set(words.map(word => word.word)).size !== words.length) throw new Error("ing_release_words_not_reviewed_or_distinct");
  const skills:IngMicroSkill[] = words.some(w=>isEdEndingSkill(w.microSkillKey)) ? [words[0].microSkillKey] : [...ING_MICRO_SKILLS];
  if(words.some(w=>!skills.includes(w.microSkillKey)))throw Error("ending_release_mixed_programmes");
  const authorities: IngReleasePackageV1["authorities"] = [];
  for (const skill of skills) {
    const members = words.filter(word => word.microSkillKey === skill).sort((a, b) => a.word.localeCompare(b.word, "en-GB") || a.canonicalWordId.localeCompare(b.canonicalWordId));
    if (members.length < 6) throw new Error(`ing_release_six_reviewed_words_required:${skill}`);
    const sample = compileIngLesson({ ok: true, words: members.slice(0, 6).map((word, index) => ({ ...word, learningItemId: index === 0 ? "release:sample" : null })),
      queuedTargets: [{ canonicalWordId: members[0].canonicalWordId, learningItemId: "release:sample" }], deferredLearningItemIds: [] }, `release:${skill}`, "reviewed_content", skill === "D4_INF_ING_ENDINGS_REGULAR" ? regularTeaching : undefined, teachingPagesVersion, skill === "D4_INF_ING_ENDINGS_IE_TO_Y" && teachingPagesVersion===3 && members.every(w=>w.facts&&w.baseFacts)?1:undefined, skill==="D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT"&&teachingPagesVersion===3&&members.every(w=>w.facts&&w.baseFacts)?reviewedDoublingTeaching(members):undefined, (skill===ED_DOUBLING_SKILL||skill===ED_Y_TO_I_SKILL)?2:skill===ED_DROP_E_SKILL?1:undefined, skill===ED_Y_TO_I_SKILL?1:undefined);
    const projections = [
      { authorityType: "ing_word_members" as const, semanticProjection: { schemaVersion: 1, microSkillKey: skill, words: members } },
      { authorityType: "teaching_content" as const, semanticProjection: { schemaVersion: 1, microSkillKey: skill, ...(sample.yToIQuestionVersion?{yToIQuestionVersion:sample.yToIQuestionVersion}:{}), ...(sample.sixWordPracticeVersion?{sixWordPracticeVersion:sample.sixWordPracticeVersion}:{}), ...(sample.doublingTeaching?{doublingTeaching:sample.doublingTeaching}:{}), ...(sample.ieToYTeachingVersion ? {ieToYTeachingVersion:sample.ieToYTeachingVersion}:{}), ...(sample.teachingPagesVersion ? { teachingPagesVersion: sample.teachingPagesVersion, additionalRulePages: sample.teaching.pages.slice(2) } : {}), sharedPage: sample.teaching.pages[0], rulePage: sample.teaching.pages[1], ...(sample.regularTeaching ? {regularTeaching: sample.regularTeaching, additionalRulePage: sample.teaching.pages[2]} : {}), reflectionPrompt: sample.reflectionPrompt } },
      { authorityType: "teaching_dictionary_closure" as const, semanticProjection: { schemaVersion: 1, microSkillKey: skill, capability: "single_ing_word_audio", words: members.flatMap(word=>[word,...word.meaningVariants??[]]).map(word => ({ canonicalWordId: word.canonicalWordId, word: word.word, sentence: word.dictationSentence, audioText: word.audioText })) } },
    ];
    for (const projection of projections) authorities.push({ ...projection, schemaVersion: 1, authorityKey: `${releaseKey}:${skill}:${projection.authorityType}`, semanticFingerprint: fingerprintSnapshotValue(projection.semanticProjection) });
  }
  const manifest: AdleCurriculumReleaseManifestV2 = { schemaVersion: 2, releaseKey,
    route: { routeId: "ing_endings_word_lab", routeVersion: "v1", activationRouteKey: ING_ROUTE_KEY, payloadVersion: 1 }, approvalRefs: [...approvalRefs].sort(),
    microSkills: [...skills].sort().map(microSkillKey => ({ microSkillKey, dependencies: authorities.filter(authority => authority.semanticProjection.microSkillKey === microSkillKey)
      .map(authority => ({ authorityKey: authority.authorityKey, authorityType: authority.authorityType, authoritySchemaVersion: authority.schemaVersion as 1, semanticFingerprint: authority.semanticFingerprint })) })) };
  const result = validateAdleCurriculumReleaseManifestV2(manifest);
  if (!result.valid) throw new Error(result.errors.join(","));
  const body = { schemaVersion: 1 as const, activation: "inactive" as const, manifest, authorities };
  return { ...body, packageSha256: fingerprintSnapshotValue(body) };
}
