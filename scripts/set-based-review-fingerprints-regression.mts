/** Rollback-only semantic equivalence proof for the set-based fingerprint RPC. */
import assert from 'node:assert/strict';import fs from 'node:fs';import pg from 'pg';import{randomUUID}from'node:crypto';
const connection=process.env.SUPABASE_STAGING_DB_URL;assert(connection?.includes('qkpjbajicacbrphthibk'));
const sql=new pg.Client({connectionString:connection,statement_timeout:60000});await sql.connect();
try{
 await sql.query('begin');
 const ids=(await sql.query("select canonical_word_id from teaching_dictionary_route_content_versions where canonical_word_id is not null group by canonical_word_id order by canonical_word_id limit 20")).rows.map(row=>row.canonical_word_id);
 ids.push(ids[0],null,randomUUID());
 const expected=(await sql.query('select distinct id word_id,teaching_dictionary_route_dictionary_fingerprint(id) fingerprint from unnest($1::uuid[]) r(id) where id is not null',[ids])).rows;
 await sql.query(fs.readFileSync('supabase/migrations/20261204210000_set_based_review_fingerprints.sql','utf8').replace(/^begin;|commit;\s*$/g,''));
 const start=Date.now(),actual=(await sql.query('select * from teaching_dictionary_route_dictionary_fingerprints($1)',[ids])).rows;const setBasedMs=Date.now()-start;
 const ordered=(rows:typeof actual)=>[...rows].sort((a,b)=>a.word_id.localeCompare(b.word_id));assert.deepEqual(ordered(actual),ordered(expected),'Existing approval hashes must remain byte-identical');
 assert.equal((await sql.query('select * from teaching_dictionary_route_dictionary_fingerprints(null::uuid[])')).rowCount,0);
 assert.equal((await sql.query('select * from teaching_dictionary_route_dictionary_fingerprints(array[]::uuid[])')).rowCount,0);
 const changed=actual.find(row=>row.fingerprint!==null);assert(changed);
 await sql.query('savepoint changed_fact');
 await sql.query("update canonical_teaching_dictionary_words set complexity_band=case when complexity_band='high' then 'low' else 'high' end where id=$1",[changed.word_id]);
 const nextScalar=(await sql.query('select teaching_dictionary_route_dictionary_fingerprint($1) hash',[changed.word_id])).rows[0].hash;
 assert.notEqual(nextScalar,changed.fingerprint,'Changed Dictionary facts must invalidate the old approval hash');
 assert.equal((await sql.query('select * from teaching_dictionary_route_dictionary_fingerprints($1)',[[changed.word_id]])).rows[0].fingerprint,nextScalar);
 await sql.query('rollback to savepoint changed_fact');
 for(const role of ['anon','authenticated'])assert.equal((await sql.query("select has_function_privilege($1,'public.teaching_dictionary_route_dictionary_fingerprints(uuid[])','EXECUTE') allowed",[role])).rows[0].allowed,false);
 console.log({passed:true,uniqueWords:actual.length,identicalLegacyHashes:true,missingDuplicateNullInputs:true,serviceBoundary:true,changedFactsStillInvalidate:true,setBasedMs,transactionRolledBack:true});
}finally{await sql.query('rollback');await sql.end();}
