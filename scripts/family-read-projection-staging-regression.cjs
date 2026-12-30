/* Read-only equivalence and role-boundary checks for word-scoped family reads. */
const fs=require('node:fs'),assert=require('node:assert/strict'),{parseEnv}=require('node:util'),{Client}=require('pg');
const env=parseEnv(fs.readFileSync('.env.staging.local','utf8'));
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
assert(env.SUPABASE_STAGING_DB_URL?.includes('qkpjbajicacbrphthibk'));
const db=new Client({connectionString:env.SUPABASE_STAGING_DB_URL,statement_timeout:20000});
(async()=>{await db.connect();try{await db.query('begin isolation level repeatable read read only');await db.query('set local jit=off');
 const ids=(await db.query("select id from canonical_teaching_dictionary_words where row_status='active' and normalised_word in('actual','port','thermometer','transport','feet','teeth','higher','children') order by id")).rows.map(r=>r.id);
 let rootRows=0;for(const id of ids){const old=(await db.query('select * from teaching_dictionary_root_language_assignments where canonical_word_id=$1 order by family_key,sense_id,micro_skill_key',[id])).rows;
 const next=(await db.query('select * from teaching_dictionary_word_root_language_assignments($1) order by family_key,sense_id,micro_skill_key',[id])).rows;assert.deepEqual(next,old);rootRows+=old.length;}
 const projected=(await db.query("select * from adle_released_inflection_memberships_v1('staging',$1) order by canonical_word_id,micro_skill_key,provenance_id",[ids])).rows;
 await db.query('set local jit=on');
 assert.deepEqual((await db.query("select * from adle_released_inflection_memberships_v1('staging',$1) order by canonical_word_id,micro_skill_key,provenance_id",[ids])).rows,projected);
 const flags=(await db.query("select proname,proconfig from pg_proc where proname in('adle_released_inflection_memberships_v1','adle_released_inflection_memberships_v2','teaching_dictionary_word_root_language_assignments') order by proname")).rows;
 assert.equal(flags.length,3);assert(flags.every(f=>f.proconfig.includes('jit=off')));
 const grants=(await db.query("select has_function_privilege('anon','teaching_dictionary_word_root_language_assignments(uuid)','execute') anon,has_function_privilege('authenticated','teaching_dictionary_word_root_language_assignments(uuid)','execute') authenticated,has_function_privilege('service_role','teaching_dictionary_word_root_language_assignments(uuid)','execute') backend")).rows[0];assert.deepEqual(grants,{anon:false,authenticated:false,backend:true});
 await db.query('rollback');console.log(JSON.stringify({passed:true,readOnly:true,words:ids.length,rootRows,inflectionRows:projected.length,identicalProjections:true,backendOnly:true}));
}finally{await db.query('rollback').catch(()=>{});await db.end();}})().catch(e=>{console.error(e.message);process.exitCode=1});
