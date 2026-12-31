const fs = require('fs'), a = require('assert/strict'), { randomUUID } = require('crypto'), D = 'outputs/adle-family-alignment/batch-cleanup-staging-20261231/', p = JSON.parse(fs.readFileSync(D + 'production-inventory.private.json')), s = JSON.parse(fs.readFileSync(D + 'staging-current-remaining.private.json')), M = require('module'), prior = M._load;
M._load = function (n, ...args) { if (n === 'server-only')
    return {}; return prior.call(this, n, ...args); };
require('tsx/cjs');
const { senseSetErrors } = require('../lib/teaching-dictionary-manager/senses'), { generatedWordSum } = require('../lib/teaching-dictionary-manager/authoring'), cases = { back: ['noun', 'The part of your body behind your chest.', 'My back felt sore after the long walk.'], mind: ['noun', null, 'A new idea came into my mind.'], net: ['noun', null, 'A fish was caught in the net.'], point: ['noun', 'The sharp end of something.', 'The point of the pencil broke.'] };
const entries = [];
for (const row of p.queue.rows.filter(r => cases[r.base])) {
    const f = p.families.find(f => f.family_key === row.familyKey && f.is_current_family), w = p.words.find(w => w.id === f.canonical_base_word_id), [pos, meaning, sentence] = cases[row.base], meta = p.legacyMetadata.filter(m => m.canonical_word_id === w.id && m.row_status === 'active'), morph = p.legacyMorphology.filter(m => m.canonical_word_id === w.id && m.row_status === 'active'), example = p.sentences.find(m => m.canonical_word_id === w.id && m.row_status === 'active'), def = p.definitions.find(m => m.canonical_word_id === w.id);
    a.equal(meta.length, 1);
    a.equal(morph.length, 1);
    a.equal(morph[0].morphology_parts.length, 1);
    const raw = morph[0].morphology_parts[0];
    a.equal(raw.kind ?? raw.type, 'base');
    a.equal(raw.sourceText ?? raw.text, row.base);
    const id = 'legacy-sense:' + w.id, pid = 'legacy-pronunciation:' + w.id, text = sentence ?? example.dictation_sentence, definition = meaning ?? def.definition, idx = text.split(/\s+/).findIndex(t => t.toLowerCase().replace(/[^a-z]/g, '') === row.base), set = { senses: [{ id, partOfSpeech: pos, definition, pronunciationId: pid, dictationSentence: text, dictationTargetTokenIndex: idx }], pronunciations: [{ id: pid, ipa: row.base === 'no' ? '/nəʊ/' : meta[0].phoneme_hint.trim(), spokenSyllableCount: row.base === 'giant' ? 2 : Number(meta[0].syllables), stressPattern: row.base === 'giant' ? 'primary-unstressed' : meta[0].stress_pattern }] };
    a(idx >= 0);
    a.deepEqual(senseSetErrors(set), []);
    const parts = [{ id: raw.id ?? 'part_1', kind: 'base', sourceText: row.base, surfaceText: row.base, gloss: definition, displayRange: raw.displayRange ?? { start: 0, end: row.base.length } }], stageWord = s.words.find(t => t.normalised_word === row.base), stageSet = s.sets.find(t => t.canonical_word_id === stageWord?.id);
    if (stageSet && row.base !== 'human') {
        console.log({ held: row.base });
        continue;
    }
    entries.push({ word: row.base, wordId: w.id, familyKey: f.family_key, revision: f.revision, action: 'fresh_review_existing_facts', modernOnly: true, preferredStageSenseId: stageSet?.sense_set.senses[0]?.id ?? id, coreMeaning: f.base_meaning, senseSet: set, analyses: [{ senseId: id, parts, joins: [], transformations: [], wordSum: generatedWordSum(parts, w.display_word), requestedSkillKeys: [] }], sourceIds: { legacyFamily: f.family_key, metadata: meta[0].id, morphology: morph[0].id, definition: def.id, example: example.id }, sourceFingerprint: 'Fresh current linguistic review; precise definition/class/example aligned without splitting related core meanings; no previous reviewer attribution', requestId: randomUUID(), coreRequestId: randomUUID() });
}
const ie = structuredClone(JSON.parse(fs.readFileSync(D + 'reviewed-corrections-plan.private.json')).entries.find(e => e.word === 'i'));
ie.analyses[0].parts[0].sourceText = 'I';
ie.analyses[0].parts[0].surfaceText = 'I';
ie.analyses[0].wordSum = 'I → I';
ie.sourceFingerprint += '; explicit current review preserves the capital I spelling and old lowercase provenance';
entries.push(ie);
fs.writeFileSync(D + 'final-corrections-plan.private.json', JSON.stringify({ source: 'Explicit current review of precise Dictionary meaning, word class and example; original core and provenance retained', entries }, null, 2), { mode: 0o600, flag: 'wx' });
console.log({ cases: entries.length, words: entries.map(e => e.word) });
