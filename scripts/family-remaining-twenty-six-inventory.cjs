const fs = require('fs'), a = require('assert/strict'), {Client} = require('pg');
const environment = process.argv[2];
a(['production', 'staging'].includes(environment));
const common = require('./helpers/family-batch-release/common.cjs');
const env = environment === 'production' ? common.env : require('util').parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
const D = 'outputs/adle-family-alignment/remaining-twenty-six-20270101/';
const queue = JSON.parse(fs.readFileSync('outputs/adle-family-alignment/meaning-nineteen-release-20270101/remaining-review-records.json'));
const names = [...new Set([...queue.rows.map(r => r.base), 'be', 'break', 'feed', 'steal', 'come', 'mac', 'cries', 'cried', 'well-being'])];
const project = environment === 'production' ? 'wwohrqtunajrbwxyssjf' : 'qkpjbajicacbrphthibk';
a.equal(env.NEXT_PUBLIC_SUPABASE_URL, 'https://' + project + '.supabase.co');
const pg = new Client({connectionString: environment === 'production' ? env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED : env.SUPABASE_STAGING_DB_URL, connectionTimeoutMillis: 20000, statement_timeout: 60000, query_timeout: 90000, keepAlive: true});
const q = async (s, p) => (await pg.query(s, p)).rows;
(async () => {
  fs.mkdirSync(D, {recursive: true});
  a(!fs.existsSync(D + environment + '-inventory.private.json'), 'Retain the original inventory');
  await pg.connect();
  try {
    await q('begin isolation level repeatable read read only');
    await q('set local jit=off');
    let words = await q("select * from canonical_teaching_dictionary_words where normalised_word=any($1) and row_status='active' and dialect_code='en-GB' order by normalised_word", [names]);
    const keys = queue.rows.map(r => r.familyKey);
    const rawMembers = await q('select * from canonical_teaching_dictionary_lexical_base_family_members where family_key=any($1) order by family_key,revision,canonical_word_id', [keys]);
    const moreIds = rawMembers.map(r => r.canonical_word_id).filter(id => !words.some(w => w.id === id));
    if (moreIds.length) words.push(...await q('select * from canonical_teaching_dictionary_words where id=any($1) order by id', [moreIds]));
    const ids = words.map(w => w.id), out = {environment, project, readOnly: true, at: new Date().toISOString(), sourceQueue: queue.rows, words, rawMembers};
    const wordTables = {
      metadata: 'canonical_teaching_dictionary_word_metadata', globalMorph: 'canonical_teaching_dictionary_word_morphology',
      sentences: 'canonical_teaching_dictionary_dictation_sentences', definitions: 'teaching_dictionary_definition_versions',
      sets: 'teaching_dictionary_reviewed_sense_sets', morph: 'teaching_dictionary_current_sense_morphology',
      memberships: 'teaching_dictionary_current_sense_family_memberships', bindings: 'teaching_dictionary_effective_lesson_sense_bindings',
      support: 'canonical_teaching_dictionary_word_support', verbForms: 'teaching_dictionary_verb_form_versions'
    };
    for (const [label, table] of Object.entries(wordTables)) out[label] = await q('select * from ' + table + ' where canonical_word_id=any($1)', [ids]);
    out.rawFamilies = await q('select * from canonical_teaching_dictionary_lexical_base_families where canonical_base_word_id=any($1) order by family_key,revision', [ids]);
    out.families = await q('select * from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=any($1) order by family_key,revision', [ids]);
    out.grammar = await q('select * from teaching_dictionary_grammatical_relationships where canonical_word_id=any($1) or canonical_base_word_id=any($1)', [ids]);
    out.relationships = await q('select * from teaching_dictionary_reviewed_family_relationships_v1($1)', [ids]);
    out.registryMembers = await q('select * from canonical_teaching_dictionary_base_family_registry_members where canonical_word_id=any($1)', [ids]);
    out.registry = await q('select * from canonical_teaching_dictionary_base_family_registry where id=any($1)', [[...new Set(out.registryMembers.map(r => r.canonical_family_id))]]);
    out.registryAliases = await q('select * from canonical_teaching_dictionary_base_family_registry_aliases where canonical_family_id=any($1)', [[...new Set(out.registryMembers.map(r => r.canonical_family_id))]]);
    const patterns = [...keys, ...ids].map(s => '%' + s + '%');
    out.savedReferences = await q("select id,md5(coalesce(compiled_lesson_snapshot::text,'')) lesson_hash,md5(coalesce(compiled_review_snapshot::text,'')) review_hash from daily_assignments where compiled_lesson_snapshot::text like any($1) or compiled_review_snapshot::text like any($1) order by id", [patterns]);
    out.draftReferences = await q('select * from teaching_dictionary_manager_drafts where canonical_word_id=any($1)', [ids]);
    out.schema = await q("select proname,pg_get_function_identity_arguments(p.oid) args,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname in ('preview_family_disposition_v2','review_family_disposition_v2','preview_admin_family_review_v1','save_admin_family_review_v1','review_teaching_dictionary_multi_sense_csv','retire_reviewed_family_v1') order by proname");
    await q('rollback');
    fs.writeFileSync(D + environment + '-inventory.private.json', JSON.stringify(out), {mode: 0o600, flag: 'wx'});
    console.log({environment, readOnly: true, queueRecords: queue.rows.length, tracedWords: words.length, rawMembers: rawMembers.length, savedReferences: out.savedReferences.length, drafts: out.draftReferences.length});
  } finally { await pg.end(); }
})().catch(e => {console.error(e.stack?.slice(0, 2500)); process.exitCode = 1;});
