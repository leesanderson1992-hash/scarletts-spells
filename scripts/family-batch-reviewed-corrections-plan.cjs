const fs = require('fs'), a = require('assert/strict'), { randomUUID } = require('crypto'), D = 'outputs/adle-family-alignment/batch-cleanup-staging-20261231/', p = JSON.parse(fs.readFileSync(D + 'production-inventory.private.json')), s = JSON.parse(fs.readFileSync(D + 'staging-current-remaining.private.json')), M = require('module'), prior = M._load;
M._load = function (n, ...args) { if (n === 'server-only')
    return {}; return prior.call(this, n, ...args); };
require('tsx/cjs');
const { senseSetErrors } = require('../lib/teaching-dictionary-manager/senses'), { generatedWordSum } = require('../lib/teaching-dictionary-manager/authoring'), cases = {
    comfort: ['noun', null, null], company: ['noun', null, null], every: ['determiner', null, null], down: ['adverb', null, null], he: ['pronoun', null, null], i: ['pronoun', null, null], let: ['verb', null, null], she: ['pronoun', null, null], so: ['adverb', 'To such a degree.', 'It was so cold outside.'], you: ['pronoun', null, null], what: ['pronoun', null, null], throw: ['verb', null, null],
    human: ['noun', 'A person.', 'Every human needs food, water and care.'], antique: ['noun', null, 'The antique was kept in a glass case.'], as: ['conjunction', 'During the time that something happens.', 'I waved as the train passed.'], bubble: ['noun', null, 'A bubble floated above the soapy water.'], comb: ['noun', null, 'I used a comb to tidy my hair.'], doubt: ['verb', null, 'I doubt that the bus will arrive on time.'], early: ['adjective', null, 'We caught an early train.'], fizz: ['noun', null, 'The fizz of the lemonade made me smile.'], giant: ['noun', null, 'The giant lived in a castle.'], handle: ['noun', null, 'The handle of the bag broke.'], little: ['adjective', 'Small in size or amount.', 'A little mouse hid beneath the cupboard.'], no: ['interjection', 'A word used to refuse, disagree or say something is not true.', 'No, I have not finished yet.'], orange: ['adjective', 'Between red and yellow in colour.', 'Mia used orange paint on the picture.'], own: ['adjective', 'Belonging especially to the person mentioned.', 'I made my own sandwich.'], panic: ['noun', null, 'I felt panic when I could not find my bag.'], please: ['verb', 'To make someone happy.', 'A visit from her friend would please Mia.'], promise: ['verb', null, 'I promise to return your book tomorrow.'], roar: ['noun', null, 'The roar of the lion filled the valley.'], score: ['noun', 'The number of points in a game.', 'The score was written on the board.'], scrap: ['noun', 'A small leftover piece.', 'Use a scrap of paper for your note.'], stain: ['noun', 'A mark that is hard to remove.', 'The spilled juice left a red stain on the shirt.'], third: ['adjective', null, 'I chose the third book on the shelf.'], toast: ['noun', 'Bread browned by heat.', 'We shared the toast at snack time.'], tune: ['noun', null, 'She hummed a cheerful tune.'], when: ['adverb', 'At what time.', 'When will the bus arrive?'], while: ['noun', 'A period of time, usually a short one.', 'We waited for a while at the gate.'], zip: ['noun', null, 'The zip on my coat was stuck.']
};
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
const bed = structuredClone(JSON.parse(fs.readFileSync(D + 'extras-plan.private.json')).entries.find(e => e.word === 'bed'));
bed.preferredStageSenseId = 'compound-component';
bed.requestId = randomUUID();
bed.coreRequestId = randomUUID();
entries.push(bed);
fs.writeFileSync(D + 'reviewed-corrections-plan.private.json', JSON.stringify({ source: 'Explicit current review of precise Dictionary meaning, word class and example; original core and provenance retained', entries }, null, 2), { mode: 0o600, flag: 'wx' });
console.log({ cases: entries.length, words: entries.map(e => e.word) });
