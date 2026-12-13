import assert from "node:assert/strict";
import { selectPartTwoSkill, type SkillSelectionFacts } from "../lib/adle/composer-skill-selection";
import type { LearningItemFact } from "../lib/adle/learning-items";

const item = (skill: string, word = skill, patch: Partial<LearningItemFact> = {}): LearningItemFact => ({
  learningItemId: `item:${word}`, childId: "test-child", canonicalWordId: word,
  microSkillKey: skill, itemStatus: "pending", sourceKind: "verified_misspelling",
  sourceRef: "synthetic-demand-regression", sourceAttemptText: null, reteachPriority: false,
  ejectedOn: null, intakeOn: "2026-12-13", rowStatus: "active", ...patch,
});
const facts = (learningItems: LearningItemFact[], patch: Partial<SkillSelectionFacts> = {}): SkillSelectionFacts => ({
  learningItems, skillFamilyKeyBySkill: new Map(), prerequisiteKeysBySkill: new Map(),
  frequencyBandByWordId: new Map(), previousLessonFamilyKey: null, ...patch,
});
const normal = [item("ordinary", "a"), item("ordinary", "b")];
const lone = item("other", "c", { reteachPriority: true, itemStatus: "pending_reteach", ejectedOn: "2026-12-01" });
const normalFirst = selectPartTwoSkill(facts([...normal, lone]));
assert.equal(normalFirst.microSkillKey, "ordinary", "one-word fallback cannot displace normal demand, even for reteach");
assert.match(normalFirst.audit[0].detail, /no one-word fallback/);
const fallback = selectPartTwoSkill(facts([lone]));
assert.equal(fallback.microSkillKey, "other");
assert.match(fallback.audit[0].detail, /no normal candidate/);
assert.equal(selectPartTwoSkill(facts([])).microSkillKey, null);
for (const itemStatus of ["paused_parent_review", "resolved", "in_lesson", "awaiting_review_outcome"] as const) {
  assert.equal(selectPartTwoSkill(facts([item("other", "c", { itemStatus })])).microSkillKey, null);
}
assert.equal(selectPartTwoSkill(facts([item("other", "c", { rowStatus: "superseded" })])).microSkillKey, null);
assert.equal(selectPartTwoSkill(facts([item("other", "c", { sourceKind: "stretch_selection" })])).microSkillKey, null);
const wise = "D4_MOR_SUFFIXES_WISE";
const wiseSelection = selectPartTwoSkill(facts([item(wise), lone]));
assert.equal(wiseSelection.microSkillKey, wise, "-wise is a normal one-word candidate, so fallback stays closed");
assert.match(wiseSelection.audit[0].detail, /no one-word fallback/);
const homophone = "D4_HOM_FUNCTION_WORD_HOMOPHONES_THERE_THEIR_THEYRE";
assert.equal(selectPartTwoSkill(facts([item(homophone)])).microSkillKey, null,
  "fallback does not waive the governed homophone occurrence threshold");
assert.equal(selectPartTwoSkill(facts([item(homophone)], { homophoneThresholdMetSkillKeys: new Set([homophone]) })).microSkillKey, homophone);
assert.equal(selectPartTwoSkill(facts([item(homophone), item(homophone, "in-review", { itemStatus: "awaiting_review_outcome" })],
  { homophoneThresholdMetSkillKeys: new Set([homophone]) })).microSkillKey, null);
console.log(JSON.stringify({ passed: true, wiseOneWord: true, normalDemandFirst: true,
  emptyDayFallback: true, noFabricatedDemand: true, homophoneOccurrenceRulesPreserved: true }));
