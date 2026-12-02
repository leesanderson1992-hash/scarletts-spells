import assert from "node:assert/strict";
import { selectPartTwoSkill, type SkillSelectionFacts } from "../lib/adle/composer-skill-selection";
import type { LearningItemFact } from "../lib/adle/learning-items";
const skill = "D4_MOR_ROOTS_COMMON_LATIN_ROOTS";
const item: LearningItemFact = { learningItemId: "fixture-item", childId: "fixture-child", canonicalWordId: "fixture-word",
  microSkillKey: skill, itemStatus: "pending", sourceKind: "verified_misspelling", sourceRef: "verified-correction:fixture",
  sourceAttemptText: "transpourt", reteachPriority: false, ejectedOn: null, intakeOn: "2026-11-29", rowStatus: "active" };
const facts: SkillSelectionFacts = { learningItems: [item], skillFamilyKeyBySkill: new Map([[skill, "D4_MOR_ROOTS"]]),
  prerequisiteKeysBySkill: new Map(), frequencyBandByWordId: new Map(), previousLessonFamilyKey: null };
assert.equal(selectPartTwoSkill(facts).microSkillKey, skill, "One authentic Latin target must reach parent generation");
assert.equal(selectPartTwoSkill({ ...facts, learningItems: [] }).microSkillKey, null);
assert.equal(selectPartTwoSkill({ ...facts, learningItems: [{ ...item, sourceKind: "stretch_selection" }] }).microSkillKey, null);
assert.equal(selectPartTwoSkill({ ...facts, learningItems: [0, 1].map(index => ({ ...item,
  learningItemId: `transfer-${index}`, sourceKind: "stretch_selection" })) }).microSkillKey, null);
for (const itemStatus of ["in_lesson", "awaiting_review_outcome"] as const)
  assert.equal(selectPartTwoSkill({ ...facts, learningItems: [{ ...item, itemStatus }] }).microSkillKey, null);
const greek="D4_MOR_ROOTS_COMMON_GREEK_ROOTS";
assert.equal(selectPartTwoSkill({ ...facts, learningItems: [{ ...item, microSkillKey: greek }] }).microSkillKey, greek,
  "The separate Greek route also accepts one authentic target; its published pool supplies approved practice words");
assert.equal(selectPartTwoSkill({ ...facts, learningItems: [{ ...item, microSkillKey: greek,sourceKind:"stretch_selection" }] }).microSkillKey,null);
assert.equal(selectPartTwoSkill({ ...facts, learningItems: [{ ...item, itemStatus: "pending_reteach", reteachPriority: true, ejectedOn: "2026-11-28" }] }).microSkillKey, skill);
console.log("PASS: one authentic Latin or Greek target selects; no target, transfer-only and in-flight work remain blocked.");
