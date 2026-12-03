// Every fixture mutation and the candidate migration are rolled back.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseEnv} from 'node:util';
import pg from 'pg';
const e=parseEnv(fs.readFileSync('.env.staging.local','utf8'));
assert.equal(e.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
assert(e.SUPABASE_STAGING_DB_URL?.includes('qkpjbajicacbrphthibk'));
const db=new pg.Client({connectionString:e.SUPABASE_STAGING_DB_URL,ssl:{rejectUnauthorized:false}});
await db.connect();
try {
  await db.query('begin');
  const migration=fs.readFileSync('supabase/migrations/20261203100000_preserve_lesson_wording_approvals.sql','utf8');
  const installed=await db.query("select to_regprocedure('public.revalidate_teaching_dictionary_lesson_wording()') found");
  if(!installed.rows[0].found)await db.query(migration.replace(/^begin;\s*/,'').replace(/commit;\s*$/,''));
  const {rows:[fixture]}=await db.query(`select b.*,s.sense_set
    from teaching_dictionary_effective_lesson_sense_bindings b
    join teaching_dictionary_reviewed_sense_sets s using(canonical_word_id)
    join canonical_teaching_dictionary_words w on w.id=b.canonical_word_id
    where b.environment_key='staging' and w.display_word='imperfect'
      and s.sense_set->'senses' @> jsonb_build_array(b.sense_snapshot)
      and b.pronunciation_snapshot is not null limit 1`);
  assert(fixture,'Disposable prefix staging fixture must have a current binding');
  const key=[fixture.canonical_word_id,fixture.environment_key,fixture.micro_skill_key,fixture.sense_id];
  const binding=async()=>(await db.query(`select sense_snapshot,pronunciation_snapshot,reviewed_by,reviewed_at,withdrawn_at
    from teaching_dictionary_lesson_sense_bindings where canonical_word_id=$1 and environment_key=$2
      and micro_skill_key=$3 and sense_id=$4`,key)).rows[0];
  const before=await binding();
  const edit=async(kind,mutate)=>{
    const set=structuredClone(fixture.sense_set);mutate(set.senses.find(s=>s.id===fixture.sense_id),set);
    await db.query("select set_config('app.teaching_sense_wording_id',$1,true)",[kind==='wording'?fixture.sense_id:'']);
    await db.query('update teaching_dictionary_reviewed_sense_sets set sense_set=$2,reviewed_at=clock_timestamp() where canonical_word_id=$1',[fixture.canonical_word_id,set]);
    return set.senses.find(s=>s.id===fixture.sense_id);
  };
  await db.query('savepoint unchanged');
  const wording=await edit('wording',s=>s.definition+=' (reviewed wording proof)');
  assert.deepEqual((await binding()).sense_snapshot,wording);
  assert.equal((await binding()).reviewed_by,before.reviewed_by);
  assert.equal((await binding()).reviewed_at.toISOString(),before.reviewed_at.toISOString());
  await edit('wording',s=>s.definition+=' Second wording edit.');
  assert.notDeepEqual((await binding()).sense_snapshot,wording,'Sequential wording edits must retain continuity');
  await db.query('rollback to savepoint unchanged');
  await edit('meaning',s=>s.definition='A genuinely different reviewed meaning.');
  assert.deepEqual(await binding(),before,'A semantic change must not renew lesson meaning approval');
  await db.query('rollback to savepoint unchanged');
  await edit('wording',(s,set)=>{s.definition+=' Wording.';set.pronunciations.find(p=>p.id===s.pronunciationId).ipa='/changed/';});
  assert.deepEqual(await binding(),before,'A pronunciation change cannot borrow definition-only approval');
  await db.query('rollback to savepoint unchanged');
  await db.query(`update teaching_dictionary_lesson_sense_bindings set withdrawn_at=now()
    where canonical_word_id=$1 and environment_key=$2 and micro_skill_key=$3 and sense_id=$4`,key);
  await edit('wording',s=>s.definition+=' Wording.');
  assert.deepEqual((await binding()).sense_snapshot,before.sense_snapshot,'Withdrawn choices cannot be revived');
  await db.query('rollback');
  console.log(JSON.stringify({passed:true,wording:true,sequentialEdits:true,originalApprovalPreserved:true,
    semanticChangeHeld:true,pronunciationChangeHeld:true,withdrawalPreserved:true,rolledBack:true}));
} finally {await db.query('rollback').catch(()=>{});await db.end();}
