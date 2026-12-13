/** Rollback-only staging proof. Never accepts a Production connection. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import pg from 'pg';
const url=process.env.SUPABASE_STAGING_DB_URL;
assert(url && new URL(url).username.includes('qkpjbajicacbrphthibk'),'STAGING_DATABASE_REQUIRED');
const db=new pg.Client({connectionString:url});
await db.connect();
try {
 await db.query('begin');
 await db.query('create temporary table before_family_memberships as select * from teaching_dictionary_current_sense_family_memberships');
 if(!(await db.query("select 1 from supabase_migrations.schema_migrations where version='20261214010000'")).rowCount) await db.query(readFileSync('supabase/migrations/20261214010000_reconcile_intake_readiness_events_and_family_lookup.sql','utf8'));
 if(!(await db.query("select 1 from supabase_migrations.schema_migrations where version='20261214012000'")).rowCount) await db.query(readFileSync('supabase/migrations/20261214012000_recheck_published_words_and_support_dependencies.sql','utf8'));
 assert.equal((await db.query(`select count(*)::int n from ((select * from before_family_memberships except select * from teaching_dictionary_current_sense_family_memberships) union all (select * from teaching_dictionary_current_sense_family_memberships except select * from before_family_memberships)) delta`)).rows[0].n,0,'Membership semantics changed');
 const source=(await db.query(`select s.id task_submission_id,s.parent_user_id,s.child_id,m.misspelling_normalized,m.correct_spelling_normalized,m.micro_skill_key,w.id canonical_word_id from task_submissions s cross join spelling_canonical_mappings m join canonical_teaching_dictionary_words w on w.normalised_word=m.correct_spelling_normalized where s.parent_review_status='approved' and m.mapping_status='active' and m.resolver_visibility_status='visible' and w.row_status='active' and w.review_status='approved_for_first_exposure' limit 1`)).rows[0];
 assert(source,'An approved staging submission source is required');
 const tag='readiness-rollback-proof:'+crypto.randomUUID();
 const verification=(await db.query(`insert into parent_verifications(child_id,parent_user_id,domain_module,source_type,source_entity_id,task_submission_id,suggested_micro_skill_key,decision,verified_micro_skill_key,metadata) values($1,$2,'spelling','canonical_intake_staging_proof',$3,$4,$5,'accepted',$5,jsonb_build_object('proofTag',$3::text)) returning id`,[source.child_id,source.parent_user_id,tag,source.task_submission_id,source.micro_skill_key])).rows[0];
 const fixture=(await db.query(`insert into parent_verified_spelling_candidate_mappings(parent_user_id,child_id,parent_verification_id,task_submission_id,source_provenance,reviewed_event_source_entity_id,misspelling_normalized,correct_spelling_normalized,micro_skill_key,candidate_status,promotion_scope,metadata) values($1,$2,$3,$4,'lesson_submission_parent_added_missed_word',$5,$6,$7,$8,'parent_local_promoted','parent_local',jsonb_build_object('proofTag',$5::text)) returning id`,[source.parent_user_id,source.child_id,verification.id,source.task_submission_id,tag,source.misspelling_normalized,source.correct_spelling_normalized,source.micro_skill_key])).rows[0];
 const seeded=(await db.query(`select adle_seed_canonical_intake_candidate($1,$2,'adle_word_level','v1',$3,$4) id`,[fixture.id,source.correct_spelling_normalized,source.micro_skill_key,tag])).rows[0];
 await db.query(`update adle_canonical_intake_candidates set candidate_state='pending_content',target_identity_status='established',canonical_word_id=$2 where id=$1`,[seeded.id,source.canonical_word_id]);
 const mapping=(await db.query(`select m.id,m.correct_spelling_normalized,$2::uuid candidate_id,$3::uuid canonical_word_id from spelling_canonical_mappings m where m.correct_spelling_normalized=$1 and m.mapping_status='active' and m.resolver_visibility_status='visible' order by m.id limit 1`,[source.correct_spelling_normalized,seeded.id,source.canonical_word_id])).rows[0];
 assert(mapping,'A pre-existing staging blocked fixture is required');
 await db.query("update spelling_canonical_mappings set resolver_visibility_status='disabled' where id=$1",[mapping.id]);
 let queue=(await db.query("select trigger_type,source_ref from adle_canonical_intake_reconciliation_queue where candidate_id=$1 and job_status='pending'",[mapping.candidate_id])).rows;
 assert(queue.some(q=>q.trigger_type==='resolver_mapping_changed'),'Mapping change did not enqueue');
 if(mapping.canonical_word_id){
  await db.query('update canonical_teaching_dictionary_words set updated_at=now() where id=$1',[mapping.canonical_word_id]);
  queue=(await db.query("select trigger_type from adle_canonical_intake_reconciliation_queue where candidate_id=$1 and job_status='pending'",[mapping.candidate_id])).rows;
  assert(queue.some(q=>q.trigger_type==='dictionary_readiness_changed'),'Dictionary change did not enqueue');
 }
 const base=(await db.query(`select family.canonical_base_word_id id from teaching_dictionary_sense_family_membership_events member join canonical_teaching_dictionary_lexical_base_families family on family.family_key=member.family_key where member.canonical_word_id=$1 and family.canonical_base_word_id is not null and family.canonical_base_word_id<>$1 limit 1`,[mapping.canonical_word_id])).rows[0];
 assert(base,'A reviewed support-base connection is required');
 await db.query('update canonical_teaching_dictionary_words set updated_at=now() where id=$1',[base.id]);
 assert((await db.query("select 1 from adle_canonical_intake_reconciliation_queue where candidate_id=$1 and job_status='pending' and trigger_type='dictionary_dependency_changed'",[mapping.candidate_id])).rowCount,'Support-base change did not enqueue its waiting word');
 assert.equal((await db.query("select count(*)::int n from adle_canonical_intake_reconciliation_queue where candidate_id=$1 and job_status in ('pending','leased','retry')",[mapping.candidate_id])).rows[0].n,1,'Duplicate work queued');
 await db.query('rollback');
 console.log(JSON.stringify({passed:true,membershipSemanticsPreserved:true,resolverChangeEnqueued:true,dictionaryChangeEnqueued:Boolean(mapping.canonical_word_id),supportBaseChangeEnqueued:true,queueDeduplicated:true,rolledBack:true}));
}finally{await db.query('rollback').catch(()=>{});await db.end();}
