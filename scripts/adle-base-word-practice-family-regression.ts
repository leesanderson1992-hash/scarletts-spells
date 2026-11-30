import assert from "node:assert/strict";
import { selectBaseWordFamilyLesson, type BaseWordFamilySelectionFacts } from "../lib/adle/base-word-family-selection";
import type { LearningItemFact } from "../lib/adle/learning-items";
import { BASE_WORD_PRACTICE_FAMILY_POLICY } from "../lib/adle/base-word-family-policy";
import { BASE_WORD_FAMILY_PREVIEW_READ_MODEL } from "../lib/adle/morphology/base-word-family-preview-fixture";
import { baseWordFamilyCleaveTargets, compileBaseWordFamilyLessonSnapshot, validateBaseWordFamilyLessonSnapshot } from "../lib/adle/morphology/base-word-family-payload";
import { buildBaseWordFamilyPilotItems } from "../lib/adle/morphology/base-word-family-pilot-plan";
import { resolveBaseWordFamilyPilotRuntime } from "../lib/adle/morphology/base-word-family-pilot-contract";

const skill = "D4_MOR_BASE_WORDS_IDENTIFY_BASE";
const item = (word: string, id = word): LearningItemFact => ({ learningItemId: id, childId: "child", canonicalWordId: word,
  microSkillKey: skill, itemStatus: "pending", sourceKind: "verified_misspelling", sourceRef: `synthetic-proof:${id}`,
  sourceAttemptText: null, reteachPriority: false, ejectedOn: null, intakeOn: "2026-11-01", rowStatus: "active" });
const members = (family: string, words: string[]) => words.map((word, index) => ({ baseFamilyKey: family,
  canonicalWordId: word, memberRole: index === 0 ? "base" as const : "transfer" as const, applicableMicroSkillKeys: [skill],
  assignmentEligible: true, complexityLevel: index === 0 ? 1 : 2, rowStatus: "active" as const,
  reviewStatus: "approved_for_first_exposure" as const, lessonContentEligible: true,
  lessonRegularity: { status: "regular" as const, source: "reviewed", reason: "reviewed_regular_family_member" } }));
const facts = { familyAuthoritySchemaVersion: 2 as const, selectionPolicyVersion: "base_word_regularity_v1" as const,
  allowReviewedPracticeFamily: true, learningItems: [item("playing"), item("unavailable", "held")],
  families: ["play", "hope"].map(baseFamilyKey => ({ baseFamilyKey, microSkillKey: skill,
    rowStatus: "active" as const, reviewStatus: "approved_for_first_exposure" as const })),
  members: [...members("play", ["play", "playing", "player", "played"]), ...members("hope", ["hope", "hopeful", "hopeless"])],
  eligibleFamilyPairs: [["play", "hope"]] as const };

const result = selectBaseWordFamilyLesson("child", skill, facts);
assert.deepEqual(result.skipReasons, [], "one eligible authentic family must use a reviewed practice family instead of getting stuck");
assert.equal(result.slots.length, 6);
assert.equal(new Set(result.slots.map(s => s.canonicalWordId)).size, 6);
assert.equal(result.slots.filter(s => s.assignmentRole === "primary_authentic_target").length, 1);
assert(result.slots.filter(s => s.baseFamilyKey === "hope").every(s => s.learningItemId === null &&
  s.learnerProvenance === "generated_family_practice" && s.assignmentRole === "generated_family_practice"));
assert.deepEqual(result.deferredAuthenticLearningItemIds, ["held"]);
assert.equal(result.guidedFamilySections.find(s => s.baseFamilyKey === "hope")?.authenticTargetWordIds.length, 0);
assert.deepEqual(result, selectBaseWordFamilyLesson("child", skill, structuredClone(facts)), "unchanged inputs produce an identical frozen choice");
const twoReal = selectBaseWordFamilyLesson("child", skill, { ...facts, learningItems: [item("playing"), item("hopeful")] });
assert.equal(twoReal.slots.filter(s => s.assignmentRole === "primary_authentic_target").length, 2, "two real families retain priority");
assert(selectBaseWordFamilyLesson("child", skill, { ...facts, allowReviewedPracticeFamily: false } as BaseWordFamilySelectionFacts).skipReasons.length);
assert(selectBaseWordFamilyLesson("child", skill, { ...facts, learningItems: [] }).skipReasons.length, "practice alone cannot start a lesson");
assert(selectBaseWordFamilyLesson("child", skill, { ...facts, familyAuthoritySchemaVersion: 1 }).skipReasons.length, "historical authorities retain their rules");
assert(selectBaseWordFamilyLesson("child", skill, { ...facts, members: facts.members.map(m => m.baseFamilyKey === "hope" ? { ...m, lessonContentEligible: false } : m) }).skipReasons.length);
assert(selectBaseWordFamilyLesson("child", skill, { ...facts, members: facts.members.map(m => m.baseFamilyKey === "hope" ? { ...m, complexityLevel: 5 } : m) }).skipReasons.length);
assert(selectBaseWordFamilyLesson("child", skill, { ...facts, excludedCanonicalWordIds: new Set(["hopeful", "hopeless"]) }).skipReasons.length);
assert(selectBaseWordFamilyLesson("child", skill, { ...facts, eligibleFamilyPairs: [] }).skipReasons.length);

const model = structuredClone(BASE_WORD_FAMILY_PREVIEW_READ_MODEL);
model.familySelectionPolicyVersion = BASE_WORD_PRACTICE_FAMILY_POLICY;
model.authenticTargets = model.authenticTargets.slice(0, 1);
model.familySections[1].authenticTargetWordIds = [];
model.independentSlots = model.independentSlots.map((slot, index) => ({ ...slot,
  provenance: index === 0 ? "authentic_target" : "transfer",
  assignmentRole: index === 0 ? "primary_authentic_target" : "generated_family_practice",
  learnerProvenance: index === 0 ? "verified_misspelling" : "generated_family_practice",
  learningItemId: index === 0 ? slot.learningItemId : null }));
const payload = compileBaseWordFamilyLessonSnapshot(model);
assert(validateBaseWordFamilyLessonSnapshot(payload));
assert.equal(baseWordFamilyCleaveTargets(payload).length, 2, "practice cleave has an explicit guided target without authentic lineage");
assert.equal(payload.authenticTargets.length, 1);
const items = buildBaseWordFamilyPilotItems({ payload, parentUserId: "parent", childId: "child", planDate: "2026-11-30" });
assert.equal(items.length, 18);
assert(resolveBaseWordFamilyPilotRuntime(true, items.map((item, index) => ({ ...item, id: `item-${index}`,
  sectionKey: String(item.metadata.sectionKey), canonicalWordId: typeof item.metadata.canonicalWordId === "string" ? item.metadata.canonicalWordId : null }))));
assert.equal(validateBaseWordFamilyLessonSnapshot({ ...payload, familySelectionPolicyVersion: undefined }), null, "one target requires the explicit new policy");
assert.equal(validateBaseWordFamilyLessonSnapshot({ ...payload, familySelectionPolicyVersion: "unknown" }), null);
const forged = structuredClone(payload);
forged.independentSlots[1].learningItemId = "invented";
assert.equal(validateBaseWordFamilyLessonSnapshot(forged), null);
const missingPractice = structuredClone(payload);
missingPractice.familySections[1].authenticTargetWordIds = [missingPractice.independentWords[1].canonicalWordId];
assert.equal(validateBaseWordFamilyLessonSnapshot(missingPractice), null);
console.log("Base Word reviewed practice-family selector regression passed");
