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
const { dynamicPrefixRuntime } = require('../lib/adle/morphology/dynamic-prefix-runtime');
function fixture(row) {
  let cursor = 0;
  const parts = row.parts.map((part, i) => { const start = cursor; cursor += part.text.length; return { id: 'part_' + (i + 1), text: part.text, sourceText: part.text, role: part.role, gloss: part.meaning, start, end: cursor }; });
  const root = parts.find(part => part.role === 'root');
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
  assert.equal(runtime.activities[1].type, 'discovery');
  assert.equal(runtime.activities[1].discoveryPresentation, 'forge_v1');
  assert.equal(runtime.activities[2].type, 'strip_build');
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
const introduction = compile(['diameter', 'diagonal', 'dialogue', 'dialysis']);
const maths = compile(['diameter', 'diagonal', 'diagonally', 'diagram']);
assert.equal(maths.find(word => word.displayWord === 'diagonally').parts.length, 4, 'Keep both -al and -ly');
for (const name of ['diagnose', 'diabetes', 'diabetic']) assert.equal(meaningForgeWord(fixture(rows.find(row => row.word === name))), null);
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
const pending = { ...state, discoveryForgeProgress: { [word.canonicalWordId]: wrong } };
assert(normaliseMorphologyLessonResume(JSON.parse(JSON.stringify(pending)), ids, [], limits).discoveryForgeProgress[word.canonicalWordId].retryPending);
const reset = emptyForgeProgress(expected.length);
assert(reset.placedIds.every(id => id === null));
assert.equal(reset.retryPending, undefined);
assert(forgeProgressValid(reset, expected, bankIds));
for (const invalid of [{ ...wrong, completed: true }, { ...wrong, retryPending: 'yes' }, { ...reset, retryPending: true }, { ...wrong, placedIds: expected, placementSignature: forgeSignature(expected) }])
  assert.equal(forgeProgressValid(invalid, expected, bankIds, { allowRetryPending: true }), false);
const legacy = { ...state, introIndex: 0 }; delete legacy.discoveryForgeProgress;
assert(normaliseMorphologyLessonResume(legacy, ids, []), 'Legacy resumes remain readable');
console.log('PASS: shared compiler → immutable meaning connection → first dia Forge; all three meanings; four-part word; canonical-only block bank; unsupported analyses held; forged joins resume; stale/foreign progress rejected; legacy resumes preserved.');
