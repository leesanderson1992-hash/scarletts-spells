/* eslint-disable @typescript-eslint/no-require-imports -- offline shared-compiler regression */
const assert = require('node:assert/strict');
const rows = require('../app/dev/adle/dia/proposed-words.json');
const { diaMeaningConnections } = require('../app/dev/adle/dia/teaching');
const { DIA_PREFIX_SKILL, DIA_PREFIX_MEANINGS } = require('../lib/teaching-dictionary-manager/dia-prefix');
const { meaningForgeWord, meaningForgeBank, meaningForgeProgressValid } = require('../lib/adle/morphology/meaning-forge');
const { forgeSignature, forgeProgressValid, forgeWithRail, emptyForgeProgress } = require('../lib/adle/morphology/greek-activity-progress');
const { normaliseMorphologyLessonResume } = require('../lib/adle/morphology/resume');
const { selectReviewedPrefixFixture } = require('./lib/adle-reviewed-prefix-package-fixture');
const { compileDynamicPrefixWordLabDecision } = require('../lib/adle/morphology/dynamic-prefix-compiler-rollout');
const { DIA_PREVIEW_GROUPS, DIA_PREVIEW_HELD_WORDS } = require('../app/dev/adle/dia/preview-groups');
const { buildDynamicPrefixAssignmentPlan } = require('../lib/adle/morphology/dynamic-prefix-assignment-plan');
const { dynamicPrefixRuntime } = require('../lib/adle/morphology/dynamic-prefix-runtime');
function fixture(row) {
  let cursor = 0;
  const parts = row.parts.map((part, i) => { const start = cursor; cursor += part.text.length; return { id: 'part_' + (i + 1), text: part.text, sourceText: part.text, role: part.role, gloss: part.meaning, start, end: cursor }; });
  const root = parts.find(part => part.role === 'root') ?? parts[1];
  return { canonicalWordId: 'dia-offline-' + row.word, displayWord: row.word, audioText: row.sentence,
    baseWord: root?.text ?? row.word, baseMeaning: root?.gloss ?? row.meaning, derivedMeaning: row.meaning,
    teachingBuildText: row.word.slice(3), effect: row.category, parts,
    joins: parts.slice(1).map((part, i) => ({ afterPartId: parts[i].id, beforePartId: part.id, joinType: 'none' })),
    splitPoints: [3], dictationSentence: row.sentence, dictationTargetTokenIndex: row.token,
    prefixText: 'dia', prefixLabel: 'dia-', prefixMeaning: parts[0].gloss, approvedTransfer: true,
    partsMeaning: { version: 'dictionary_parts_v1', components: parts.map(part => ({ text: part.text, role: part.role, meaning: part.gloss })), explanation: diaMeaningConnections[row.word] } };
}
function compile(names) {
  const words = names.map(name => fixture(rows.find(row => row.word === name)));
  const profile = { microSkillKey: DIA_PREFIX_SKILL, productionEnabled: true, prefixText: 'dia', prefixLabel: 'dia-',
    prefixMeaning: 'through or across; apart; between', meaningBins: DIA_PREFIX_MEANINGS.map(m => ({ id: m.id, label: m.label, description: m.gloss, prefixText: 'dia' })),
    wordsByCanonicalId: new Map(words.map(word => [word.canonicalWordId, word])), transferCanonicalWordIds: words.map(word => word.canonicalWordId),
    prefixChoices: [{ text: 'dia', label: 'dia-', meaning: 'through or across; apart; between', outcome: null, status: 'target' }, { text: 'di', label: 'di-', meaning: null, outcome: null, status: 'unsupported' }],
    reflection: { promptKey: 'offline', promptText: 'What did the parts help you remember?' } };
  const selection = selectReviewedPrefixFixture(profile, words[0]);
  const decision = compileDynamicPrefixWordLabDecision(selection, { mode: 'shared_authoritative', sourceKind: 'reviewed_fixture' });
  assert(decision.ok, JSON.stringify(decision));
  const runtime = dynamicPrefixRuntime(decision.payload);
  assert(runtime, 'Dia requires complete immutable part meanings and their connection');
  assert.equal(runtime.activities[0].type, 'introduction');
  assert.equal(runtime.activities[0].introScreens.length, 5, 'Native generated lessons use the approved five teaching screens');
  assert.equal(runtime.activities[0].introScreens[2].morphologyLayout, 'table');
  assert.equal(runtime.activities[1].type, 'prefix_choice');
  assert.equal(runtime.activities[2].type, 'discovery');
  assert.equal(runtime.activities[2].discoveryPresentation, 'forge_v1');
  assert.equal(runtime.activities[3].type, 'strip_build');
  assert.equal(runtime.activities.find(activity => activity.type === 'meaning_sort').meaningResultsPresentation, 'overview_and_reflection');
  assert.equal(runtime.guide.beats.find(beat => beat.activityId === 'introduction').onComplete, 'build-word');
  assert.equal(runtime.guide.beats.find(beat => beat.activityId === 'build-word').onComplete, 'discover');
  const build = runtime.activities.find(activity => activity.type === 'prefix_choice');
  assert.deepEqual(build.builds.map(entry => entry.canonicalWordId), runtime.words.lesson.map(word => word.canonicalWordId), 'BUILD must cover every lesson word in order');
  assert.equal(build.assignmentBindings.length, 4);
  assert.equal(new Set(build.assignmentBindings).size, 4);
  for (const [i, entry] of build.builds.entries()) {
    const word = runtime.words.lesson[i];
    assert.equal(entry.targetMeaning, word.derivedMeaning);
    assert.equal('dia' + entry.baseWord, word.displayWord, 'BUILD remainder must retain every later root/suffix');
  }
  const plan = buildDynamicPrefixAssignmentPlan({ basePlan: { childId: 'offline', planDate: '2026-12-14', budget: {} }, facts: {}, selection, payload: decision.payload });
  const items = plan.partTwo.sections.flatMap(section => section.items);
  assert.equal(items.length, 19);
  assert.deepEqual(items.filter(item => item.templateKey === 'MOR_BUILD_WORD').map(item => item.canonicalWordId), runtime.words.lesson.map(word => word.canonicalWordId));
  for (const word of runtime.words.lesson) {
    assert(meaningForgeWord(word));
    assert.equal(word.partsMeaning.explanation, diaMeaningConnections[word.displayWord]);
    const bank = meaningForgeBank(word, runtime.words.lesson);
    assert.equal(new Set(bank.map(piece => piece.id)).size, bank.length);
    assert(bank.every(piece => runtime.words.lesson.some(source => source.parts.some(part => part.text === piece.text && part.role === piece.role && part.gloss === piece.gloss))), 'Every ore block must come from these frozen word facts');
  }
  const noLink = structuredClone(decision.payload); noLink.words.lesson[0].partsMeaning.explanation = '';
  assert.equal(dynamicPrefixRuntime(noLink), null);
  const drift = structuredClone(runtime.words.lesson[0]); drift.partsMeaning.components[0].meaning = 'unapproved replacement';
  assert.equal(meaningForgeWord(drift), null);
  const changedSpelling = structuredClone(runtime.words.lesson[0]); changedSpelling.parts[1].sourceText += 'x';
  assert.equal(meaningForgeWord(changedSpelling), null, 'Do not fake an unchanged join through a spelling transformation');
  return runtime.words.lesson;
}
const introduction = compile(DIA_PREVIEW_GROUPS.introduction);
const maths = compile(DIA_PREVIEW_GROUPS.maths);
const health = compile(DIA_PREVIEW_GROUPS.health);
assert.deepEqual(health.map(word => word.displayWord), ['diabetes', 'diabetic', 'dialysis', 'diarrhoea']);
assert.deepEqual(health[0].parts.map(part => part.text), ['dia', 'bet', 'es']);
assert.deepEqual(health[1].parts.map(part => part.text), ['dia', 'bet', 'ic']);
assert.equal(health[2].parts[1].gloss, 'loosening/separating');
assert.equal(health[3].parts[1].role, 'suffix');
assert.equal(maths.find(word => word.displayWord === 'diagonally').parts.length, 4, 'Keep both -al and -ly');
assert.deepEqual(DIA_PREVIEW_HELD_WORDS, ['diagnose'], 'Keep diagnose held until its written-form mapping is reviewed');
assert.equal(rows.find(row => row.word === 'diagnose').parts[0].role, 'base');
for (const malformed of [null, {}, { parts: [], joins: [], displayWord: 'x' }]) assert.equal(meaningForgeWord(malformed), null);
const word = introduction.find(word => word.displayWord === 'diagonal');
const placedIds = [word.parts[0].id, word.parts[1].id, null];
const progress = { placedIds, placementSignature: forgeSignature(placedIds), weldedJoinIndices: [0], completed: false };
const forge = { [word.canonicalWordId]: progress };
assert(meaningForgeProgressValid(forge, introduction));
const state = { stage: 'discover', introIndex: 4, discoverIndex: 1, discoverAddedPrefix: false, discoveryForgeProgress: forge,
  splitMisses: 0, splitCorrect: false, splitIndex: 0, matchComplete: false, buildIndex: 0, controlledIndex: 0, dictationIndex: 0,
  controlledAttempts: {}, controlledChecked: {}, sentenceAttempts: {}, checkedSentence: false, guidedBindings: [], muted: true, helpLevel: 0, reflectionText: '' };
const ids = introduction.map(entry => entry.canonicalWordId), limits = { introScreenCount: 5, forgeWords: introduction };
assert.deepEqual(normaliseMorphologyLessonResume(JSON.parse(JSON.stringify(state)), ids, [], limits).discoveryForgeProgress, forge);
assert.equal(normaliseMorphologyLessonResume(state, ids, []), null, 'Forge progress cannot cross into a non-Forge lesson');
for (const broken of [{ ...forge, foreign: progress }, { [word.canonicalWordId]: { ...progress, completed: true } }, { [word.canonicalWordId]: { ...progress, placedIds: ['unknown', null, null] } }]) {
  assert.equal(normaliseMorphologyLessonResume({ ...state, discoveryForgeProgress: broken }, ids, [], limits), null);
}
// A failed prefix attempt retains feedback across reload, then resets all pieces.
const bank = meaningForgeBank(word, introduction);
const wrongPiece = bank.find(piece => !word.parts.some(part => part.id === piece.id));
assert(wrongPiece);
const wrongIds = [wrongPiece.id, word.parts[1].id, word.parts[2].id];
const wrong = { placedIds: wrongIds, placementSignature: forgeSignature(wrongIds), weldedJoinIndices: [], completed: false, retryPending: true };
const expected = word.parts.map(part => part.id), bankIds = bank.map(piece => piece.id);
assert.equal(forgeProgressValid(wrong, expected, bankIds), false, 'Legacy Greek policy must reject prefix-only retry state');
assert(forgeProgressValid(wrong, expected, bankIds, { allowRetryPending: true }));
assert.deepEqual(forgeWithRail(wrong, { placedIds: wrongIds, completed: false }), wrong, 'Rail restoration cannot silently dismiss the explanation');
assert.deepEqual(forgeWithRail(wrong, { placedIds: wrongIds, completed: false }, { allowRetryEdit: true }), wrong, 'Prefix restoration keeps the explanation until a tile changes');
const removedIds = [null, ...wrongIds.slice(1)];
const editedRetry = forgeWithRail(wrong, { placedIds: removedIds, completed: false }, { allowRetryEdit: true });
assert.deepEqual(editedRetry.placedIds, removedIds, 'A prefix learner can remove an incorrect tile after feedback');
assert.equal(editedRetry.retryPending, undefined);
assert.deepEqual(editedRetry.weldedJoinIndices, []);
assert(forgeProgressValid(editedRetry, expected, bankIds, { allowRetryPending: true }));
const pending = { ...state, discoveryForgeProgress: { [word.canonicalWordId]: wrong } };
assert(normaliseMorphologyLessonResume(JSON.parse(JSON.stringify(pending)), ids, [], limits).discoveryForgeProgress[word.canonicalWordId].retryPending);
const reset = emptyForgeProgress(expected.length);
assert(reset.placedIds.every(id => id === null));
assert.equal(reset.retryPending, undefined);
assert(forgeProgressValid(reset, expected, bankIds));
for (const invalid of [{ ...wrong, completed: true }, { ...wrong, retryPending: 'yes' }, { ...reset, retryPending: true }, { ...wrong, placedIds: expected, placementSignature: forgeSignature(expected) }])
  assert.equal(forgeProgressValid(invalid, expected, bankIds, { allowRetryPending: true }), false);
const resumedBuild = normaliseMorphologyLessonResume({ ...state, stage: 'build', buildIndex: 2 }, ids, [], { ...limits, buildCount: 4 });
assert.equal(resumedBuild.buildIndex, 2, 'The third BUILD target resumes without skipping to Cover');
const legacy = { ...state, introIndex: 0 }; delete legacy.discoveryForgeProgress;
assert(normaliseMorphologyLessonResume(legacy, ids, []), 'Legacy resumes remain readable');
console.log('PASS: shared compiler → immutable meaning connection → first dia Forge; all three meanings; four-part word; canonical-only block bank; health group; four sequential BUILD targets and 19 assignment bindings; held spelling mapping; forged joins resume; stale/foreign progress rejected; legacy resumes preserved.');
