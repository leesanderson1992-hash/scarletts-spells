/** Compare the former queue and the bounded planner without retaining changes. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import pg from 'pg';
const url=process.env.SUPABASE_STAGING_DB_URL;
assert(url?.includes('qkpjbajicacbrphthibk'),'Disposable staging database required');
const db=new pg.Client({connectionString:url,ssl:{rejectUnauthorized:false}});
const legacy=fs.readFileSync('supabase/migrations/20261201153000_root_review_queue_scoped_reads.sql','utf8');
const legacyFunction=legacy.slice(legacy.indexOf('CREATE OR REPLACE FUNCTION')).replace(/notify pgrst,[\s\S]*$/,'');
const migration=fs.readFileSync('supabase/migrations/20261202160000_bound_non_root_review_queue_planning.sql','utf8').replace(/^begin;\s*/,'').replace(/commit;\s*$/,'');
const skills=['D4_MOR_COMPOUND_WORDS_CLOSED_COMPOUNDS','D4_MOR_COMPOUND_WORDS_SEPARATED_HYPHENATED','D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS'];
await db.connect();
try {
 await db.query('begin');await db.query("set local statement_timeout='45s';set local jit=off");
 await db.query(legacyFunction);
 const before=new Map();
 for(const skill of skills)before.set(skill,(await db.query('select * from teaching_dictionary_lesson_review_queue($1,$2) order by word_id,micro_skill_key',['staging',skill])).rows);
 await db.query(migration);
 for(const skill of skills){
  const result=(await db.query('select * from teaching_dictionary_lesson_review_queue($1,$2) order by word_id,micro_skill_key',['staging',skill])).rows;
  assert.deepEqual(result,before.get(skill),skill+' must preserve every queued word and sense');
  if(result.length){const word=result[0].word_id;assert.deepEqual((await db.query('select * from teaching_dictionary_lesson_review_queue($1,$2,$3) order by word_id,micro_skill_key',['staging',skill,word])).rows,result.filter(row=>row.word_id===word));}
 }
 assert.equal((await db.query("select has_function_privilege('anon','public.teaching_dictionary_lesson_review_queue(text,text,uuid)','EXECUTE') allowed")).rows[0].allowed,false);
 console.log('PASS: bounded compound queue preserves both compound pools, both root languages, word-scoped reads and service-only access.');
}finally{await db.query('rollback').catch(()=>{});await db.end();}
