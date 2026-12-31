const fs = require('fs'), a = require('assert/strict'), { Client } = require('pg'), env = require('util').parseEnv(fs.readFileSync('.env.staging.local', 'utf8')), state = require('../scripts/helpers/admin-family-review/state.cjs'), D = 'outputs/adle-family-alignment/batch-cleanup-staging-20261231/', pg = new Client({ connectionString: env.SUPABASE_STAGING_DB_URL, options: '-c default_transaction_read_only=on', statement_timeout: 60000 }), q = async (s, p) => (await pg.query(s, p)).rows;
a.equal(env.NEXT_PUBLIC_SUPABASE_URL, 'https://qkpjbajicacbrphthibk.supabase.co');
a(env.SUPABASE_STAGING_DB_URL.includes('qkpjbajicacbrphthibk'));
(async () => {
    await pg.connect();
    try {
        await q('begin isolation level repeatable read read only');
        await q('set local jit=off');
        const before = JSON.parse(fs.readFileSync(D + 'staging-before.private.json')), after = await state.capture(q), comparable = structuredClone(before), batches = ['legacy', 'modern', 'extras', 'core-reference', 'reviewed-corrections', 'final-corrections'].map(n => ({ name: n, ...JSON.parse(fs.readFileSync(D + n + '-batch-apply.json')) })), related = JSON.parse(fs.readFileSync(D + 'related-meanings-apply.json')), results = [...batches.flatMap(b => b.results), ...related.results];
        a(batches.every(b => b.passed && b.stagingOnly && !b.rolledBack));
        a(related.passed && !related.rolledBack);
        const changedMeanings = [];
        for (const prior of comparable.facts.teaching_dictionary_reviewed_sense_sets) {
            const next = after.facts.teaching_dictionary_reviewed_sense_sets.find(r => r.canonical_word_id === prior.canonical_word_id);
            if (JSON.stringify(prior) !== JSON.stringify(next)) {
                const r = related.results.find(r => r.newMeaningId && next.sense_set.senses.some(s => s.id === r.newMeaningId));
                a(r, 'Unplanned original sense-set change');
                for (const s of prior.sense_set.senses)
                    a.deepEqual(next.sense_set.senses.find(n => n.id === s.id), s);
                a.deepEqual(next.sense_set.pronunciations, prior.sense_set.pronunciations);
                a.equal(next.sense_set.senses.length, prior.sense_set.senses.length + 1);
                Object.assign(prior, next);
                changedMeanings.push(r.word);
            }
        }
        for (const m of comparable.facts.teaching_dictionary_current_sense_family_memberships) {
            const next = after.facts.teaching_dictionary_current_sense_family_memberships.find(n => n.id === m.id);
            a(next);
            if (m.family_key !== next.family_key || m.base_meaning !== next.base_meaning || m.current_revision !== next.current_revision) {
                const r = results.find(r => r.sourceKey === m.family_key);
                a(r, 'Unplanned membership projection change ' + m.family_key);
                a.equal(next.family_key, r.retainedKey);
                m.base_meaning = next.base_meaning;
            }
        }
        // The only approved normalisation of an existing metadata row in these batches.
        const twenty = batches.find(b => b.name === 'extras').results.find(r => r.word === 'twenty');
        if (twenty) {
            const word = before.facts.canonical_teaching_dictionary_words.find(w => w.normalised_word === 'twenty');
            for (const m of comparable.facts.canonical_teaching_dictionary_word_metadata.filter(m => m.canonical_word_id === word?.id)) {
                const next = after.facts.canonical_teaching_dictionary_word_metadata.find(n => n.id === m.id);
                if (m.row_status !== next.row_status) {
                    a.equal(m.stress_pattern, 'first');
                    a.equal(next.row_status, 'superseded');
                    const active = after.facts.canonical_teaching_dictionary_word_metadata.find(n => n.canonical_word_id === m.canonical_word_id && n.row_status === 'active');
                    a.equal(active.stress_pattern, 'primary-unstressed');
                    a.equal(active.syllables, m.syllables);
                    a.equal(active.phoneme_hint, m.phoneme_hint);
                    m.row_status = next.row_status;
                    m.updated_at = next.updated_at;
                }
            }
        }
        const preservation = state.preserve(comparable, after, results.filter(r => r.action === 'merge').map(r => ({ sourceKeys: [r.sourceKey], familyKey: r.retainedKey, revision: r.targetRevision })));
        for (const r of results) {
            if (r.action === 'already_in_staged_history')
                continue;
            const core = (await q('select * from teaching_dictionary_current_core_families where family_key=$1', [r.retainedKey]))[0];
            a(core?.meanings?.length, 'Current reviewed core missing ' + r.word);
            a(core.meanings.some(m => m.sense.id === (r.newMeaningId ?? r.stagingMeaningReused)), 'Reviewed meaning missing ' + r.word);
            if (!r.coreReferenceOnly)
                a((await q('select id from teaching_dictionary_spelling_family_memberships_v1(null,$1)', [[r.sourceKey]])).length, 'Old workbook key missing ' + r.word);
        }
        await q('rollback');
        const receipt = { passed: true, stagingOnly: true, originalBaseline: 'staging-before.private.json', reviewedEntries: results.length, uniqueSourceKeys: new Set(results.map(r => r.sourceKey)).size, mergedEntries: results.filter(r => r.action === 'merge').length, newDictionaryFactSets: results.filter(r => r.newDictionaryFacts).length, newWords: results.filter(r => r.newWord).length, appendedRelatedMeanings: changedMeanings, oldWorkbookKeysVerified: results.filter(r => !r.coreReferenceOnly).length, ...preservation };
        fs.writeFileSync(D + 'final-preservation.json', JSON.stringify(receipt, null, 2));
        console.log(receipt);
    }
    finally {
        await pg.end();
    }
})().catch(e => { console.error(e.stack?.slice(0, 3000)); process.exitCode = 1; });
