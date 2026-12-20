import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { REGULAR_ING_EXAMPLE_BASES, regularIngTeachingPages, type RegularIngTeachingV2 } from "../lib/adle/ing/regular-teaching";
import { compileIngLesson, validateIngLesson } from "../lib/adle/ing/lesson";
import { initialIngProgress, ingProgressValid } from "../lib/adle/ing/progress";
import { ingActivityDeclarations } from "../lib/adle/ing/snapshot";
import type { IngDictionaryWordV1 } from "../lib/adle/ing/contracts";

const skill = "D4_INF_ING_ENDINGS_REGULAR";
const review: RegularIngTeachingV2 = { version: 2, examples: [] };
for (const base of REGULAR_ING_EXAMPLE_BASES) {
  const meaning = `Synthetic meaning for ${base}`;
  const baseParts = [{ id: "base", kind: "base" as const, sourceText: base, surfaceText: base, gloss: meaning, displayRange: { start: 0, end: base.length } }];
  for (const ending of ["", "ing"]) {
    const word = base + ending;
    review.examples.push({ word, canonicalWordId: randomUUID(), facts: { senseId: `synthetic:${word}`, meaning: ending ? `Synthetic continuing ${base}` : meaning,
      pronunciation: { id: `synthetic-uk:${word}`, ipa: ending ? "/ˈaɪŋ/" : "/ˈa/", spokenSyllableCount: ending ? 2 : 1, stressPattern: ending ? "primary-unstressed" : "primary" },
      spokenDivisions: ending ? `${base}·ing` : base,
      parts: ending ? [...baseParts, { id: "ing", kind: "suffix", sourceText: "ing", surfaceText: "ing", gloss: "doing this action", displayRange: { start: base.length, end: word.length } }] : baseParts,
      joins: ending ? [{ afterPartId: "base", beforePartId: "ing", joinType: "none" }] : [], transformations: [], wordSum: ending ? `${base} + ing → ${word}` : `${base} → ${base}`,
      dictationSentence: `They are ${word}.`, dictationTargetTokenIndex: 2 } });
  }
}
const pages = regularIngTeachingPages(review);
assert.equal(pages.length, 3);
assert.equal(pages[0].baseWordFeature?.kind, "maths_table");
assert.equal(pages[1].baseWordFeature?.kind === "maths_table" && pages[1].baseWordFeature.rows.length, 6);
assert(pages[2].sections?.some(s => s.heading?.includes("two consonant letters")));
assert(pages[2].sections?.some(s => s.heading === "Longer base words"));
assert.throws(() => regularIngTeachingPages({ ...review, examples: review.examples.slice(1) }));
const mismatch = structuredClone(review); mismatch.examples.find(e => e.word === "barking")!.facts.parts[0].gloss = "Wrong base meaning";
assert.throws(() => regularIngTeachingPages(mismatch));
const words: IngDictionaryWordV1[] = ["jump", "help", "read", "look", "play", "carry"].map(base => {
  const w = review.examples.find(e => e.word === base + "ing")!, b = review.examples.find(e => e.word === base)!;
  return { canonicalWordId: w.canonicalWordId, microSkillKey: skill, base, word: w.word, facts: w.facts, baseFacts: b.facts,
    senseId: w.facts.senseId, pronunciationId: w.facts.pronunciation.id, pronunciationIpa: w.facts.pronunciation.ipa,
    meaning: w.facts.meaning, dictationSentence: w.facts.dictationSentence, audioText: w.facts.dictationSentence,
    rowStatus: "active", reviewStatus: "approved_for_first_exposure", reviewerRef: "synthetic", approvalRef: "synthetic", sourceRefs: ["synthetic test only; never publish"] };
});
const selection = { ok: true as const, words: words.map((w, i) => ({ ...w, learningItemId: i === 0 ? "synthetic" : null })), queuedTargets: [{ canonicalWordId: words[0].canonicalWordId, learningItemId: "synthetic" }], deferredLearningItemIds: [] };
const old = compileIngLesson(selection, "synthetic-test"), revised = compileIngLesson(selection, "synthetic-test", "reviewed_content", review);
assert(validateIngLesson(old)); assert(validateIngLesson(revised));
assert.equal(old.teaching.pages.length, 2); assert.equal(revised.teaching.pages.length, 3);
assert(!ingProgressValid({ ...initialIngProgress(old), teachingPageIndex: 3 }, old));
assert(ingProgressValid({ ...initialIngProgress(revised), teachingPageIndex: 3 }, revised));
assert(!ingProgressValid({ ...initialIngProgress(revised), teachingPageIndex: 4 }, revised));
assert.deepEqual(ingActivityDeclarations(old).filter(a => a.activityId !== "teaching-pages"), ingActivityDeclarations(revised).filter(a => a.activityId !== "teaching-pages"));
console.log("PASS: three reviewed reading pages, exact example facts, unchanged activities, legacy snapshots and page-four progress");
