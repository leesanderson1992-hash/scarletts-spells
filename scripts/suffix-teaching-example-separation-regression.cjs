/* eslint-disable @typescript-eslint/no-require-imports -- pure lesson-content regression. */
const assert = require('node:assert/strict');
const { SUFFIX_CURRICULUM } = require('../lib/adle/morphology/suffix-curriculum');
const { buildSuffixCurriculumIntroduction } = require('../lib/adle/morphology/suffix-introduction-builder');
const { SUFFIX_TEACHING_EXAMPLES } = require('../lib/adle/morphology/suffix-teaching-examples');
for (const skill of SUFFIX_CURRICULUM) {
  const pool = new Map();
  const intro = buildSuffixCurriculumIntroduction(skill.key, pool);
  assert.deepEqual(intro.examples.map(e => e.word), [...skill.introductionExampleWords], skill.key);
  assert.deepEqual(intro.ruleExamples.map(e => e.word), skill.ruleExampleWords.filter(word => word !== "flexible"), skill.key);
  assert.equal(pool.size, 0, 'Teaching examples must never assign exercise words');
  for (const e of [...intro.examples, ...intro.ruleExamples]) {
    assert.equal(e.source, 'approved_lesson_example');
    assert(e.base && e.meaning && e.wordSum, skill.key + ':' + e.word);
    assert(!e.wordId && !e.senseId && !e.familyKey, 'No staging approvals transferred');
  }
  for (const [i, group] of (intro.ruleGroups ?? []).entries()) {
    const expected = skill.key.endsWith('_ANT_ENT') && i === 2 ? 3 : skill.ruleGroups[i].words.length;
    assert.equal(group.examples.length, expected, skill.key + ':' + group.heading);
    for (const paragraph of group.afterParagraphs) assert(!paragraph.includes('{spellingReferences}'));
  }
  if (skill.key.endsWith('_ANT_ENT')) {
    assert(intro.examples[0].teachingNote.startsWith('Noun:'));
    assert(intro.examples[2].teachingNote.startsWith('Adjective:'));
    assert.deepEqual(intro.ruleGroups[0].examples.map(e => e.base), ['observation','hesitation']);
    assert.deepEqual(intro.ruleGroups[1].examples.map(e => e.base), ['confidential','residential']);
  }
  if (skill.key.endsWith('_LY_ALLY')) {
    const examples = [...intro.examples, ...intro.ruleExamples, ...intro.ruleGroups.flatMap(group => group.examples)]
      .filter(example => example.word === 'carefully');
    assert(examples.length);
    for (const example of examples) {
      assert.equal(example.base, 'careful', 'Use the complete adjective before adding -ly');
      assert.equal(example.wordSum, 'careful + ly → carefully');
    }
  }
  if (skill.key.endsWith('_OUS_IOUS_EOUS')) assert(intro.ruleGroups[4].afterParagraphs.some(p => p.includes('curious and gorgeous')));
  assert(SUFFIX_TEACHING_EXAMPLES[skill.key].length);
}
console.log(JSON.stringify({passed:true,skills:SUFFIX_CURRICULUM.length,emptyExercisePool:true,approvedTeachingPagesPreserved:true}));
