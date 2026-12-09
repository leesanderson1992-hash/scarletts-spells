/* eslint-disable @typescript-eslint/no-require-imports -- Actual client adapters under a server-action stub. */
const assert = require('node:assert/strict');
const Module = require('node:module');
const originalLoad = Module._load;
Module._load = function(name, ...args) {
  if (name === 'server-only') return {};
  if (name.includes('/learn/week/adle/actions')) return { completeAdleLessonPartAction() {} };
  return originalLoad.call(this, name, ...args);
};
global.React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { morphologyDefinitionBuild, morphologySplitHandleProps } = require('../components/adle/morphology/morphology-guided-lesson');
const { DefinitionWordBuilder } = require('../components/adle/activities/shared/definition-word-builder');
const { splitHandleDisplayParts } = require('../components/adle/activities/shared/split-handle');
const { ousSpellingEnding, morphologyActivitySplitPoints, ousBuildTransformation } = require('../lib/adle/morphology/ous-activity-presentation');
Module._load = originalLoad;
const skill = 'D4_MOR_SUFFIXES_OUS_IOUS_EOUS';
function word(base, stem, result, actualSuffix = 'ous') {
 return { canonicalWordId: result, displayWord: result, semanticBaseText: base, teachingBaseText: stem, baseMeaning: 'Reviewed base meaning.', derivedMeaning: 'Reviewed adjective meaning.', affixPosition: 'after', affixText: actualSuffix,
   canonicalWordSum: `${base} + ${actualSuffix} → ${result}`, splitPoints: [stem.length], parts: [
    { role: 'base', text: stem, sourceText: base, gloss: 'Reviewed base meaning' },
    { role: 'suffix', text: actualSuffix, sourceText: actualSuffix, gloss: 'full of' } ] };
}
const cases = [
 ['space','spaci','spacious','ious','spac'], ['mystery','mysteri','mysterious','ious','myster'],
 ['courage','courage','courageous','eous','courag'], ['danger','danger','dangerous','ous','danger'],
 ['victory','victori','victorious','ious','victor'], ['advantage','advantage','advantageous','eous','advantag'],
 ['venom','venom','venomous','ous','venom'],
];
for (const [base, stem, result, ending, beforeEnding] of cases) {
 const w = word(base, stem, result), before = JSON.stringify(w), selected = ousSpellingEnding(w);
 assert.equal(selected.ending, ending);
 const split = morphologyActivitySplitPoints(skill, w);
 assert.deepEqual(splitHandleDisplayParts(result, split), [beforeEnding, ending], 'Cover Check uses the ending split');
 const cleaver = morphologySplitHandleProps({ microSkillId: skill, word: w, misses: 0, correct: false, muted: true, continueLabel: 'Continue', onMiss() {}, onCorrect() {}, onComplete() {} });
 assert.deepEqual(cleaver.splitPoints, split, 'Cleaver and Cover agree');
 assert(cleaver.correctHeading.includes('-' + ending));
 const activity = { type: 'prefix_choice', affixPosition: 'after', assignmentBindings: ['guided-build-' + result], builds: [{ canonicalWordId: result, baseWord: stem, prefixChoices: ['ous','ious','eous'].map(text => ({ text, label: '-' + text, status: text === 'ous' ? 'target' : 'distractor', outcome: result, meaning: 'Reviewed meaning.' })) }] };
 const payload = { microSkillId: skill, words: { lesson: [w], anchor: w }, activities: [activity] }, frozen = JSON.stringify(payload);
 const model = morphologyDefinitionBuild(payload, activity, 0);
 assert.equal(model.tiles.find(tile => tile.id === model.expectedIds[0]).text, '-' + ending, 'Build accepts the canonical spelling ending');
 assert.deepEqual(model.tiles.map(t => t.text).sort(), ['-eous','-ious','-ous']);
 assert.equal(model.baseWord, base);
 assert.equal(model.wordSum, w.canonicalWordSum, 'Actual morphology is retained');
 const html = renderToStaticMarkup(React.createElement(DefinitionWordBuilder, { ...model, muted: true, onContinue() {} }));
 assert(html.includes(`Choose the spelling ending for the word made from ${base}`));
 assert(!html.includes('fixed-base'), 'Do not concatenate a whole base and overlapping spelling ending');
 const completed = renderToStaticMarkup(React.createElement(DefinitionWordBuilder, { ...model, initialProgress: { placedIds: model.expectedIds, completed: true }, onContinue() {} }));
 assert(completed.includes('Spelling ending in ' + result));
 assert(completed.includes(w.canonicalWordSum));
 if (base === 'courage') { assert.equal(model.baseTransformation, undefined); assert.equal(ousBuildTransformation(w), null); assert(completed.includes('The e is already in courage')); }
 assert.equal(JSON.stringify(w), before);
 assert.equal(JSON.stringify(payload), frozen, 'Do not mutate the published assignment');
 assert.deepEqual(morphologyActivitySplitPoints('D4_MOR_SUFFIXES_NESS', w), w.splitPoints, 'Other lessons retain their own splits');
}
const unrelated = word('couscous','cousc','couscous'); unrelated.parts = [{ role: 'base', sourceText: 'couscous', text: 'couscous' }];
assert.equal(ousSpellingEnding(unrelated), null, 'Matching final letters alone cannot admit an unrelated word');
const broken = word('space','spaci','spacious'); broken.parts[0].text = 'space'; assert.equal(ousSpellingEnding(broken), null);
assert.equal(ousSpellingEnding({ ...word('space','spaci','spacious'), semanticBaseText: undefined }), null);
assert.equal(ousSpellingEnding(word('space','spac','spacious','ious')).ending, 'ious', 'Respect another approved canonical suffix analysis');
const freshWord = word('victory','victori','victorious');
const singleChoice = { type: 'prefix_choice', affixPosition: 'after', assignmentBindings: ['fresh'], builds: [{ canonicalWordId: freshWord.canonicalWordId, baseWord: 'victori', prefixChoices: [{ text: 'ous', label: '-ous', status: 'target', outcome: 'victorious' }] }] };
const freshModel = morphologyDefinitionBuild({ microSkillId: skill, words: { lesson: [freshWord], anchor: freshWord }, activities: [singleChoice] }, singleChoice, 0);
assert.equal(freshModel.tiles.find(t => t.id === freshModel.expectedIds[0]).text, '-ious', 'New eligible words derive the ending without manual per-word choices');
assert.equal(freshModel.tiles.length, 3);
console.log('PASS: canonical spelling endings agree in actual Build/Cleaver/Cover adapters; morphology, other lessons and frozen facts retained.');
