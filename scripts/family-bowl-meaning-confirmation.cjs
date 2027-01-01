const fs = require('fs'), a = require('assert/strict'), { Client } = require('pg');
const { randomUUID } = require('crypto');
const common = require('./helpers/family-batch-release/common.cjs');
const D = 'outputs/adle-family-alignment/meaning-split-six-20270101/';
const source = JSON.parse(fs.readFileSync(D + 'bowl-source.private.json'));
const environment = process.argv[2], mode = process.argv[3];
a(['staging', 'production'].includes(environment));
a(['rehearse', 'apply', 'verify'].includes(mode));
const env = environment === 'production' ? common.env : require('util').parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
const actor = environment === 'production' ? common.actor : env.STAGING_ADMIN_USER_ID;
a.equal(env.NEXT_PUBLIC_SUPABASE_URL, 'https://' + (environment === 'production' ? 'wwohrqtunajrbwxyssjf' : 'qkpjbajicacbrphthibk') + '.supabase.co');
const pg = new Client({ connectionString: environment === 'production' ? env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED : env.SUPABASE_STAGING_DB_URL, statement_timeout: 60000 });
const q = async (sql, params) => (await pg.query(sql, params)).rows;
const state = require(environment === 'production' ? './helpers/family-batch-release/state.cjs' : './helpers/admin-family-review/state.cjs');
const key = 'bowl_noun_base_family', verbKey = 'bowl_verb_ing_base_verb_bowl_base_family', sid = 'bowl-container';
const definition = source.production.raw[0].base_meaning;
const ref = 'Current owner-authorised clear-case review: connect the existing Bowl container family to its precise noun meaning. Keep the unrelated roll-a-ball verb family separate; preserve keys, lessons and levelling.';
const reviews = () => q("select id,md5(coalesce(compiled_review_snapshot::text,'')) hash from daily_assignments order by id");
async function write() {
  const s = source[environment], word = (await q('select * from canonical_teaching_dictionary_words where id=$1', [s.word.id]))[0];
  a.deepEqual(common.plain(word), s.word);
  const old = (await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1', [word.id]))[0];
  const { token, ...untokened } = old;
  a.deepEqual(common.plain(untokened), s.set);
  a(!old.sense_set.senses.some(x => x.id === sid));
  if (environment === 'staging') {
    a.equal((await q('select family_key from canonical_teaching_dictionary_lexical_base_families where family_key=$1', [key])).length, 0);
    const copy = { ...source.production.raw[0], canonical_base_word_id: word.id, reviewed_by: actor, source_reference: ref + ' Disposable staging copy of the existing Production record, not a historical attribution.', reviewed_at: new Date().toISOString(), created_at: new Date().toISOString() };
    await q('insert into canonical_teaching_dictionary_lexical_base_families select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1)', [JSON.stringify(copy)]);
  } else a.deepEqual(common.plain(await q('select * from canonical_teaching_dictionary_lexical_base_families where family_key=$1 order by revision', [key])), s.raw);
  const set = structuredClone(old.sense_set);
  set.senses.push({ id: sid, definition, partOfSpeech: 'noun', pronunciationId: set.pronunciations[0].id, exampleSentence: 'She filled the bowl with soup.', exampleTargetWordIndex: 3 });
  const ms = await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1', [word.id]);
  a.deepEqual(common.plain(ms), s.morph);
  const analyses = ms.map(m => ({ senseId: m.sense_id, parts: m.morphology_parts, joins: m.morphology_joins, transformations: m.morphology_transformations, wordSum: m.word_sum, requestedSkillKeys: [] }));
  analyses.push({ senseId: sid, parts: [{ id: 'base', kind: 'base', sourceText: 'bowl', surfaceText: 'bowl', gloss: definition, displayRange: { start: 0, end: 4 } }], joins: [], transformations: [], wordSum: 'bowl → bowl', requestedSkillKeys: [] });
  await q('select review_teaching_dictionary_multi_sense_csv($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), word.id, token, JSON.stringify(set), JSON.stringify(analyses), actor, ref]);
  await q('insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)', [key, word.id, sid, actor, ref]);
  const reuse = (await q("select create_reviewed_free_base_family_from_sense($1,$2,$3,$2,$3,'base','free_base',$4,$5) key", [randomUUID(), word.id, sid, actor, ref]))[0].key;
  a.equal(reuse, key);
  const payload = { coreMeaning: definition, primarySense: sid, senseIds: [sid] };
  const preview = (await q("select preview_admin_family_review_v1($1,'keep',$2,$3) value", [key, JSON.stringify(payload), environment]))[0].value;
  a.deepEqual(preview.blocked, []);
  await q("select save_admin_family_review_v1($1,$2,'keep',$3,$4,$5,$6,$7)", [randomUUID(), key, JSON.stringify(payload), preview.fingerprint, actor, ref, environment]);
  return { word: 'bowl', wordId: word.id, sourceKey: key, meanings: set.senses, targets: [{ wordId: word.id, senseId: sid, componentPartId: 'base', targetFamilyKey: key }, { wordId: word.id, senseId: old.sense_set.senses[0].id, componentPartId: 'base', targetFamilyKey: verbKey }] };
}
async function preserved(before, after) {
  const adjusted = structuredClone(before.state);
  const old = adjusted.facts.teaching_dictionary_reviewed_sense_sets.find(x => x.canonical_word_id === source[environment].word.id);
  const next = after.facts.teaching_dictionary_reviewed_sense_sets.find(x => x.canonical_word_id === old.canonical_word_id);
  for (const sense of old.sense_set.senses) a.deepEqual(next.sense_set.senses.find(s => s.id === sense.id), sense);
  a.deepEqual(next.sense_set.pronunciations, old.sense_set.pronunciations);
  a.equal(next.sense_set.senses.length, old.sense_set.senses.length + 1);
  a.equal(next.sense_set.senses.find(s => s.id === sid).definition, definition);
  Object.assign(old, next);
  const result = state.preserve(adjusted, after);
  a.deepEqual(await reviews(), before.reviewSnapshots);
  a.deepEqual(after.facts.canonical_teaching_dictionary_word_morphology, before.state.facts.canonical_teaching_dictionary_word_morphology);
  a.deepEqual(after.facts.canonical_teaching_dictionary_words, before.state.facts.canonical_teaching_dictionary_words);
  return result;
}
(async () => {
  if (mode === 'apply') {
    a(!fs.existsSync(D + 'bowl-' + environment + '-apply.json'));
    a(JSON.parse(fs.readFileSync(D + 'bowl-' + environment + '-rehearse.json')).passed);
    if (environment === 'production') a(JSON.parse(fs.readFileSync(D + 'bowl-staging-checks.json')).passed);
  }
  await pg.connect();
  try {
    await q(mode === 'verify' ? 'begin isolation level repeatable read read only' : 'begin isolation level repeatable read');
    await q('set local jit=off');
    const before = mode === 'verify' ? JSON.parse(fs.readFileSync(D + 'bowl-' + environment + '-before.private.json')) : { state: await state.capture(q), reviewSnapshots: await reviews() };
    if (mode === 'apply') fs.writeFileSync(D + 'bowl-' + environment + '-before.private.json', JSON.stringify(before), { mode: 0o600, flag: 'wx' });
    const result = mode === 'verify' ? JSON.parse(fs.readFileSync(D + 'bowl-' + environment + '-apply.json')).result : await write();
    const preservation = await preserved(before, await state.capture(q));
    for (const t of result.targets) a.equal((await q("select resolve_reviewed_family_identity_v1($1,$2,'free_base') key", [result.wordId, t.senseId]))[0].key, t.targetFamilyKey);
    a.equal((await q("select * from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=$1 and is_current_family and review_status='approved'", [result.wordId])).length, 2);
    a.equal((await q('select * from teaching_dictionary_current_core_families where family_key=$1', [key]))[0].core_meaning, definition);
    await q(mode === 'apply' ? 'commit' : 'rollback');
    const receipt = { passed: true, environment, readOnly: mode === 'verify', rolledBack: mode !== 'apply', result, preservation, noFamiliesMerged: true, originalVerbFactsAndFamilyUnchanged: true, originalNounKeyReused: true, globalLevellingInputsUnchanged: true };
    fs.writeFileSync(D + 'bowl-' + environment + '-' + mode + '.json', JSON.stringify(receipt, null, 2));
    console.log({ passed: true, environment, mode, preservation });
  } catch (error) { await q('rollback').catch(() => {}); throw error; } finally { await pg.end(); }
})().catch(error => { console.error(error.stack?.slice(0, 5000)); process.exitCode = 1; });
