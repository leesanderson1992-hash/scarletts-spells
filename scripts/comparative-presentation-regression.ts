import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { canonicalFixtureFamily } from "./helpers/comparative-canonical-fixture";
import { selectDegreeFamilies } from "../lib/adle/inflection/selection";
import { compileComparativeLesson, validateComparativeLesson } from "../lib/adle/inflection/lesson";
import { comparativeDisplayTeaching } from "../lib/adle/inflection/presentation";
import { CanonicalWordFacts } from "../components/adle/activities/shared/canonical-word-facts";
const family = canonicalFixtureFamily("clever"), partner = canonicalFixtureFamily("loud");
const skill = family.microSkillKey;
const selection = selectDegreeFamilies("test", skill, [family, partner], [family.words[1], partner.words[1]].map((word, i) => ({
  childId: "test", learningItemId: `test:${i}`, canonicalWordId: word.canonicalWordId, microSkillKey: skill,
  itemStatus: "pending", sourceKind: "verified_misspelling", sourceRef: "synthetic", sourceAttemptText: null,
  reteachPriority: false, ejectedOn: null, intakeOn: "2026-12-15", rowStatus: "active",
})));
assert(selection.ok);
const lesson = compileComparativeLesson(selection, "presentation");
// Previously issued snapshots may still contain the duplicated text. Rendering must not rewrite them.
lesson.teaching.meetWords.words.forEach((card, i) => { card.detail = `${lesson.words[i].facts!.meaning}\n${lesson.words[i].facts!.parts.map(p => p.gloss).join(" · ")}`; });
const before = JSON.stringify(lesson);
const display = comparativeDisplayTeaching(lesson);
assert.equal(JSON.stringify(lesson), before);
assert(validateComparativeLesson(lesson));
assert(display.pages.every(page => page.centered));
assert.equal(display.meetWords.centered, true);
display.meetWords.words.forEach((card, i) => {
  const facts = lesson.words[i].facts!;
  assert.equal(card.detail, facts.meaning);
  assert.equal(card.wordPartMeanings, undefined);
  assert.deepEqual(card.wordParts ?? [], facts.parts.length > 1 ? facts.parts.map(p => p.surfaceText) : []);
});
const facts = family.words[0].facts!;
const html = renderToStaticMarkup(createElement(CanonicalWordFacts, { word: "clever", facts }));
assert.equal(html.split(facts.meaning).length - 1, 1, "One whole-base meaning appears once");
const big = structuredClone(canonicalFixtureFamily("big").words[0].facts!);
big.meaning = "Having a large size.";
big.parts[0].gloss = "large";
const bigBefore = JSON.stringify(big);
const bigHtml = renderToStaticMarkup(createElement(CanonicalWordFacts, { word: "big", facts: big }));
assert(!bigHtml.includes('aria-label="Parts of big"'), "A complete base must not repeat its gloss when the definition uses different wording");
assert.equal(JSON.stringify(big), bigBefore, "Display filtering preserves the canonical facts");
const deeper = structuredClone(facts);
deeper.parts = [
  { ...facts.parts[0], id: "first", sourceText: "clev", surfaceText: "clev", gloss: "Reviewed first part", displayRange: { start: 0, end: 4 } },
  { ...facts.parts[0], id: "second", sourceText: "er", surfaceText: "er", gloss: "Reviewed second part", displayRange: { start: 4, end: 6 } },
];
const detailed = renderToStaticMarkup(createElement(CanonicalWordFacts, { word: "clever", facts: deeper }));
assert(detailed.includes("Reviewed first part") && detailed.includes("Reviewed second part"), "Distinct canonical parts remain available");
console.log("PASS: one meaning per reading card/base, distinct parts retained, centred shared pages, issued snapshots unchanged.");
