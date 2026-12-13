/** Rollback-only proof of the atomic database boundary for every staged suffix. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {SUFFIX_CURRICULUM} from '../lib/adle/morphology/suffix-curriculum';
const url=process.env.SUPABASE_STAGING_DB_URL;
assert(url && new URL(url).username.includes('qkpjbajicacbrphthibk'),'STAGING_DATABASE_REQUIRED');
const db=new pg.Client({connectionString:url});
await db.connect();
try{
 await db.query('begin');
 await db.query(readFileSync('supabase/migrations/20261214013000_align_suffix_intake_route_ownership.sql','utf8'));
 const sub=(await db.query("select id,parent_user_id,child_id from task_submissions where parent_review_status='approved' limit 1")).rows[0];assert(sub);
 const cases=(await db.query(`select distinct on (p.micro_skill_key) p.id profile_id,p.micro_skill_key,w.id word_id,w.normalised_word,m.id member_id
 from canonical_teaching_dictionary_suffix_profiles p join canonical_teaching_dictionary_suffix_members m on m.suffix_profile_id=p.id
 join canonical_teaching_dictionary_words w on w.id=m.canonical_word_id
 where p.micro_skill_key=any($1::text[]) and p.row_status='active' and p.review_status='approved_for_first_exposure'
 and p.production_enabled and m.row_status='active' and m.review_status='approved_for_first_exposure' and m.assignment_eligible
 and w.row_status='active' and w.review_status='approved_for_first_exposure' order by p.micro_skill_key,m.id`,[SUFFIX_CURRICULUM.map(s=>s.key)])).rows;
 assert(cases.length>=15,'Current staged suffix profiles are missing');
 const template=(await db.query("select * from spelling_canonical_mappings where mapping_status='active' and resolver_visibility_status='visible' limit 1")).rows[0];
 let renamed=0;
 for(const item of cases){
  const tag='suffix-intake-rollback:'+randomUUID(),miss='zz'+item.normalised_word;
  const old=({'D4_MOR_SUFFIXES_LY_ALLY':'D4_MOR_SUFFIXES_LY','D4_MOR_SUFFIXES_OUS_IOUS_EOUS':'D4_MOR_SUFFIXES_OUS','D4_MOR_SUFFIXES_ION_NOUNS':'D4_MOR_SUFFIXES_TION'} as Record<string,string>)[item.micro_skill_key]??item.micro_skill_key;
  if(old!==item.micro_skill_key)renamed++;
  const v=(await db.query(`insert into parent_verifications(child_id,parent_user_id,domain_module,source_type,source_entity_id,task_submission_id,suggested_micro_skill_key,decision,verified_micro_skill_key,metadata) values($1,$2,'spelling','canonical_intake_staging_proof',$3,$4,$5,'accepted',$5,$6) returning id`,[sub.child_id,sub.parent_user_id,tag,sub.id,old,{proofTag:tag}])).rows[0];
  const source=(await db.query(`insert into parent_verified_spelling_candidate_mappings(parent_user_id,child_id,parent_verification_id,task_submission_id,source_provenance,reviewed_event_source_entity_id,misspelling_normalized,correct_spelling_normalized,micro_skill_key,candidate_status,promotion_scope,metadata) values($1,$2,$3,$4,'lesson_submission_parent_added_missed_word',$5,$6,$7,$8,'parent_local_promoted','parent_local',$9) returning id`,[sub.parent_user_id,sub.child_id,v.id,sub.id,tag,miss,item.normalised_word,old,{proofTag:tag}])).rows[0];
  const mapping={...template,id:randomUUID(),misspelling_normalized:miss,correct_spelling_normalized:item.normalised_word,micro_skill_key:item.micro_skill_key,replacement_mapping_id:null,metadata:{proofTag:tag}};
  await db.query('insert into spelling_canonical_mappings select (jsonb_populate_record(null::spelling_canonical_mappings,$1::jsonb)).*',[JSON.stringify(mapping)]);
  const args=[sub.child_id,item.word_id,item.micro_skill_key,source.id,mapping.id,miss,item.normalised_word,tag,'2026-12-13','dynamic_affix_word_lab','v3'];
  const persist=()=>db.query('select * from adle_persist_canonical_intake($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',args);
  await persist(); const retry=await persist();assert.equal(retry.rows[0].inserted,false);
  const receipt=(await db.query('select candidate_state,route_id,route_version from adle_canonical_intake_candidates where source_candidate_mapping_id=$1',[source.id])).rows[0];
  assert.equal(receipt.candidate_state,'activated');assert.equal(receipt.route_id,'dynamic_affix_word_lab');assert.equal(receipt.route_version,'v3');
  await db.query('savepoint reject_unapproved');await db.query('update canonical_teaching_dictionary_suffix_members set assignment_eligible=false where id=$1',[item.member_id]);
  await assert.rejects(persist(),/not an exact production-ready profile member/);await db.query('rollback to savepoint reject_unapproved');
 }
 await db.query('rollback');console.log(JSON.stringify({passed:true,currentSuffixKeys:cases.length,renamedSources:renamed,atomicQueueAdmission:true,retryNoDuplicates:true,unapprovedMemberRejected:true,rolledBack:true}));
}finally{await db.query('rollback').catch(()=>{});await db.end();}
