import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import pg from 'pg';

// Actual staging SQL proof; all fixture changes and the migration roll back.
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
assert(process.env.SUPABASE_STAGING_DB_URL?.includes('qkpjbajicacbrphthibk'));
async function main(){
const db=new pg.Client({connectionString:process.env.SUPABASE_STAGING_DB_URL});
await db.connect();
try {
 await db.query('begin');
 await db.query(fs.readFileSync('supabase/migrations/20261222171000_reuse_current_candidate_approvals.sql','utf8').replace(/^begin;\s*/,'').replace(/commit;\s*$/,''));
 const rows=(await db.query(`select d.* from teaching_dictionary_current_candidate_decisions d
 join canonical_teaching_dictionary_words w on w.id=d.canonical_word_id
 where d.environment_key='staging' and d.micro_skill_key='D4_INF_PAST_TENSE_ED_REGULAR'
 and d.action='approve' and w.normalised_word=any($1) order by w.normalised_word`,[['allowed','annoyed','reported']])).rows;
 assert.equal(rows.length,3);
 for(const row of rows){
  const count=async()=>Number((await db.query('select count(*) n from teaching_dictionary_candidate_decision_events where environment_key=$1 and canonical_word_id=$2 and micro_skill_key=$3 and sense_id=$4',[row.environment_key,row.canonical_word_id,row.micro_skill_key,row.sense_id])).rows[0].n);
  const review=async(facts:unknown)=>db.query(`select reconcile_teaching_dictionary_bulk_review_v6(
   $1,$2,'{}'::uuid[],'{}'::uuid[],$3::uuid[],'{}'::uuid[],'{}'::uuid[],
   $4::jsonb,$5::uuid,$6::uuid,null,$7,$8::jsonb,'teaching_dictionary_import')`,
   [row.environment_key,row.micro_skill_key,[row.canonical_word_id],JSON.stringify({[row.canonical_word_id]:row.sense_id}),process.env.STAGING_ADMIN_USER_ID,randomUUID(),row.rule_revision,JSON.stringify({[row.canonical_word_id]:facts})]);
  const original=await count();
  await review(row.fact_snapshot);await review(row.fact_snapshot);
  assert.equal(await count(),original,'Different retry request IDs must reuse the same approval');
  await db.query('savepoint stale');
  await assert.rejects(review({...row.fact_snapshot,morphologyId:randomUUID()}),/TEACHING_CANDIDATE_FACTS_STALE/);
  await db.query('rollback to savepoint stale');
  await db.query('savepoint withdrawn');
  await db.query(`insert into teaching_dictionary_candidate_decision_events
   (environment_key,canonical_word_id,micro_skill_key,sense_id,action,rule_revision,request_id,reviewed_by,source_kind)
   values($1,$2,$3,$4,'withdraw',$5,$6,$7,'teaching_dictionary_import')`,
   [row.environment_key,row.canonical_word_id,row.micro_skill_key,row.sense_id,row.rule_revision,randomUUID(),process.env.STAGING_ADMIN_USER_ID]);
  await review(row.fact_snapshot);
  assert.equal(await count(),original+2,'A withdrawal must require a fresh approval');
  await review(row.fact_snapshot);assert.equal(await count(),original+2);
  await db.query('rollback to savepoint withdrawn');
 }
 const privileges=(await db.query(`select has_function_privilege('anon',oid,'execute') anon,
 has_function_privilege('authenticated',oid,'execute') authenticated,has_function_privilege('service_role',oid,'execute') service
 from pg_proc where pronamespace='public'::regnamespace and proname='reconcile_teaching_dictionary_bulk_review_v6'`)).rows;
 assert.deepEqual(privileges,[{anon:false,authenticated:false,service:true}]);
 await db.query('rollback');
 console.log('Candidate approval retry: repeated requests reuse approvals; stale facts rejected; withdrawal needs new approval; service-only privileges preserved (staging rollback).');
} finally {await db.query('rollback').catch(()=>{});await db.end();}

}
main().catch(error=>{console.error(error);process.exitCode=1;});
