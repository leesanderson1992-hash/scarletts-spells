const fs = require('fs');
const a = require('assert/strict');
const { Client } = require('pg');
const { parseEnv } = require('util');
const { createHash } = require('crypto');
const production = require('./helpers/family-batch-release/common.cjs');
const stageEnv = parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
const environment = process.argv[2], mode = process.argv[3];
a(['production', 'staging'].includes(environment));
a(['rehearse', 'apply', 'verify'].includes(mode));
const D = 'outputs/adle-family-alignment/meaning-split-six-20270101/';
const plan = JSON.parse(fs.readFileSync(D + 'reviewed-plan.private.json'));
const source = JSON.parse(fs.readFileSync(D + 'production-source.private.json'));
const initialStage = JSON.parse(fs.readFileSync(D + 'staging-source.private.json'));
const env = environment === 'production' ? production.env : stageEnv;
const project = environment === 'production' ? 'wwohrqtunajrbwxyssjf' : 'qkpjbajicacbrphthibk';
a.equal(env.NEXT_PUBLIC_SUPABASE_URL, 'https://' + project + '.supabase.co');
const actor = environment === 'production' ? production.actor : stageEnv.STAGING_ADMIN_USER_ID;
const pg = new Client({ connectionString: environment === 'production' ? env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED : env.SUPABASE_STAGING_DB_URL, statement_timeout: 60000, connectionTimeoutMillis: 20000 });
const q = async (s, p) => (await pg.query(s, p)).rows;
const plain = v => JSON.parse(JSON.stringify(v));
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const state = require(environment === 'production' ? './helpers/family-batch-release/state.cjs' : './helpers/admin-family-review/state.cjs');
const reviewSnapshots = () => q("select id,md5(coalesce(compiled_review_snapshot::text,'')) hash from daily_assignments order by id");

async function seedStage(e) {
  let w = (await q("select * from canonical_teaching_dictionary_words where normalised_word=$1 and row_status='active' and dialect_code='en-GB'", [e.word]))[0];
  if (!w) {
    const template = (await q("select * from canonical_teaching_dictionary_words where normalised_word='actual' and row_status='active' limit 1"))[0];
    w = { ...source.words.find(w => w.id === e.wordId), import_batch_id: template.import_batch_id, source_id: template.source_id, source_sheet: 'Owner-authorised family batch staging mirror', source_row_hash: hash(['six-meaning-split', e.wordId]), source_use_note: 'Disposable mirror of the approved meaning split; no learner or lesson assignment' };
    await q('insert into canonical_teaching_dictionary_words select * from jsonb_populate_record(null::canonical_teaching_dictionary_words,$1)', [JSON.stringify(w)]);
  }
  if (!(await q('select family_key from canonical_teaching_dictionary_lexical_base_families where family_key=$1', [e.sourceKey])).length) {
    const originalMorph = source.globalMorph.find(m => m.canonical_word_id === e.wordId);
    const provenanceMorph = { ...originalMorph, id: e.requests.anchor, import_batch_id: w.import_batch_id, canonical_word_id: w.id,
      source_sheet: 'Owner-authorised mixed-family staging provenance',
      source_use_note: 'Source dependency for the disposable older-key fixture; archived after the atomic split' };
    await q('insert into canonical_teaching_dictionary_word_morphology select * from jsonb_populate_record(null::canonical_teaching_dictionary_word_morphology,$1)', [JSON.stringify(provenanceMorph)]);
    for (const raw of source.rawFamilies.filter(f => f.family_key === e.sourceKey)) {
      const row = { ...raw, canonical_base_word_id: w.id, canonical_base_sense_id: null, review_status: 'draft', reviewed_by: actor, reviewed_at: new Date().toISOString(), created_at: new Date().toISOString(), source_reference: 'Owner-authorised disposable staging copy of the mixed source record; not an attribution of this review to the earlier reviewer' };
      await q('insert into canonical_teaching_dictionary_lexical_base_families select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1)', [JSON.stringify(row)]);
    }
    for (const raw of source.rawMembers.filter(m => m.family_key === e.sourceKey)) {
      a.equal(raw.canonical_word_id, e.wordId);
      await q('insert into canonical_teaching_dictionary_lexical_base_family_members select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_family_members,$1)', [JSON.stringify({ ...raw, canonical_word_id: w.id, canonical_morphology_id: e.requests.anchor })]);
    }
    await q("update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1 and review_status='draft'", [e.sourceKey]);
  }
  return w;
}

async function saveCore(e, word, sense, key, request) {
  const payload = { coreMeaning: sense.definition, primarySense: sense.id, senseIds: [sense.id] };
  const preview = (await q('select preview_admin_family_review_v1($1,\'keep\',$2,$3) value', [key, JSON.stringify(payload), environment]))[0].value;
  a.deepEqual(preview.blocked, []);
  await q('select save_admin_family_review_v1($1,$2,\'keep\',$3,$4,$5,$6,$7)', [request, key, JSON.stringify(payload), preview.fingerprint, actor, 'Owner-approved distinct meaning: ' + e.word + '. Preserve original keys, other meanings, lessons and levelling.', environment]);
}

async function disposition(e, mappings, request, reason) {
  const preview = (await q('select preview_family_disposition_v2($1,$2) value', [e.sourceKey, JSON.stringify(mappings)]))[0].value;
  const version = (await q('select review_family_disposition_v2($1,$2,$3,$4,$5,$6,$7) version', [request, e.sourceKey, preview.version, JSON.stringify(mappings), actor, reason, preview.fingerprint]))[0].version;
  return version;
}

async function split(e) {
  const w = environment === 'staging' ? await seedStage(e) : (await q('select * from canonical_teaching_dictionary_words where id=$1', [e.wordId]))[0];
  a(w && w.normalised_word === e.word);
  if (environment === 'production') {
    const meta = (await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active'", [w.id]))[0];
    const morph = (await q("select * from canonical_teaching_dictionary_word_morphology where canonical_word_id=$1 and row_status='active'", [w.id]))[0];
    const raw = (await q('select * from canonical_teaching_dictionary_lexical_base_families where family_key=$1 order by revision desc limit 1', [e.sourceKey]))[0];
    a.equal(hash({ w, meta, morph, raw }), e.sourceHash, 'Source changed: ' + e.word);
    a.equal((await q('select * from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1', [w.id])).length, 0);
  }
  a.equal((await q('select id from teaching_dictionary_current_sense_family_memberships where family_key=$1', [e.sourceKey])).length, 0);
  a.equal((await q('select * from teaching_dictionary_lexical_family_retirements where family_key=$1', [e.sourceKey])).length, 0);
  const existing = (await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1', [w.id]))[0];
  const set = existing ? structuredClone(existing.sense_set) : { senses: [], pronunciations: [] };
  if (!existing) {
    const meta = source.metadata.find(m => m.canonical_word_id === e.wordId);
    set.pronunciations.push({ id: 'meaning-review-british:' + w.id, ipa: meta.phoneme_hint, spokenSyllableCount: Number(meta.syllables), stressPattern: meta.stress_pattern });
  }
  const norm = s => String(s).toLowerCase().replace(/[.!]/g, '').trim();
  const senses = e.meanings.map(s => {
    const same = set.senses.find(old => norm(old.definition) === norm(s.definition) && old.partOfSpeech === s.partOfSpeech);
    if (same) return same;
    a(!set.senses.some(old => old.id === s.id));
    const added = { ...s, pronunciationId: set.pronunciations[0].id };
    set.senses.push(added);
    return added;
  });
  const oldAnalyses = await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1', [w.id]);
  const analyses = oldAnalyses.map(m => ({ senseId: m.sense_id, parts: m.morphology_parts, joins: m.morphology_joins, transformations: m.morphology_transformations, wordSum: m.word_sum, requestedSkillKeys: [] }));
  for (const sense of senses) if (!analyses.some(m => m.senseId === sense.id)) analyses.push({ senseId: sense.id, parts: [{ id: 'base', kind: 'base', sourceText: e.word, surfaceText: w.display_word, gloss: sense.definition, displayRange: { start: 0, end: w.display_word.length } }], joins: [], transformations: [], wordSum: e.word + ' → ' + w.display_word, requestedSkillKeys: [] });
  const reference = JSON.stringify({ authority: plan.ownerAuthority, review: 'Current named review of the two owner-approved meaning groups; not a historical reviewer attribution', sourceIds: e.sourceIds, sourceHash: e.sourceHash, noLessonOrGroupAssignment: true });
  await q('select review_teaching_dictionary_multi_sense_csv($1,$2,$3,$4,$5,$6,$7)', [e.requests.facts, w.id, existing?.token ?? null, JSON.stringify(set), JSON.stringify(analyses), actor, reference]);
  // This pointer is preparation within the atomic split, never a published
  // narrowing of the mixed record. Both final destinations are recorded below.
  await q('insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)', [e.sourceKey, w.id, senses[0].id, actor, reference + '; atomic split preparation, original mixed record retained under History']);
  const create = async (sense, request) => {
    const m = (await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2', [w.id, sense.id]))[0];
    const part = m.morphology_parts.find(p => p.kind === 'base' && p.sourceText.toLowerCase() === e.word && p.surfaceText === w.display_word);
    a(part);
    const key = (await q("select create_reviewed_free_base_family_from_sense($1,$2,$3,$2,$3,$4,'free_base',$5,$6) key", [request, w.id, sense.id, part.id, actor, reference]))[0].key;
    a(key && key !== e.sourceKey);
    return { wordId: w.id, senseId: sense.id, componentPartId: part.id, targetFamilyKey: key };
  };
  const second = await create(senses[1], e.requests.second);
  await disposition(e, [second], e.requests.prepare, 'Owner-approved split preparation inside one transaction; keep the original mixed record while completing both reviewed destinations.');
  const first = await create(senses[0], e.requests.first);
  a.notEqual(first.targetFamilyKey, second.targetFamilyKey);
  await saveCore(e, w, senses[0], first.targetFamilyKey, e.requests.coreFirst);
  await saveCore(e, w, senses[1], second.targetFamilyKey, e.requests.coreSecond);
  const version = await disposition(e, [first, second], e.requests.final, 'Owner-approved two distinct meaning families for ' + e.word + '. Older keys resolve by exact meaning; ambiguous older rows need a choice. Existing lessons and levelling stay intact.');
  if (environment === 'staging') await q("update canonical_teaching_dictionary_word_morphology set row_status='retired' where id=$1 and source_sheet='Owner-authorised mixed-family staging provenance'", [e.requests.anchor]);
  return { word: e.word, wordId: w.id, sourceKey: e.sourceKey, version, meanings: senses, targets: [first, second] };
}

async function verifyTargets(results) {
  for (const r of results) {
    const old = (await q('select * from teaching_dictionary_families_with_current_meaning where family_key=$1 order by revision desc limit 1', [r.sourceKey]))[0];
    a(!old.is_current_family && old.review_status === 'retired');
    const noContext = (await q('select resolve_family_disposition_v2($1) value', [r.sourceKey]))[0].value;
    a(noContext.handled && noContext.needsMeaningReview && !noContext.target);
    for (const t of r.targets) {
      a.equal((await q('select resolve_family_disposition_v2($1,$2,$3,$4) value', [r.sourceKey, r.wordId, t.senseId, t.componentPartId]))[0].value.target, t.targetFamilyKey);
      a.equal((await q("select resolve_reviewed_family_identity_v1($1,$2,'free_base') key", [r.wordId, t.senseId]))[0].key, t.targetFamilyKey);
      a((await q('select reviewed_core_family_accepts_meaning_v1($1,$2,$3) accepted', [t.targetFamilyKey, r.wordId, t.senseId]))[0].accepted);
    }
    const current = await q("select distinct family_key from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=$1 and is_current_family and review_status='approved' and base_kind='free_base'", [r.wordId]);
    a.equal(current.length, 2);
  }
}

async function preserve(before, after, oldReviews) {
  const comparable = structuredClone(before);
  for (const old of comparable.facts.teaching_dictionary_reviewed_sense_sets) {
    const next = after.facts.teaching_dictionary_reviewed_sense_sets.find(n => n.canonical_word_id === old.canonical_word_id);
    if (JSON.stringify(old) !== JSON.stringify(next)) {
      a(environment === 'staging' && initialStage.words.some(w => w.id === old.canonical_word_id && w.normalised_word === 'bat'));
      for (const sense of old.sense_set.senses) a.deepEqual(next.sense_set.senses.find(s => s.id === sense.id), sense);
      a.deepEqual(next.sense_set.pronunciations, old.sense_set.pronunciations);
      a.equal(next.sense_set.senses.length, old.sense_set.senses.length + 1);
      Object.assign(old, next);
    }
  }
  const preserved = state.preserve(comparable, after);
  a.deepEqual(await reviewSnapshots(), oldReviews);
  if (environment === 'production') a.deepEqual(after.facts.canonical_teaching_dictionary_word_morphology, before.facts.canonical_teaching_dictionary_word_morphology);
  else {
    const added = after.facts.canonical_teaching_dictionary_word_morphology.filter(m => !before.facts.canonical_teaching_dictionary_word_morphology.some(old => old.id === m.id));
    for (const m of added) a(m.row_status === 'retired' && m.source_sheet === 'Owner-authorised mixed-family staging provenance' && plan.entries.some(e => e.requests.anchor === m.id));
    a.deepEqual(after.facts.canonical_teaching_dictionary_word_morphology.filter(m => m.row_status === 'active'), before.facts.canonical_teaching_dictionary_word_morphology.filter(m => m.row_status === 'active'));
  }
  if (environment === 'production') a.equal(after.facts.canonical_teaching_dictionary_words.length, before.facts.canonical_teaching_dictionary_words.length);
  return { ...preserved, reviewSnapshotsPreserved: true, globalLevellingInputsUnchanged: true };
}

(async () => {
  if (mode === 'apply') {
    a(!fs.existsSync(D + environment + '-apply.json'));
    a(JSON.parse(fs.readFileSync(D + environment + '-rehearse.json')).passed);
    if (environment === 'production') {
      a(JSON.parse(fs.readFileSync(D + 'staging-native.json')).passed);
      a(JSON.parse(fs.readFileSync(D + 'staging-workbooks.json')).passed);
    }
  }
  await pg.connect();
  try {
    await q(mode === 'verify' ? 'begin isolation level repeatable read read only' : 'begin isolation level repeatable read');
    await q('set local jit=off');
    await q("set local lock_timeout='5s'");
    if (mode === 'verify') {
      const before = JSON.parse(fs.readFileSync(D + environment + '-before.private.json'));
      const applied = JSON.parse(fs.readFileSync(D + environment + '-apply.json'));
      const after = await state.capture(q);
      const preservation = await preserve(before.state, after, before.reviewSnapshots);
      await verifyTargets(applied.results);
      await q('rollback');
      const report = { passed: true, readOnly: true, environment, results: applied.results, preservation };
      fs.writeFileSync(D + environment + '-verify.json', JSON.stringify(report, null, 2));
      console.log({ passed: true, environment, reviewedWords: applied.results.length, preservation });
      return;
    }
    const before = await state.capture(q), oldReviews = await reviewSnapshots();
    if (mode === 'apply') fs.writeFileSync(D + environment + '-before.private.json', JSON.stringify({ state: before, reviewSnapshots: oldReviews }), { mode: 0o600, flag: 'wx' });
    const results = [];
    for (const e of plan.entries) {
      results.push(await split(e));
      console.log({ environment, mode, word: e.word, passed: true });
    }
    const after = await state.capture(q), preservation = await preserve(before, after, oldReviews);
    await verifyTargets(results);
    await q(mode === 'apply' ? 'commit' : 'rollback');
    const report = { passed: true, environment, rolledBack: mode === 'rehearse', results, preservation, noNewProductionWords: environment === 'production', wordSkillAssignments: 0 };
    fs.writeFileSync(D + environment + '-' + mode + '.json', JSON.stringify(report, null, 2));
    console.log({ passed: true, environment, mode, reviewedWords: results.length, currentMeaningFamilies: results.length * 2, preservation });
  } catch (e) { await q('rollback').catch(() => {}); throw e; }
  finally { await pg.end(); }
})().catch(e => { console.error(e.stack?.slice(0, 6000)); process.exitCode = 1; });
