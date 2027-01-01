const fs = require('fs'), a = require('assert/strict'), {Client} = require('pg');
const environment = process.argv[2];
a(['production', 'staging'].includes(environment));
const common = require('./helpers/family-batch-release/common.cjs');
const env = environment === 'production' ? common.env : require('util').parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
const D = 'outputs/adle-family-alignment/family-closeout-20270101/';
const names = ['cry','cries','cried','desire','desirable','chocolate','the','scissor','scissors','am','is','be',"isn't","I'm",'meter','metre','poten','potential'];
const project = environment === 'production' ? 'wwohrqtunajrbwxyssjf' : 'qkpjbajicacbrphthibk';
a.equal(env.NEXT_PUBLIC_SUPABASE_URL, 'https://' + project + '.supabase.co');
const pg = new Client({connectionString: environment === 'production' ? env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED : env.SUPABASE_STAGING_DB_URL, connectionTimeoutMillis:20000, statement_timeout:60000, query_timeout:90000, keepAlive:true});
pg.on('error', e => console.error('Inventory connection:', e.code));
const q = async (s,p) => (await pg.query(s,p)).rows;
(async()=>{
  fs.mkdirSync(D,{recursive:true}); const file=D+environment+'-inventory.private.json'; a(!fs.existsSync(file),'Keep the frozen inventory');
  await pg.connect(); try {
    await q('begin isolation level repeatable read read only'); await q('set local jit=off');
    const words = await q("select * from canonical_teaching_dictionary_words where normalised_word=any($1) and row_status='active' and dialect_code='en-GB' order by normalised_word",[names]);
    const ids=words.map(w=>w.id), out={environment,project,readOnly:true,at:new Date().toISOString(),words};
    for(const [label,table] of Object.entries({metadata:'canonical_teaching_dictionary_word_metadata',globalMorph:'canonical_teaching_dictionary_word_morphology',sentences:'canonical_teaching_dictionary_dictation_sentences',definitions:'teaching_dictionary_definition_versions',sets:'teaching_dictionary_reviewed_sense_sets',morph:'teaching_dictionary_current_sense_morphology',memberships:'teaching_dictionary_current_sense_family_memberships',bindings:'teaching_dictionary_effective_lesson_sense_bindings',support:'canonical_teaching_dictionary_word_support',verbForms:'teaching_dictionary_verb_form_versions',recordings:'teaching_dictionary_british_recording_versions'})) out[label]=await q('select * from '+table+' where canonical_word_id=any($1)',[ids]);
    out.families=await q('select * from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=any($1) order by family_key,revision',[ids]);
    const keys=out.families.map(f=>f.family_key);
    out.rawMembers=await q('select * from canonical_teaching_dictionary_lexical_base_family_members where family_key=any($1) order by family_key,revision,canonical_word_id',[keys]);
    out.relatedWords=await q('select id,normalised_word from canonical_teaching_dictionary_words where id=any($1)',[out.rawMembers.map(r=>r.canonical_word_id)]);
    out.grammar=await q('select * from teaching_dictionary_grammatical_relationships where canonical_word_id=any($1) or canonical_base_word_id=any($1)',[ids]);
    out.dispositions=await q('select * from teaching_dictionary_family_disposition_versions where family_key=any($1) order by family_key,version',[keys]);
    out.retirements=await q('select * from teaching_dictionary_lexical_family_retirements where family_key=any($1)',[keys]);
    out.drafts=await q('select * from teaching_dictionary_manager_drafts where canonical_word_id=any($1)',[ids]);
    out.allFamilies=await q('select * from teaching_dictionary_families_with_current_meaning order by family_key,revision');
    out.allCoreMemberships=await q('select * from teaching_dictionary_current_sense_family_memberships');
    out.schema=await q("select proname,pg_get_function_identity_arguments(p.oid) args,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname in ('family_disposition_facts_v2','preview_family_disposition_v2','review_family_disposition_v2','preview_admin_family_review_v1','save_admin_family_review_v1','review_teaching_dictionary_multi_sense_csv','review_teaching_dictionary_sense_morphology','review_teaching_dictionary_sense_family_membership','review_teaching_dictionary_pronunciation_change','save_reviewed_irregular_past_choice') order by proname");
    await q('rollback');fs.writeFileSync(file,JSON.stringify(out),{mode:0o600,flag:'wx'});
    console.log({environment,readOnly:true,words:words.length,families:out.families.length,recordings:out.recordings.length});
  } finally {await pg.end();}
})().catch(e=>{console.error(e.stack?.slice(0,2500));process.exitCode=1});
