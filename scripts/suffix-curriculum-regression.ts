import { ousBuildTransformation, ousSpellingRule, canonicalOusActivityMeaning } from "../lib/adle/morphology/ous-activity-presentation";
import { ousSpellingReferencesValid } from "../lib/teaching-dictionary-manager/suffix-spelling-reference-facts";
import { lyBuildTransformation, lySpellingRule, canonicalLyActivityMeaning } from "../lib/adle/morphology/ly-activity-presentation";
import { ityBuildTransformation, canonicalItyActivityMeaning } from "../lib/adle/morphology/ity-activity-presentation";
import { alBuildTransformation, canonicalAlActivityMeaning } from "../lib/adle/morphology/al-activity-presentation";
import { yBuildTransformation } from "../lib/adle/morphology/y-activity-presentation";
import { learningItemFromEjection } from "../lib/adle/learning-items";
import { nessActivityMeaning, nessBuildTransformation, nessMeaningFrame } from "../lib/adle/morphology/ness-activity-presentation";
import { canonicalMentActivityMeaning, mentActivityMeaning, mentBuildTransformation, mentMeaningFrame } from "../lib/adle/morphology/ment-activity-presentation";
import { canonicalFulLessActivityMeaning, fulLessBuildTransformation } from "../lib/adle/morphology/ful-less-activity-presentation";
import { hasPublishedSuffixSenseBinding } from "../lib/teaching-dictionary-manager/published-suffix-runtime-facts";
import { evaluateLessonCandidate } from "../lib/teaching-dictionary-manager/lesson-candidate";
import { dynamicAffixRuntime } from "../lib/adle/morphology/dynamic-affix-runtime";
import { isIntroductionScreen } from "../lib/adle/morphology/payload";
import { resolveMorphologyTeachingPages } from "../lib/adle/morphology/morphology-teaching-pages";
import { suffixTeachingPresentation } from "../lib/adle/morphology/suffix-teaching-presentation";
import assert from "node:assert/strict";
import { SUFFIX_CURRICULUM, SUFFIX_CURRICULUM_VERSION, SUFFIX_SKILL_SUCCESSORS, suffixSkillForNewWork, mergedSuffixCausalSkills } from "../lib/adle/morphology/suffix-curriculum";
import { mergeSuffixAuthorityInputs } from "../lib/adle/word-skill-relationships/suffix-skill-merge";
import { mergeSuffixLevelInputs } from "../lib/adle/morphology/suffix-skill-levels";
import { suffixTeachingPattern } from "../lib/adle/morphology/suffix-teaching-pattern";
import { computeSkillProficiency } from "../lib/adle/micro-skill-proficiency";
import { PROFICIENCY_POLICY_V1 } from "../lib/adle/proficiency-policy";
import { compileDynamicAffixWordLabDecision } from "../lib/adle/morphology/dynamic-affix-compiler-rollout";
import type { DynamicAffixProfile, DynamicAffixWord } from "../lib/adle/morphology/affix-word-lab";
import type { CanonicalPart } from "../lib/teaching-dictionary-manager/canonical-morphology";
import type { WordSupportFact, WordBandingFact } from "../lib/adle/dictionary-eligibility";
import type { RawWordSkillRelationshipFact } from "../lib/adle/word-skill-relationships/contracts";

const originalFlag = process.env.ADLE_SUFFIX_CURRICULUM_V2;
try {
  delete process.env.ADLE_SUFFIX_CURRICULUM_V2;
  assert.equal(suffixSkillForNewWork("D4_MOR_SUFFIXES_TION"), "D4_MOR_SUFFIXES_TION");
  process.env.ADLE_SUFFIX_CURRICULUM_V2 = "enabled";
  const selectedMeaning = { skillSenseIds: { D4_MOR_SUFFIXES_MENT: "selected" },
    senseSet: { pronunciations: [], senses: [
      { id: "older", definition: "Older separately reviewed meaning", partOfSpeech: "noun" as const },
      { id: "selected", definition: "Owner-selected meaning", partOfSpeech: "noun" as const },
    ] } };
  assert(hasPublishedSuffixSenseBinding(selectedMeaning, "D4_MOR_SUFFIXES_MENT", [{ sense_id: "older" }, { sense_id: "selected" }]));
  assert(!hasPublishedSuffixSenseBinding(selectedMeaning, "D4_MOR_SUFFIXES_MENT", [{ sense_id: "older" }]));
  assert(!hasPublishedSuffixSenseBinding({ ...selectedMeaning, skillSenseIds: {} }, "D4_MOR_SUFFIXES_MENT", [{ sense_id: "older" }]));
  assert(!hasPublishedSuffixSenseBinding({ ...selectedMeaning, senseSet: { pronunciations: [], senses: [] } }, "D4_MOR_SUFFIXES_MENT", [{ sense_id: "selected" }]));
  assert.equal(SUFFIX_CURRICULUM.length, 15);
  assert.deepEqual(SUFFIX_CURRICULUM.find(skill => skill.key === "D4_MOR_SUFFIXES_ANT_ENT")?.forms, ["ant", "ent"]);
  for (const [old, current] of Object.entries(SUFFIX_SKILL_SUCCESSORS)) assert.equal(suffixSkillForNewWork(old), current);
  assert.equal(suffixSkillForNewWork("D4_SYL_FINAL_STABLE_SYLLABLES_CIAL"), "D4_SYL_FINAL_STABLE_SYLLABLES_CIAL");
  assert.deepEqual(mergedSuffixCausalSkills(["D4_MOR_SUFFIXES_TION", "D4_MOR_SUFFIXES_SION", "D4_MOR_SUFFIXES_ION_NOUNS"]), ["D4_MOR_SUFFIXES_ION_NOUNS"]);
  const fact = (skill: string, id: string): RawWordSkillRelationshipFact => ({
    sourceAuthority: "approved_generic_support", provenanceId: id, sourceAuthorityVersion: "reviewed-v1",
    canonicalWordId: "word", microSkillKey: skill, relationshipRole: "demonstrates", sourceState: "active",
    exactPairApproval: "approved", reviewState: "approved", releaseState: "not_applicable", provenanceMetadata: {},
  });
  const facts = [fact("D4_MOR_SUFFIXES_TION", "old-tion"), fact("D4_MOR_SUFFIXES_SION", "old-sion")];
  const merged = mergeSuffixAuthorityInputs(facts, [
    { id: "old-veto", canonicalWordId: "word", microSkillKey: "D4_MOR_SUFFIXES_SION", action: "deassign" },
    { id: "restore", canonicalWordId: "word", microSkillKey: "D4_MOR_SUFFIXES_ION_NOUNS", action: "restore" },
  ]);
  assert(merged.facts.every(row => row.microSkillKey === "D4_MOR_SUFFIXES_ION_NOUNS"));
  assert.equal(merged.facts[0].provenanceMetadata.originalMicroSkillKey, "D4_MOR_SUFFIXES_TION");
  assert.equal(facts[0].microSkillKey, "D4_MOR_SUFFIXES_TION", "source evidence is immutable");
  assert.equal(merged.decisions.length, 1);
  assert.equal(merged.decisions[0].action, "deassign", "old exclusion cannot be lost through a merge");
  const restored = mergeSuffixAuthorityInputs([], [
    { id: "old-veto", canonicalWordId: "word", microSkillKey: "D4_MOR_SUFFIXES_SION", action: "deassign", sequenceNumber: 5 },
    { id: "explicit-new-restore", canonicalWordId: "word", microSkillKey: "D4_MOR_SUFFIXES_ION_NOUNS", action: "restore", sequenceNumber: 6 },
  ]);
  assert.equal(restored.decisions[0].action, "restore", "A later explicit successor reassignment must resolve the inherited veto");
  const oldEjection = { childId: "fixture", canonicalWordId: "word", microSkillKey: "D4_MOR_SUFFIXES_SION", ejectedOn: "2026-12-05", ejectionSourceRef: "historical-review", attemptText: null };
  const reentry = learningItemFromEjection(oldEjection);
  assert.equal(reentry.microSkillKey, "D4_MOR_SUFFIXES_ION_NOUNS");
  assert.equal(reentry.itemStatus, "pending_reteach");
  assert.equal(oldEjection.microSkillKey, "D4_MOR_SUFFIXES_SION", "Historical review source is retained");

  const support = (word: string, skill: string, role: WordSupportFact["supportRole"] = "support_example"): WordSupportFact => ({
    canonicalWordId: word, microSkillKey: skill, supportRole: role, rowStatus: "active", reviewStatus: "approved_for_first_exposure" });
  const version = { bandingVersion: "test", isActive: true, levelCount: 3 };
  const bandings: WordBandingFact[] = ["one", "two", "contrast", "unapproved"].map(id => ({ canonicalWordId: id, bandingVersion: "test", structuralScore: 1, complexityLevel: 1, rowStatus: "active" }));
  const levels = mergeSuffixLevelInputs({ words: bandings.map(row => ({ canonicalWordId: row.canonicalWordId, rowStatus: "active" })), version, bandings, overrides: [{ canonicalWordId: "two", overrideLevel: 2, overrideReason: "Reviewed override", rowStatus: "active" }],
    supports: [support("one", "D4_MOR_SUFFIXES_TION"), support("one", "D4_MOR_SUFFIXES_SION"), support("two", "D4_MOR_SUFFIXES_SION"),
      support("contrast", "D4_MOR_SUFFIXES_TION", "contrast"), { ...support("unapproved", "D4_MOR_SUFFIXES_SION"), reviewStatus: "draft" }],
    allocations: [{ microSkillKey: "D4_MOR_SUFFIXES_TION", complexityLevel: 1, allocation: 900, bandingVersion: "test", rowStatus: "active" }] });
  assert.deepEqual(levels.allocations.filter(row => row.microSkillKey === "D4_MOR_SUFFIXES_ION_NOUNS").map(row => row.allocation), [1, 1, 0]);
  assert.equal(levels.allocations.length, 45, "every new skill has explicit populated/unpopulated levels");
  const report = computeSkillProficiency(PROFICIENCY_POLICY_V1, { childId: "fixture", wordStates: [],
    words: ["one", "two"].map(id => ({ canonicalWordId: id, wordKey: id, normalisedWord: id, displayWord: id,
      rowStatus: "active", reviewStatus: "approved_for_first_exposure", frequencyBand: "medium", ageBand: "middle_primary" })),
    ...levels, bandings, overrides: [], activeBandingVersion: version,
    childBand: { allowedFrequencyBands: ["medium"], allowedAgeBands: ["middle_primary"] } }, "D4_MOR_SUFFIXES_ION_NOUNS");
  assert.equal(report.highestSecureLevel, null, "a merge must not invent mastery");
  assert.equal(report.developingLevel, 1);

  function parts(base: string, surface: string, suffix: string, word: string): CanonicalPart[] {
    return [{ id: "base", kind: "base", sourceText: base, surfaceText: surface, gloss: "Fixture base meaning",
      displayRange: { start: 0, end: surface.length } }, { id: "suffix", kind: "suffix", sourceText: suffix,
      surfaceText: word.slice(surface.length), gloss: "Fixture suffix meaning", displayRange: { start: surface.length, end: word.length } }];
  }
  const ousKey = "D4_MOR_SUFFIXES_OUS_IOUS_EOUS";
  const examples = [["danger", "danger", "dangerous"], ["mystery", "mysteri", "mysterious"],
    ["courage", "courage", "courageous"], ["fame", "fam", "famous"]];
  const words = examples.map(([base, surface, word]): DynamicAffixWord => {
    const canonical = parts(base, surface, "ous", word);
    const pattern = suffixTeachingPattern({ skill: ousKey, word, partOfSpeech: "adjective", parts: canonical });
    assert(pattern);
    assert.equal(canonical[1].sourceText, "ous", "pattern must not replace true morphology");
    const convert = (p: CanonicalPart) => ({ id: p.id, role: p.kind, sourceText: p.sourceText, text: p.surfaceText,
      gloss: p.gloss, start: p.displayRange.start, end: p.displayRange.end });
    return { canonicalWordId: word, displayWord: word, audioText: `We wrote ${word} today.`,
      semanticBaseText: base, semanticBaseKind: "base", teachingBaseText: pattern.parts[0].surfaceText,
      baseMeaning: "Fixture base meaning", derivedMeaning: "Fixture adjective meaning", effect: "formation", affixVariant: pattern.form,
      parts: pattern.parts.map(convert), joins: pattern.joins, splitPoints: [pattern.parts[1].displayRange.start],
      dictationSentence: `We wrote ${word} today.`, dictationTargetTokenIndex: 2, approvedTransfer: true,
      trueMorphology: { parts: canonical.map(convert), joins: [{ afterPartId: "base", beforePartId: "suffix", joinType: "none" }],
        transformations: canonical.filter(p => p.sourceText !== p.surfaceText).map(p => ({ type: "base_spelling_change", sourcePartId: p.id, sourceText: p.sourceText, surfaceText: p.surfaceText, explanation: "Synthetic fixture spelling change." })), notes: "Synthetic fixture", provenance: { source: "test", status: "reviewed" } },
      governance: { memberId: word, memberSourceRowHash: "fixture", dictionaryWordSourceRowHash: "fixture", dictationId: word, dictationSourceRowHash: "fixture" } };
  });
  assert.deepEqual(new Set(words.map(word => word.affixVariant)), new Set(["ous"]), "Reviewed -ous parts keep the e or change y to i; spelling endings do not replace those parts");
  const profile: DynamicAffixProfile = { microSkillKey: ousKey, position: "after", productionEnabled: true,
    affixLabel: "-ous/-ious/-eous", affixText: "ous/ious/eous", affixMeaning: "Fixture adjective formation",
    meaningBins: [{ id: "formation", label: "Formation", description: "Fixture" }], includeMeaningSort: false,
    wordsByCanonicalId: new Map(words.map(word => [word.canonicalWordId, word])),
    choices: ["ous", "ious", "eous"].map(text => ({ text, label: `-${text}`, outcome: null, meaning: null, status: "target" })),
    introduction: { title: "Fixture", paragraphs: ["Fixture"], spellingRules: [], curriculumVersion: SUFFIX_CURRICULUM_VERSION,
      examples: words.map(word => ({ affix: word.affixVariant, base: word.semanticBaseText, word: word.displayWord, meaning: word.derivedMeaning,
        wordSum: word.trueMorphology.parts.map(part => part.sourceText).join(" + ") + " → " + word.displayWord })) },
    reflection: { promptKey: "fixture", promptText: "Fixture reflection" },
    governance: { profileId: "fixture", importBatchId: "fixture", sourceRowHash: "fixture" } };
  const selection = { profile, authenticTargets: words.map(word => ({ learningItemId: word.canonicalWordId,
    childId: "fixture", canonicalWordId: word.canonicalWordId, microSkillKey: ousKey, itemStatus: "pending" as const,
    sourceKind: "verified_misspelling" as const, sourceRef: "fixture", sourceAttemptText: null,
    reteachPriority: false, ejectedOn: null, intakeOn: "2026-12-05", rowStatus: "active" as const })), transfers: [] };
  const compiled = compileDynamicAffixWordLabDecision(selection, { mode: "shared_authoritative" });
  assert(compiled.ok, JSON.stringify(compiled));
  assert.equal(compiled.payload.activities.guided.splitCanonicalWordIds.length, 2);
  assert.equal(compiled.payload.activities.guided.builds.length, 4);
  const runtime = dynamicAffixRuntime(compiled.payload);
  assert(runtime);
  const happy = { ...runtime.words.lesson[0], displayWord: "happiness", semanticBaseText: "happy", teachingBaseText: "happi",
    parts: [{ id: "base", role: "base" as const, sourceText: "happy", text: "happi", start: 0, end: 5 },
      { id: "suffix", role: "suffix" as const, sourceText: "ness", text: "ness", start: 5, end: 9 }] };
  assert.deepEqual(nessBuildTransformation(happy), { base: "happy", stem: "happi", ending: "ness", result: "happiness",
    explanation: "Change the final y to i before adding -ness." });
  assert.equal(nessBuildTransformation({ ...happy, displayWord: "happyness" }), null);
  assert.equal(nessBuildTransformation({ ...happy, parts: [] }), null);
  assert.equal(nessBuildTransformation({ ...happy, semanticBaseText: "kind", teachingBaseText: "kind", displayWord: "kindness" }), null);
  assert.equal(nessMeaningFrame("kind"), "The state or quality of being kind.");
  assert.equal(nessActivityMeaning("Caring and helpful towards others."), "Being Caring and helpful towards others.");
  assert.equal(nessActivityMeaning("Having very little light."), "Being Having very little light.");
  const icy = { ...happy, displayWord: "icy", semanticBaseText: "ice", teachingBaseText: "ic",
    parts: [{ id: "base", role: "base" as const, sourceText: "ice", text: "ic", start: 0, end: 2 },
      { id: "suffix", role: "suffix" as const, sourceText: "y", text: "y", start: 2, end: 3 }] };
  assert.equal(yBuildTransformation(icy)?.base, "ice");
  assert.equal(yBuildTransformation(icy)?.explanation, "Drop the final e before adding -y.");
  assert.equal(yBuildTransformation({ ...icy, parts: [] }), null);
  const natural = { ...icy, displayWord: "natural", semanticBaseText: "nature", teachingBaseText: "natur",
    parts: [{ ...icy.parts[0], sourceText: "nature", text: "natur" }, { ...icy.parts[1], sourceText: "al", text: "al", role: "suffix" as const }] };
  assert.equal(alBuildTransformation(natural)?.base, "nature");
  assert.equal(alBuildTransformation(natural)?.explanation, "Drop the final e before adding -al.");
  assert.equal(alBuildTransformation({ ...natural, parts: [] }), null);
  assert.equal(alBuildTransformation({ ...natural, displayWord: "natureal" }), null);
  assert.equal(alBuildTransformation({ ...natural, semanticBaseText: "natur" }), null);
  assert.equal(canonicalAlActivityMeaning({ ...natural, baseMeaning: "nature: The world around us.", parts: natural.parts.map(p => p.role === "suffix" ? { ...p, gloss: "to do with" } : p) }), "To do with the world around us.");
  assert.equal(canonicalAlActivityMeaning({ ...natural, parts: [] }), null);
  const activityParts: CanonicalPart[] = [
    { id: "act", kind: "base", sourceText: "act", surfaceText: "act", gloss: "Do something.", displayRange: { start: 0, end: 3 } },
    { id: "ive", kind: "suffix", sourceText: "ive", surfaceText: "iv", gloss: "Causing to", displayRange: { start: 3, end: 5 } },
    { id: "ity", kind: "suffix", sourceText: "ity", surfaceText: "ity", gloss: "the state or quality of being", displayRange: { start: 5, end: 8 } },
  ];
  const activityBefore = JSON.stringify(activityParts);
  const activityCut = suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_ITY", word: "activity", partOfSpeech: "noun", parts: activityParts,
    adjectiveBase: { text: "active", meaning: "Doing things or moving around." } });
  assert.equal(activityCut?.parts[0].sourceText, "active");
  assert.equal(activityCut?.parts[0].gloss, "Doing things or moving around.");
  assert.equal(JSON.stringify(activityParts), activityBefore);
  const purity = { ...icy, displayWord: "purity", semanticBaseText: "pure", teachingBaseText: "pur",
    parts: [{ ...icy.parts[0], sourceText: "pure", text: "pur" }, { ...icy.parts[1], sourceText: "ity", text: "ity", role: "suffix" as const, gloss: "the state or quality of being" }] };
  assert.equal(ityBuildTransformation(purity)?.explanation, "Drop the final e before adding -ity.");
  const reliability = { ...purity, displayWord: "reliability", semanticBaseText: "reliable", teachingBaseText: "reliabil",
    parts: [{ ...purity.parts[0], sourceText: "reliable", text: "reliabil" }, purity.parts[1]] };
  assert(ityBuildTransformation(reliability)?.explanation.includes("le to il"));
  assert.equal(ityBuildTransformation({ ...reliability, displayWord: "reliableity" }), null);
  assert.equal(ityBuildTransformation({ ...reliability, parts: [] }), null);
  assert.equal(canonicalItyActivityMeaning({ ...purity, baseMeaning: "pure: Free from anything mixed in." }), "Being free from anything mixed in.");
  assert.equal(canonicalItyActivityMeaning({ ...purity, parts: [] }), null);
  const gently = { ...icy, displayWord: "gently", semanticBaseText: "gentle", teachingBaseText: "gent", affixText: "ly",
    parts: [{ ...icy.parts[0], sourceText: "gentle", text: "gent" }, { ...icy.parts[1], sourceText: "ly", text: "ly", role: "suffix" as const, gloss: "in a particular way" }] };
  assert(lyBuildTransformation(gently)?.explanation.includes("Change final -le to -ly"));
  assert.equal(lyBuildTransformation({ ...gently, parts: [] }), null);
  const happily = { ...gently, displayWord: "happily", semanticBaseText: "happy", teachingBaseText: "happi", parts: [{ ...gently.parts[0], sourceText: "happy", text: "happi" }, gently.parts[1]] };
  assert.equal(lyBuildTransformation(happily)?.explanation, "Change the final y to i before adding -ly.");
  const automatically = { ...gently, displayWord: "automatically", semanticBaseText: "automatic", teachingBaseText: "automatic", affixText: "ally",
    parts: [{ ...gently.parts[0], sourceText: "automatic", text: "automatic" }, { ...gently.parts[1], sourceText: "ly", text: "ally" }] };
  assert.equal(lyBuildTransformation(automatically)?.ending, "ally");
  assert.equal(canonicalLyActivityMeaning(automatically), "In an automatic way.");
  assert.equal(canonicalLyActivityMeaning({ ...automatically, parts: automatically.parts.map(p => ({ ...p, gloss: "forming an adverb" })) }), null);
  assert.equal(lySpellingRule({ ...gently, displayWord: "safely", semanticBaseText: "safe", teachingBaseText: "safe" }), "Keep the final silent e and add -ly.");
  const finalParts: CanonicalPart[] = [{ id: "final", kind: "base", sourceText: "final", surfaceText: "final", gloss: "Last.", displayRange: { start: 0, end: 5 } },
    { id: "ly", kind: "suffix", sourceText: "ly", surfaceText: "ly", gloss: "in a particular way", displayRange: { start: 5, end: 7 } }];
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_LY_ALLY", word: "finally", partOfSpeech: "adverb", parts: finalParts })?.form, "ly");
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_LY_ALLY", word: "finally", partOfSpeech: "adverb", parts: finalParts })?.parts[0].surfaceText, "final");
  const courageous = { ...gently, displayWord: "courageous", semanticBaseText: "courage", teachingBaseText: "courage", affixText: "ous", baseMeaning: "Bravery.",
    parts: [{ ...gently.parts[0], sourceText: "courage", text: "courage" }, { ...gently.parts[1], sourceText: "ous", text: "ous", gloss: "full of" }] };
  assert.equal(ousBuildTransformation(courageous), null, "Keep the e; do not model courage as courag + eous");
  assert.equal(ousSpellingRule(courageous), "Keep the final e to preserve the soft g sound, then add -ous.");
  assert.equal(canonicalOusActivityMeaning(courageous), "Full of bravery.");
  const mysterious = { ...courageous, displayWord: "mysterious", semanticBaseText: "mystery", teachingBaseText: "mysteri", parts: [{ ...courageous.parts[0], sourceText: "mystery", text: "mysteri" }, courageous.parts[1]] };
  assert.equal(ousBuildTransformation(mysterious)?.stem, "mysteri");
  assert.equal(ousBuildTransformation({ ...mysterious, parts: [] }), null);
  const humorous = { ...courageous, displayWord: "humorous", semanticBaseText: "humour", teachingBaseText: "humor", parts: [{ ...courageous.parts[0], sourceText: "humour", text: "humor" }, courageous.parts[1]] };
  assert.equal(ousBuildTransformation(humorous)?.explanation, "Change -our to -or before adding -ous.");
  const ousParts = (base: string, stem: string): CanonicalPart[] => [{ id: "base", kind: "base", sourceText: base, surfaceText: stem, gloss: "Reviewed noun", displayRange: { start: 0, end: stem.length } },
    { id: "suffix", kind: "suffix", sourceText: "ous", surfaceText: "ous", gloss: "full of", displayRange: { start: stem.length, end: stem.length + 3 } }];
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_OUS_IOUS_EOUS", word: "courageous", partOfSpeech: "adjective", parts: ousParts("courage", "courage") })?.parts[0].surfaceText, "courage");
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_OUS_IOUS_EOUS", word: "mysterious", partOfSpeech: "adjective", parts: ousParts("mystery", "mysteri") })?.form, "ous");
  const opaqueParts: CanonicalPart[] = [{ ...finalParts[0], sourceText: "curious", surfaceText: "curious" }];
  const opaqueBefore = structuredClone(opaqueParts);
  const opaquePattern = suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_OUS_IOUS_EOUS", word: "curious", partOfSpeech: "adjective", parts: opaqueParts });
  assert.equal(opaquePattern?.endingOnly, true, "Approved Meaning Match words retain an ending-only spelling view");
  assert.equal(opaquePattern?.form, "ious");
  assert.deepEqual(opaqueParts, opaqueBefore, "A spelling-ending view must not rewrite canonical whole-word parts");
  assert(!ousSpellingReferencesValid(undefined));
  assert(ousSpellingReferencesValid(["curious", "gorgeous"].map(word => ({ wordId: word, senseId: "selected", displayWord: word, definition: "Reviewed meaning" }))));
  const sunny = { ...icy, displayWord: "sunny", semanticBaseText: "sun", teachingBaseText: "sunn",
    parts: [{ id: "base", role: "base" as const, sourceText: "sun", text: "sunn", start: 0, end: 4 },
      { id: "suffix", role: "suffix" as const, sourceText: "y", text: "y", start: 4, end: 5 }] };
  assert.equal(yBuildTransformation(sunny)?.explanation, "Double the final n before adding -y.");
  assert.equal(yBuildTransformation({ ...sunny, teachingBaseText: "sunnn" }), null);
  const argument = { ...happy, displayWord: "argument", semanticBaseText: "argue", teachingBaseText: "argu",
    parts: [{ id: "base", role: "base" as const, sourceText: "argue", text: "argu", start: 0, end: 4 },
      { id: "suffix", role: "suffix" as const, sourceText: "ment", text: "ment", start: 4, end: 8 }] };
  assert.equal(mentBuildTransformation(argument)?.base, "argue");
  assert.equal(mentBuildTransformation(argument)?.stem, "argu");
  assert.equal(mentBuildTransformation(argument)?.explanation, "Drop the final e before adding -ment.");
  assert.equal(mentBuildTransformation({ ...argument, displayWord: "arguement" }), null);
  assert.equal(mentBuildTransformation({ ...argument, parts: [] }), null);
  const merriment = { ...argument, displayWord: "merriment", semanticBaseText: "merry", teachingBaseText: "merri",
    parts: [{ id: "base", role: "base" as const, sourceText: "merry", text: "merri", start: 0, end: 5 },
      { id: "suffix", role: "suffix" as const, sourceText: "ment", text: "ment", start: 5, end: 9 }] };
  assert.equal(mentBuildTransformation(merriment)?.explanation, "Change the final y to i before adding -ment.");
  assert.equal(mentActivityMeaning("moving"), "The act, process or result of moving");
  assert.equal(mentActivityMeaning("To disagree with someone."), "The act, process or result of disagreeing with someone.");
  assert.equal(mentActivityMeaning("To share an opinion or say yes to a plan."), "The act, process or result of sharing an opinion or saying yes to a plan.");
  assert.equal(mentMeaningFrame("To disagree with someone."), "The act, process or result of To disagree with someone.", "Issued runtime frame must remain immutable");
  const beauty = { ...happy, displayWord: "beautiful", semanticBaseText: "beauty", teachingBaseText: "beauti", baseMeaning: "The quality of being lovely or pleasing.",
    parts: [{ id: "base", role: "base" as const, sourceText: "beauty", text: "beauti", start: 0, end: 6 },
      { id: "suffix", role: "suffix" as const, sourceText: "ful", text: "ful", gloss: "full of or having", start: 6, end: 9 }] };
  assert.equal(canonicalFulLessActivityMeaning(beauty), "Full of or having the quality of being lovely or pleasing.");
  assert.equal(canonicalFulLessActivityMeaning({ ...beauty, baseMeaning: "To help someone." }), null, "Do not silently change a reviewed verb sense into a noun");
  assert.deepEqual(fulLessBuildTransformation(beauty), { base: "beauty", stem: "beauti", ending: "ful", result: "beautiful", explanation: "Change the final y to i before adding -ful." });
  assert.equal(fulLessBuildTransformation({ ...beauty, parts: [] }), null);
  const pity = { ...beauty, displayWord: "pitiless", semanticBaseText: "pity", teachingBaseText: "piti", baseMeaning: "Sympathy for someone who is suffering.",
    parts: [{ id: "base", role: "base" as const, sourceText: "pity", text: "piti", start: 0, end: 4 },
      { id: "suffix", role: "suffix" as const, sourceText: "less", text: "less", gloss: "without or not having", start: 4, end: 8 }] };
  assert.equal(canonicalFulLessActivityMeaning(pity), "Without or not having sympathy for someone who is suffering.");
  assert.equal(fulLessBuildTransformation(pity)?.ending, "less");
  for (const frame of ["The act of", "The process of", "The result of"]) {
    const canonical = { ...happy, displayWord: "movement", semanticBaseText: "move", baseMeaning: "To change position.",
      parts: [{ id: "suffix", role: "suffix" as const, text: "ment", sourceText: "ment", gloss: frame, start: 4, end: 8 }] };
    assert.equal(canonicalMentActivityMeaning(canonical), `${frame} changing position.`);
    assert.equal(canonicalMentActivityMeaning({ ...canonical, baseMeaning: "To say or write something clearly." }), `${frame} saying or writing something clearly.`);
    assert.equal(canonical.parts[0].gloss, frame, "Do not rewrite the approved suffix definition");
    assert.equal(canonicalMentActivityMeaning({ ...canonical, parts: [] }), null);
    assert.equal(canonicalMentActivityMeaning({ ...canonical, baseMeaning: "To invent an unreviewed verb frame." }), null,
      "Unsupported grammatical framing must retain the approved whole-word meaning");
    assert.equal(canonicalMentActivityMeaning({ ...canonical, parts: [...canonical.parts, ...canonical.parts] }), null,
      "An ambiguous suffix must not supply an invented meaning");
  }
  assert.equal(runtime.activities.find(activity => activity.id === "discover")?.affixTerm, "ending");
  assert.equal(runtime.activities.find(activity => activity.id === "reflection")?.promptText, profile.reflection.promptText);
  const screens = runtime.activities.find(activity => activity.id === "introduction")?.introScreens;
  assert.equal(screens?.[1].wordCards?.[1].base, "mystery + ous", "Intro must show actual source parts, not mystery + ious");
  assert.equal(runtime.words.lesson.find(word => word.displayWord === "mysterious")?.canonicalWordSum,
    "mystery + ous → mysterious", "Build feedback must retain actual parts rather than the ending cut");
  // Rule examples survive shared compilation into a separate teaching page;
  // historical snapshots without the optional field retain their two pages.
  assert.equal(screens?.length, 2);
  const withRules = { ...profile, introduction: { ...profile.introduction,
    spellingRules: ["Check the reviewed spelling change."], ruleExamples: [profile.introduction.examples[1]] } };
  const ruleCompiled = compileDynamicAffixWordLabDecision({ ...selection, profile: withRules }, { mode: "shared_authoritative" });
  assert(ruleCompiled.ok);
  const ruleScreens = dynamicAffixRuntime(ruleCompiled.payload)?.activities.find(activity => activity.id === "introduction")?.introScreens;
  assert.equal(ruleScreens?.length, 3);
  assert.equal(ruleScreens?.[2].title, "Learn the spelling rules");
  assert.equal(ruleScreens?.[2].wordCards?.[0].base, "mystery + ous");
  assert(!ruleScreens?.[1].paragraphs.includes("Check the reviewed spelling change."));
  const grouped = compileDynamicAffixWordLabDecision({ ...selection, profile: { ...withRules,
    introduction: { ...withRules.introduction, discoveryTitle: "Discover the suffix",
      examples: [{ ...profile.introduction.examples[1], teachingNote: "Owner-authored teaching explanation." }],
      discoveryClosing: ["Notice the change."],
      ruleGroups: [{ heading: "Rule 1", paragraphs: ["Check the base."],
        examples: [profile.introduction.examples[1]], afterParagraphs: ["Remember the spelling."] }],
      ruleClosing: ["Ready for your challenges?"],
    } } }, { mode: "shared_authoritative" });
  assert(grouped.ok);
  const groupedRuntime = dynamicAffixRuntime(grouped.payload);
  const groupedScreens = groupedRuntime?.activities.find(activity => activity.id === "introduction")?.introScreens;
  assert.deepEqual(groupedScreens?.[0], screens?.[0], "What is a suffix must remain unchanged");
  assert.equal(groupedScreens?.[1].title, "Discover the suffix");
  assert.equal(groupedScreens?.[1].wordCards?.[0].meaning, "Owner-authored teaching explanation.");
  assert.equal(grouped.payload.activities.introduction.examples[0].meaning, profile.introduction.examples[1].meaning,
    "Lesson explanation must not replace the canonical definition");
  assert.deepEqual(groupedScreens?.[2].sections?.[0].comparison?.rows, [["mystery", "mysterious"]]);
  assert.equal(groupedScreens?.length, 3, "Meet the words follows as page 4");
  assert(groupedRuntime);
  const tabular = structuredClone(groupedRuntime);
  const tableScreen = tabular.activities.find(activity => activity.type === "introduction")!.introScreens![1];
  tableScreen.sections = [{ paragraphs: [], comparison: { columns: ["Verb", "Noun", "Meaning"], rows: [["enjoy", "enjoyment", "Reviewed lesson note."]] } }];
  assert(isIntroductionScreen(tableScreen), "Three-column teaching tables must validate");
  tableScreen.sections[0].comparison!.rows[0].pop();
  assert.equal(isIntroductionScreen(tableScreen), false, "Do not accept incomplete teaching-table rows");
  const teaching = resolveMorphologyTeachingPages(groupedRuntime);
  teaching.pages[1].title = "Discover the suffix -ness";
  const frozenTeaching = JSON.stringify(teaching);
  const display = suffixTeachingPresentation("D4_MOR_SUFFIXES_NESS", teaching);
  assert.equal(display.pages[1].suffixTeachingLayout, "discovery");
  assert.equal(display.pages[2].suffixTeachingLayout, "rules");
  assert.equal(JSON.stringify(teaching), frozenTeaching, "Display layout must not alter immutable teaching or trigger saved-lesson parity failures");
  assert.equal(suffixTeachingPresentation("D4_MOR_SUFFIXES_MENT", teaching), teaching);
  const fulLessTeaching = { ...teaching, pages: [teaching.pages[0], { ...teaching.pages[1], title: "Discover the suffixes -ful and -less",
    paragraphs: ["Reviewed suffix teaching.", "-ful: Full of / Having", "-less: Without / Lacking"],
    examples: ["ful", "less"].flatMap(suffix => ["hope", "care", "power"].map(base => ({ text: `${base} + ${suffix} → ${base}${suffix}`, explanation: "Reviewed teaching example." }))) },
    { ...teaching.pages[2], sections: [1, 2, 3].map(index => ({ heading: `Rule ${index}: Reviewed rule`, paragraphs: [] })) }] };
  const fulLessBefore = JSON.stringify(fulLessTeaching);
  const paired = suffixTeachingPresentation("D4_MOR_SUFFIXES_FUL_LESS", fulLessTeaching);
  assert.deepEqual(paired.pages[1].suffixExampleGroups?.map(group => [group.heading, group.meaning, group.examples.length]),
    [["-ful", "Full of / Having", 3], ["-less", "Without / Lacking", 3]]);
  assert.deepEqual(paired.pages[1].paragraphs, ["Reviewed suffix teaching."]);
  assert.deepEqual(paired.pages[2].comparisonSuffixes, ["ful", "less"]);
  assert.equal(JSON.stringify(fulLessTeaching), fulLessBefore);
  const mentTable = { ...teaching, pages: [teaching.pages[0], { ...teaching.pages[1], title: "Discover the suffix -ment",
    sections: [{ paragraphs: [], comparison: { columns: ["Verb", "Noun", "Meaning"], rows: [
      ["enjoy", "enjoyment", "The feeling of enjoying something."], ["develop", "development", "The process of growing or improving."],
      ["move", "movement", "The act of moving."], ["agree", "agreement", "The result of agreeing."],
    ] } }, { paragraphs: ["Remember the ending."] }] },
    { ...teaching.pages[2], sections: [1, 2, 3].map(index => ({ heading: `Rule ${index}: Reviewed rule`, paragraphs: [] })) }] };
  const mentBefore = JSON.stringify(mentTable);
  const compactMent = suffixTeachingPresentation("D4_MOR_SUFFIXES_MENT", mentTable);
  assert.equal(compactMent.pages[1].suffixCompact, "discovery");
  assert.equal(compactMent.pages[1].examples.length, 4);
  assert.equal(compactMent.pages[1].examples[2].text, "move + ment → movement");
  assert.deepEqual(compactMent.pages[1].sections, [{ paragraphs: ["Remember the ending."] }]);
  assert.equal(compactMent.pages[2].suffixCompact, "rules");
  const repeatedNote = structuredClone(mentTable);
  repeatedNote.pages[2].sections![0] = { heading: "Rule 1: Just add", paragraphs: [],
    comparison: { columns: ["Base word", "New word", "Spelling change"], rows: [["move", "movement", "The act of moving."]] } };
  assert.deepEqual(suffixTeachingPresentation("D4_MOR_SUFFIXES_MENT", repeatedNote).pages[2].sections![0].comparison,
    { columns: ["Base word", "New word"], rows: [["move", "movement"]] },
    "Introductory meaning notes must not become a spelling-change column in the first two rules");
  assert.equal(JSON.stringify(mentTable), mentBefore, "Compact display must preserve the issued source");
  const olderMent = structuredClone(mentTable);
  olderMent.pages[1].sections![0].comparison!.rows.push(["achieve", "achievement", "An achievement."]);
  assert.equal(suffixTeachingPresentation("D4_MOR_SUFFIXES_MENT", olderMent).pages[1].suffixCompact, undefined,
    "Older five-example lessons keep their table presentation");
  for (const key of ["D4_MOR_SUFFIXES_MENT", "D4_MOR_SUFFIXES_FUL_LESS"]) {
    const source = { ...teaching, pages: [teaching.pages[0], { ...teaching.pages[1],
      paragraphs: ["Reviewed meaning.", "Reviewed first rule.", "Reviewed second rule."] }] };
    const before = JSON.stringify(source);
    const styled = suffixTeachingPresentation(key, source);
    assert.equal(styled.pages.length, 3);
    assert.equal(styled.pages[0], source.pages[0]);
    assert.deepEqual(styled.pages[1].examples, source.pages[1].examples);
    assert.deepEqual(styled.pages[2].sections?.flatMap(section => section.paragraphs), source.pages[1].paragraphs.slice(1));
    assert.equal(styled.meetWords, source.meetWords);
    assert.equal(JSON.stringify(source), before, "Layout must not rewrite frozen content");
  }
  assert.equal(suffixTeachingPresentation("D4_MOR_SUFFIXES_AL", teaching), teaching);
  for (const build of compiled.payload.activities.guided.builds) assert.equal(build.choices.filter(choice => choice.status !== "unsupported").length, 1);
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_AGENT_ER_OR_AR", word: "faster", partOfSpeech: "adjective", parts: parts("fast", "fast", "er", "faster") }), null);
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_ANT_ENT", word: "importance", partOfSpeech: "noun", parts: parts("important", "import", "ance", "importance") }), null);
  const relationalAr = parts("schol", "schol", "ar", "scholar");
  relationalAr[1].gloss = "relating to";
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_AGENT_ER_OR_AR", word: "scholar", partOfSpeech: "noun", parts: relationalAr }), null);
  const agentAr = parts("lie", "li", "er", "liar");
  agentAr[1].gloss = "person who";
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_AGENT_ER_OR_AR", word: "liar", partOfSpeech: "noun", parts: agentAr })?.form, "ar");
  const agentCandidate = evaluateLessonCandidate({ wordId: "liar", displayWord: "liar",
    skillKey: "D4_MOR_SUFFIXES_AGENT_ER_OR_AR", senseId: "agent", senseSet: {
      senses: [{ id: "agent", definition: "A person who tells lies.", partOfSpeech: "noun", pronunciationId: "uk",
        dictationSentence: "A liar spoke.", dictationTargetTokenIndex: 1 }],
      pronunciations: [{ id: "uk", ipa: "/ˈlaɪ.ə/", spokenSyllableCount: 2, stressPattern: "primary-unstressed" }],
    }, morphology: { analysisStatus: "approved", reviewStatus: "approved_for_first_exposure", parts: agentAr,
      joins: [{ afterPartId: "base", beforePartId: "suffix", joinType: "none" }], wordSum: "lie + er → liar" },
    familyLinks: [{ sense_id: "agent", family_key: "lie-family", component_part_id: "base", relationship_kind: "derived" }] });
  assert.equal(agentCandidate.status, "ready", JSON.stringify(agentCandidate));
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_CIAN_PEOPLE", word: "musician", partOfSpeech: "noun", parts: parts("music", "music", "ian", "musician") })?.form, "cian");
  assert.equal(suffixTeachingPattern({ skill: "D4_MOR_SUFFIXES_ABLY_IBLY", word: "possibly", partOfSpeech: "adverb", parts: parts("possible", "possib", "ly", "possibly") })?.form, "ibly");
  console.log("Suffix curriculum: identity, exclusion, distinct-word levelling, no invented mastery, ending-choice compiler, true morphology and scope checks passed.");
} finally {
  if (originalFlag === undefined) delete process.env.ADLE_SUFFIX_CURRICULUM_V2;
  else process.env.ADLE_SUFFIX_CURRICULUM_V2 = originalFlag;
}
