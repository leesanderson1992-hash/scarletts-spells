/* Rollback-only staging regression for an explicit family meaning equivalence. */
const fs=require('node:fs'),assert=require('node:assert/strict'),{parseEnv}=require('node:util'),{randomUUID}=require('node:crypto'),{Client}=require('pg');
const env={...process.env,...parseEnv(fs.readFileSync('.env.staging.local','utf8'))};
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');assert(env.SUPABASE_STAGING_DB_URL?.includes('qkpjbajicacbrphthibk'));
const db=new Client({connectionString:env.SUPABASE_STAGING_DB_URL,statement_timeout:20000});
(async()=>{await db.connect();try{await db.query('begin');await db.query('set local jit=off');
 const word='eb2eac94-e63a-5b49-ba7b-0d6e90848daf',old='cry_verb_review_base_family',target='cry_verb_y_ed_base_cry_verb_1_base_family',callout='cry_verb_y_ed_base_cry_verb_2_base_family';
 const set=(await db.query('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word])).rows[0].sense_set;
 const a=set.senses.find(s=>s.id==='review'),b=set.senses.find(s=>s.id==='y-ed-base:cry:verb:1'),p=set.pronunciations.find(p=>p.id===b.pronunciationId);
 const review={kind:'identical_reviewed_base_meaning',oldSense:a,canonicalSense:b,pronunciation:p};
 const check=async(v,oldId='review',newId=b.id)=>(await db.query('select teaching_dictionary_family_base_senses_equivalent($1,$2,$3,$4) valid',[word,oldId,newId,v===null?null:JSON.stringify(v)])).rows[0].valid;
 assert.equal(await check(review),true);assert.equal(await check(null),false);assert.equal(await check(review,'review','y-ed-base:cry:verb:2'),false);
 const forged=structuredClone(review);forged.pronunciation.ipa='/forged/';assert.equal(await check(forged),false);
 const insert=async(source,value)=>db.query('insert into teaching_dictionary_lexical_family_successions(old_family_key,old_revision,canonical_family_key,canonical_revision,canonical_base_word_id,canonical_base_sense_id,reviewed_by,source_reference,equivalence_review) values($1,1,$2,1,$3,$4,$5,$6,$7) on conflict(old_family_key) do nothing',[source,target,word,b.id,env.STAGING_ADMIN_USER_ID,'Rollback-only native guard regression '+randomUUID(),value===null?null:JSON.stringify(value)]);
 const rejected=async(source,value)=>{await db.query('savepoint rejected_case');try{await insert(source,value);assert.fail('Distinct or unreviewed meanings must be rejected');}catch(e){assert.match(e.message,/FAMILY_SUCCESSION_IDENTITY_MISMATCH/);}finally{await db.query('rollback to savepoint rejected_case');await db.query('release savepoint rejected_case');}};
 await rejected(old,null);await rejected(old,forged);const different=structuredClone(review);different.oldSense=set.senses.find(s=>s.id==='y-ed-base:cry:verb:2');await rejected(callout,different);
 await insert(old,review);const row=(await db.query('select canonical_family_key from teaching_dictionary_lexical_family_successions where old_family_key=$1',[old])).rows[0];assert.equal(row.canonical_family_key,target);
 await db.query('rollback');console.log('Identical reviewed base meanings accepted; missing review, distinct call-out meaning and tampering rejected by helper and native succession guard. All changes rolled back.');
}finally{await db.query('rollback').catch(()=>{});await db.end()}})().catch(e=>{console.error(e.stack);process.exitCode=1});
