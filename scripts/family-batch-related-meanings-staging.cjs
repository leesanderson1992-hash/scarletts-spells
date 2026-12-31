const fs = require('fs'), a = require('assert/strict'), { randomUUID } = require('crypto'), { pg, q, stage, source, actor, D } = require('../scripts/family-batch-cleanup-staging.cjs'), mode = process.argv[2], state = require('../scripts/helpers/admin-family-review/state.cjs'), cases = [
    { word: 'cool', pos: 'adjective', definition: 'A little cold but not freezing.', sentence: 'The drink felt cool.', index: 3, core: 'A little cold, or making something less hot.' },
    { word: 'flavour', pos: 'noun', definition: 'The taste of a particular food or drink.', sentence: 'The soup had a pleasant flavour.', index: 5, core: 'The taste of food or drink, or giving it a particular taste.' },
    { word: 'view', pos: 'noun', definition: 'What can be seen from a place, or an opinion about something.', sentence: 'The view from the hill was beautiful.', index: 1, core: 'What someone sees or thinks about something, or looking at and examining it.' },
    { word: 'park', pos: 'noun', definition: 'An open area for playing and relaxing.', sentence: 'The children played in the park.', index: 5, core: 'An area where people can spend time or things can stay, or leaving a vehicle in a place.' }
];
a(['rehearse', 'apply'].includes(mode));
if (mode === 'apply')
    a(!fs.existsSync(D + 'related-meanings-apply.json'));
(async () => {
    await pg.connect();
    try {
        await q('begin');
        await q('set local jit=off');
        const before = await state.capture(q), results = [], held = [];
        if (mode === 'apply')
            fs.writeFileSync(D + 'related-staging-before.private.json', JSON.stringify(before), { mode: 0o600 });
        for (const c of cases) {
            await q('savepoint one_meaning');
            try {
                const w = (await q("select * from canonical_teaching_dictionary_words where normalised_word=$1 and row_status='active' and dialect_code='en-GB'", [c.word]))[0], set = (await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1', [w.id]))[0];
                a(set, 'An independently staged word meaning is required');
                const senseSet = structuredClone(set.sense_set), base = senseSet.senses.find(s => s.partOfSpeech === 'verb'), morphs = await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1', [w.id]), prototype = morphs.find(m => m.sense_id === base.id);
                a(prototype?.morphology_parts.some(p => p.kind === 'base' && p.sourceText === c.word && p.surfaceText === c.word), 'Preserve the existing approved whole-base segmentation');
                let sense = senseSet.senses.find(s => s.partOfSpeech === c.pos && s.definition === c.definition);
                const fresh = !sense;
                if (!sense) {
                    sense = { id: 'family-core-' + c.pos + ':' + w.id, partOfSpeech: c.pos, definition: c.definition, pronunciationId: base.pronunciationId, dictationSentence: c.sentence, dictationTargetTokenIndex: c.index };
                    senseSet.senses.push(sense);
                    const analyses = morphs.map(m => ({ senseId: m.sense_id, parts: m.morphology_parts, joins: m.morphology_joins, transformations: m.morphology_transformations, wordSum: m.word_sum, requestedSkillKeys: [] })), parts = structuredClone(prototype.morphology_parts);
                    parts.find(p => p.kind === 'base' && p.sourceText === c.word).gloss = c.definition;
                    analyses.push({ senseId: sense.id, parts, joins: prototype.morphology_joins, transformations: prototype.morphology_transformations, wordSum: prototype.word_sum, requestedSkillKeys: [] });
                    await q('select review_teaching_dictionary_multi_sense_csv($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), w.id, set.token, JSON.stringify(senseSet), JSON.stringify(analyses), actor, 'Owner-authorised autonomous staging cleanup: preserve the existing verb meaning and add the related ' + c.pos + ' meaning from the approved legacy family. New example reviewed now; no historical approval claimed.']);
                }
                const f = source.families.find(f => f.base_lemma === c.word && f.is_current_family), target = (await q("select * from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=$1 and is_current_family and review_status='approved' and base_kind='free_base' and canonical_base_sense_id=$2", [w.id, base.id]))[0];
                a(target);
                const result = await stage({ word: c.word, wordId: f.canonical_base_word_id, familyKey: f.family_key, revision: f.revision, coreMeaning: c.core, forceCoreMeaning: true, preferredStageSenseId: sense.id, preferredStageTarget: target.family_key, requestId: randomUUID(), coreRequestId: randomUUID(), sourceIds: { legacyFamily: f.family_key, meaningAdded: sense.id }, sourceFingerprint: 'Related noun/adjective and verb; existing precise verb and morphology preserved' });
                results.push({ ...result, meaningAdded: fresh, newMeaningId: sense.id, newPartOfSpeech: c.pos });
                await q('release savepoint one_meaning');
            }
            catch (e) {
                await q('rollback to savepoint one_meaning');
                held.push({ word: c.word, reason: e.message.slice(0, 1400) });
            }
        }
        const after = await state.capture(q), comparable = structuredClone(before);
        for (const r of results) {
            const prior = comparable.facts.teaching_dictionary_reviewed_sense_sets.find(s => s.canonical_word_id === after.facts.canonical_teaching_dictionary_words.find(w => w.normalised_word === r.word && w.row_status === 'active').id), next = after.facts.teaching_dictionary_reviewed_sense_sets.find(s => s.canonical_word_id === prior.canonical_word_id);
            for (const s of prior.sense_set.senses)
                a.deepEqual(next.sense_set.senses.find(t => t.id === s.id), s, 'Existing precise meaning changed');
            for (const p of prior.sense_set.pronunciations)
                a.deepEqual(next.sense_set.pronunciations.find(t => t.id === p.id), p, 'Existing pronunciation changed');
            Object.assign(prior, next);
            for (const m of comparable.facts.teaching_dictionary_current_sense_family_memberships)
                if (m.family_key === r.sourceKey)
                    m.base_meaning = r.targetMeaning;
        }
        const preservation = state.preserve(comparable, after, results.filter(r => r.action === 'merge').map(r => ({ sourceKeys: [r.sourceKey], familyKey: r.retainedKey, revision: r.targetRevision })));
        await q(mode === 'apply' ? 'commit' : 'rollback');
        fs.writeFileSync(D + 'related-meanings-' + mode + '.json', JSON.stringify({ passed: true, stagingOnly: true, rolledBack: mode !== 'apply', results, held, preservation, existingMeaningsAndPronunciationsPreserved: true }, null, 2));
        console.log({ passed: true, mode, results: results.map(r => ({ word: r.word, action: r.action, meaningAdded: r.meaningAdded })), held, preservation });
    }
    finally {
        await pg.query('rollback').catch(() => { });
        await pg.end();
    }
})().catch(e => { console.error(e.stack?.slice(0, 3500)); process.exitCode = 1; });
