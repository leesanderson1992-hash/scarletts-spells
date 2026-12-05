import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
const url=process.env.SUPABASE_STAGING_DB_URL;
assert(url?.includes('qkpjbajicacbrphthibk'),'Staging only');
const db=new pg.Client({connectionString:url});
await db.connect();
try {
 await db.query('begin');
 await db.query(readFileSync('supabase/migrations/20261205090000_dictionary_pronunciation_sync.sql','utf8').replace(/^begin;|commit;\s*$/g,''));
 const actor=process.env.STAGING_ADMIN_USER_ID;assert(actor);
 const word=(await db.query("select id from canonical_teaching_dictionary_words where normalised_word='comfortable' and row_status='active'")).rows[0];assert(word);
 const immutableBefore=(await db.query('select id,payload from teaching_dictionary_manager_drafts where id in(select draft_id from teaching_dictionary_manager_publications where canonical_word_id=$1) order by id',[word.id])).rows;
 const before=(await db.query('select sense_set,reviewed_at::text reviewed_at from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word.id])).rows[0];
 const set={senses:[{id:'fixture-primary',definition:'Disposable pronunciation sync fixture.',partOfSpeech:'adjective',pronunciationId:'primary',dictationSentence:'This chair feels comfortable.',dictationTargetTokenIndex:3}],pronunciations:[{id:'primary',ipa:'/ˈkʌm.fə.tə.bəl/',spokenSyllableCount:4,stressPattern:'primary-unstressed-unstressed-unstressed'}]};
 async function draft(senseSet:unknown,divisions='com·for·ta·ble'){
  const id=randomUUID();await db.query("insert into teaching_dictionary_manager_drafts(id,canonical_word_id,normalised_word,dialect_code,payload,source_kind,source_reference,created_by) values($1,$2,'comfortable','en-GB',$3,'manual','Disposable pronunciation sync regression',$4)",[id,word.id,{displayWord:'comfortable',senseSet,writtenSyllableBreakdown:divisions},actor]);return id;
 }
 async function approve(id:string,expected:unknown,sense='fixture-primary'){
  await db.query('select review_teaching_dictionary_pronunciation_change($1,$2,$3,$4,$5)',[id,actor,expected,sense,'meaning']);
 }
 async function active(){return(await db.query("select id,phoneme_hint,syllables,stress_pattern,written_syllable_breakdown,source_metadata from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active'",[word.id])).rows;}
 const id=await draft(set);await approve(id,before?.reviewed_at??null);const current=await active();assert.equal(current.length,1);assert.equal(current[0].phoneme_hint,set.pronunciations[0].ipa);assert.equal(current[0].syllables,'4');assert.equal(current[0].stress_pattern,set.pronunciations[0].stressPattern);assert.equal(current[0].written_syllable_breakdown,'com·for·ta·ble');
 const approved=(await db.query('select sense_set,reviewed_at::text reviewed_at from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word.id])).rows[0];
 await approve(id,before?.reviewed_at??null);assert.equal((await active())[0].id,current[0].id,'Retry creates no extra metadata record');
 const bad=structuredClone(set);bad.pronunciations[0].ipa='/changed/';const badId=await draft(bad,'invalid');await db.query('savepoint invalid_divisions');await assert.rejects(approve(badId,approved.reviewed_at),/WRITTEN_SYLLABLE_BREAKDOWN_WORD_MISMATCH/);await db.query('rollback to savepoint invalid_divisions');assert.equal((await active())[0].id,current[0].id,'Invalid divisions roll back pronunciation metadata');assert.deepEqual((await db.query('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word.id])).rows[0].sense_set,set,'Invalid divisions roll back sense approval too');
 await db.query('savepoint stale_form');await assert.rejects(approve(badId,null),/TEACHING_MEANING_REVIEW_STALE/);await db.query('rollback to savepoint stale_form');
 const multi={senses:[{...set.senses[0],pronunciationId:'short'},{...set.senses[0],id:'fixture-other',pronunciationId:'long'}],pronunciations:[{id:'short',ipa:'/lɪv/',spokenSyllableCount:1,stressPattern:'primary'},{id:'long',ipa:'/laɪv/',spokenSyllableCount:1,stressPattern:'primary'}]};const mid=await draft(multi,'comfortable');await approve(mid,approved.reviewed_at,'fixture-other');assert.equal((await active())[0].phoneme_hint,'/lɪv/','Compatibility metadata follows primary sense, not the other selected pronunciation');assert.deepEqual((await db.query('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word.id])).rows[0].sense_set,multi,'Distinct sense pronunciations are retained');
 await db.query("update canonical_teaching_dictionary_word_metadata set phoneme_hint='/stale/' where canonical_word_id=$1 and row_status='active'",[word.id]);const reviewsBefore=(await db.query('select reviewed_at::text reviewed_at from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word.id])).rows[0].reviewed_at;await db.query('select review_dictionary_written_divisions($1,$2,$3)',[word.id,'comfortable',actor]);assert.equal((await active())[0].phoneme_hint,'/lɪv/','Same-division save repairs old metadata without another sense approval');assert.deepEqual((await db.query('select reviewed_at::text reviewed_at from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word.id])).rows[0].reviewed_at,reviewsBefore);
 assert.deepEqual((await db.query('select id,payload from teaching_dictionary_manager_drafts where id in(select draft_id from teaching_dictionary_manager_publications where canonical_word_id=$1) order by id',[word.id])).rows,immutableBefore,'Published payloads remain immutable');
 for(const fn of ['sync_teaching_dictionary_pronunciation_metadata(uuid,uuid)','review_teaching_dictionary_pronunciation_change(uuid,uuid,timestamptz,text,text)'])for(const role of ['anon','authenticated'])assert.equal((await db.query('select has_function_privilege($1,$2,$3) ok',[role,fn,'execute'])).rows[0].ok,false);
 await db.query('rollback');mkdirSync('outputs/pronunciation-sync-comfortable-20261205',{recursive:true});const report={passed:true,atomicApproval:true,retryIdempotent:true,invalidDivisionsRollback:true,staleFormRejected:true,multiplePronunciationsPreserved:true,repairWithoutReapproval:true,publishedSnapshotsUnchanged:true,serviceOnly:true,transactionRolledBack:true};writeFileSync('outputs/pronunciation-sync-comfortable-20261205/sync-regression.json',JSON.stringify(report,null,2));console.log(report);
} finally {await db.query('rollback').catch(()=>{});await db.end();}
