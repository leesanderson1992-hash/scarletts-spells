/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict'), Module = require('node:module');
let persisted = [], failed = false;
const original = Module._load;
Module._load = function(name, ...args) {
  if (name === './bulk-approval-service') return { saveBulkSkillApprovalsAsActor: async input => {
    persisted.push(input); return { ok: !failed, blocked: [], error: failed ? 'assignment check failed' : undefined };
  } };
  return original.call(this, name, ...args);
};
const { connectReviewedSuffixLessonSenses } = require('../lib/teaching-dictionary-manager/suffix-lesson-sense-connection');
Module._load = original;
const sense = { id: 'noun', definition: 'The quality of being credible.', partOfSpeech: 'noun', pronunciationId: 'uk' };
const pronunciation = { id: 'uk', ipa: '/test/' };
function fixture(options = {}) {
  const current = { senses: [{ ...sense, ...(options.changed ? { definition: 'Changed meaning' } : {}) }], pronunciations: [pronunciation] };
  const tables = {
    teaching_dictionary_effective_lesson_sense_bindings: options.binding ? [{ canonical_word_id: 'word', sense_id: options.binding }] : [],
    teaching_dictionary_current_candidate_decisions: options.decision ? [{ canonical_word_id: 'word', sense_id: 'noun', action: options.decision }] : [],
    teaching_dictionary_pair_latest_decisions: options.veto ? [{ canonical_word_id: 'word', action: options.veto }] : [],
    teaching_dictionary_reviewed_sense_sets: [{ canonical_word_id: 'word', sense_set: current }],
  };
  return { from(table) { const q = { select() { return q; }, eq() { return q; }, in() { return q; }, then(resolve) { return Promise.resolve({ data: tables[table], error: options.readError ? {} : null }).then(resolve); } }; return q; } };
}
(async () => {
const skills = ['NESS', 'MENT', 'FUL_LESS', 'ADJECTIVE_Y', 'AL', 'ITY', 'LY_ALLY', 'OUS_IOUS_EOUS', 'ABLE_IBLE', 'ABLY_IBLY', 'ATION', 'ANT_ENT', 'AGENT_ER_OR_AR', 'ION_NOUNS', 'CIAN_PEOPLE'].map(key => 'D4_MOR_SUFFIXES_' + key);
for (const skill of skills) {
  const scope = { actor: 'admin', skill, environment: 'staging' };
  const selected = [{ wordId: 'word', payload: { skillSenseIds: { [skill]: 'noun' }, senseSet: { senses: [sense], pronunciations: [pronunciation] } } }];
  persisted = []; failed = false;
  await connectReviewedSuffixLessonSenses(fixture(), scope, selected);
  assert.equal(persisted.length, 1); assert.deepEqual(persisted[0].senseIds, { word: 'noun' });
  assert.equal(persisted[0].allowReassignment, false); assert.equal(persisted[0].queueForReview, undefined);
  persisted = []; await connectReviewedSuffixLessonSenses(fixture({ binding: 'noun' }), scope, selected); assert.equal(persisted.length, 0);
  for (const options of [{ binding: 'other' }, { decision: 'withdraw' }, { veto: 'deassign' }, { changed: true }, { readError: true }]) {
    persisted = []; await assert.rejects(() => connectReviewedSuffixLessonSenses(fixture(options), scope, selected)); assert.equal(persisted.length, 0);
  }
  failed = true; await assert.rejects(() => connectReviewedSuffixLessonSenses(fixture(), scope, selected), /assignment check failed/); failed = false;
}
console.log('Passed: all 15 suffix skills connect through the governed assigner, preserve existing meanings, and reject changed facts, withdrawals, removals and interrupted reads/writes.');
})().catch(e => { console.error(e); process.exitCode = 1; });
