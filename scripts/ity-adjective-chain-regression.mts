import assert from 'node:assert/strict';
import { loadSuffixAdjectiveSource } from '../lib/teaching-dictionary-manager/suffix-adjective-source';
import { suffixTeachingPattern } from '../lib/adle/morphology/suffix-teaching-pattern';
import { evaluateLessonCandidate } from '../lib/teaching-dictionary-manager/lesson-candidate';
process.env.ADLE_SUFFIX_CURRICULUM_V2 = 'enabled';
const skill = 'D4_MOR_SUFFIXES_ITY';
function candidate(word: string, inputs: [
    string,
    string,
    string
][]) {
    let offset = 0;
    const parts = inputs.map(([kind, sourceText, surfaceText], i) => { const start = offset; offset += surfaceText.length; return { id: 'part_' + (i + 1), kind, sourceText, surfaceText, gloss: 'Reviewed component meaning', displayRange: { start, end: offset } }; });
    return evaluateLessonCandidate({ wordId: '00000000-0000-4000-8000-000000000001', displayWord: word, skillKey: skill, senseId: 'noun',
        senseSet: { senses: [{ id: 'noun', definition: 'A reviewed noun meaning.', partOfSpeech: 'noun', pronunciationId: 'uk', dictationSentence: 'We discussed ' + word + '.', dictationTargetTokenIndex: 2 }], pronunciations: [{ id: 'uk', ipa: '/test/', spokenSyllableCount: 1, stressPattern: 'primary' }] },
        morphology: { analysisStatus: 'approved', reviewStatus: 'approved_for_first_exposure', parts, joins: parts.slice(1).map((p, i) => ({ afterPartId: parts[i].id, beforePartId: p.id, joinType: 'none' })), transformations: parts.filter(p => p.sourceText !== p.surfaceText).map(p => ({ type: 'other_reviewed_change', sourcePartId: p.id, sourceText: p.sourceText, surfaceText: p.surfaceText, explanation: 'Reviewed adjective stem before -ity.' })), wordSum: parts.map(p => p.sourceText).join(' + ') + ' → ' + word },
        familyLinks: [{ sense_id: 'noun', family_key: 'reviewed_root_base_family', component_part_id: 'part_1', relationship_kind: 'derived' }] });
}
for (const [word, parts] of [
    ['credibility', [['root', 'cred', 'cred'], ['suffix', 'ible', 'ibil'], ['suffix', 'ity', 'ity']]],
    ['popularity', [['root', 'popul', 'popul'], ['suffix', 'ar', 'ar'], ['suffix', 'ity', 'ity']]],
    ['responsibility', [['root', 'respons', 'respons'], ['suffix', 'ible', 'ibil'], ['suffix', 'ity', 'ity']]],
] as [
    string,
    [
        string,
        string,
        string
    ][]
][])
    assert.equal(candidate(word, parts).status, 'ready', word + ' must retain its reviewed deeper root family; the publisher checks the complete adjective.');
for (const [word, root] of [['community', 'commun'], ['identity', 'ident'], ['quantity', 'quant'], ['unity', 'un']])
    assert.equal(candidate(word, [['root', root, root], ['suffix', 'ity', 'ity']]).status, 'not_match', word + ' has no adjective-forming chain.');
assert.equal(candidate('activity', [['base', 'act', 'act'], ['suffix', 'ive', 'iv'], ['suffix', 'ity', 'ity']]).status, 'ready');
console.log('Passed: three adjective chains, activity, and four root-only exclusions.');
const trueParts = [{ id: 'root', kind: 'root' as const, sourceText: 'cred', surfaceText: 'cred', gloss: 'to believe or trust', displayRange: { start: 0, end: 4 } }, { id: 'ible', kind: 'suffix' as const, sourceText: 'ible', surfaceText: 'ibil', gloss: 'able to be', displayRange: { start: 4, end: 8 } }, { id: 'ity', kind: 'suffix' as const, sourceText: 'ity', surfaceText: 'ity', gloss: 'the quality of', displayRange: { start: 8, end: 11 } }];
const teaching = suffixTeachingPattern({ skill, word: 'credibility', partOfSpeech: 'noun', parts: trueParts, adjectiveBase: { text: 'credible', meaning: 'Believable.' } });
assert.equal(teaching?.parts[0].kind, 'base');
assert.equal(teaching?.parts[0].sourceText, 'credible');
assert.equal(teaching?.parts[0].surfaceText, 'credibil');
assert.equal(trueParts[0].kind, 'root');
assert.equal(trueParts[0].sourceText, 'cred');
const missingAdjectiveFamily = { from(table: string) { const result = { data: table === 'canonical_teaching_dictionary_words' ? { id: 'adjective', display_word: 'credible' } : table === 'teaching_dictionary_reviewed_sense_sets' ? { reviewed_at: '2026-12-10', sense_set: { senses: [{ id: 'adjective', definition: 'Believable.', partOfSpeech: 'adjective', pronunciationId: 'uk' }], pronunciations: [{ id: 'uk', ipa: '/test/', spokenSyllableCount: 1, stressPattern: 'primary' }] } } : [], error: null }; const q = { select() { return q; }, eq() { return q; }, maybeSingle() { return Promise.resolve(result); }, then(resolve: (value: typeof result) => unknown) { return Promise.resolve(result).then(resolve); } }; return q; } } as unknown as Parameters<typeof loadSuffixAdjectiveSource>[0];
await assert.rejects(() => loadSuffixAdjectiveSource(missingAdjectiveFamily, trueParts, 'reviewed_root_base_family', 'credibility', 'ity'), /Resolve the related adjective's approved meaning and family/);
