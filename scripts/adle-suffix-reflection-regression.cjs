/* eslint-disable @typescript-eslint/no-require-imports -- CLI test loads the client adapter with a stubbed server action. */
const assert = require('node:assert/strict');
const Module = require('node:module');
const originalLoad = Module._load;
Module._load = function (name, ...args) {
  if (name === 'server-only') return {};
  if (name.includes('/learn/week/adle/actions')) return { completeAdleLessonPartAction() {} };
  return originalLoad.call(this, name, ...args);
};
global.React = require('react');
const { morphologyLessonReflectionModel } = require('../components/adle/morphology/morphology-guided-lesson');
const { LessonReflection } = require('../components/adle/activities/lesson-reflection');
const { renderToStaticMarkup } = require('react-dom/server');
Module._load = originalLoad;
const payload = {
  microSkillId: 'D4_MOR_SUFFIXES_ADJECTIVE_Y',
  words: { lesson: [{ canonicalWordId: 'sunny-fixture', displayWord: 'sunny', affixPosition: 'after', affixText: 'y', parts: [] }] },
  activities: [{ type: 'sentence_dictation', sentences: [{ canonicalWordId: 'sunny-fixture', targetWord: 'sunny', targetTokenIndex: 5, sentence: 'We played outside on a sunny day.' }] }],
};
function reflect(sentence) {
  return morphologyLessonReflectionModel(payload, { controlledAttempts: { 'sunny-fixture': 'sunny' }, sentenceAttempts: { 'sunny-fixture': sentence } });
}
const omitted = reflect('We played outside on a day.');
assert.deepEqual(omitted.mistakes, [{ id: 'sunny-fixture', attempt: '', correctSpelling: 'sunny', kind: 'omission' }]);
const html = renderToStaticMarkup(global.React.createElement(LessonReflection, { mistakes: omitted.mistakes, prompt: omitted.prompt, response: '', onResponseChange() {} }));
assert(html.includes('Missing word'));
assert(html.includes('Not included in your sentence'));
assert(html.includes('Word to include'));
assert(!html.includes('>day<'));
assert.equal(reflect('We played on a sunny day.').mistakes.length, 0, 'A context omission must not shift the target');
assert.equal(reflect('We all played outside on a sunny day.').mistakes.length, 0, 'A context insertion must not shift the target');
const misspelled = reflect('We played outside on a suny day.');
assert.equal(misspelled.mistakes[0].attempt, 'suny');
assert.equal(misspelled.mistakes[0].kind, undefined);
console.log('PASS: actual suffix reflection adapter and shared renderer distinguish omissions, context shifts and spelling mistakes.');

const articleOmitted = reflect('We played outside on sunny day.');
assert.equal(articleOmitted.mistakes.length, 0, 'Missing a must not make sunny incorrect');
assert(articleOmitted.contextRecap.items.some(item => item.text === 'You left out “a”.'));
assert(!articleOmitted.contextRecap.items.some(item => item.text.includes('sunny')));
console.log('PASS: omitting a retains correct sunny and reports only missing sentence context.');
