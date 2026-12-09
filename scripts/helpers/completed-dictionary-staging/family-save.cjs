/* eslint-disable @typescript-eslint/no-require-imports -- rollback-only real staging reproduction and saved-choice proof. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
exports.prove=async({sql,db,skill,actor,word})=>{
 assert(process.env.SUPABASE_STAGING_DB_URL.includes('qkpjbajicacbrphthibk'));assert.equal(skill,'D4_MOR_SUFFIXES_NESS');
 // Model separate real requests within the rollback-only transaction.
 await sql.query('alter table teaching_dictionary_sense_family_membership_events alter column reviewed_at set default clock_timestamp()');
 const link=(await sql.query('select * from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 limit 1',[word])).rows[0];assert(link);
 await sql.query("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,'withdraw',$8,'Disposable saved-family staging fixture')",[randomUUID(),word,link.sense_id,link.sense_morphology_id,link.family_key,link.component_part_id,link.relationship_kind,actor]);
 const seed=()=>sql.query("select enqueue_dictionary_suffix_fact_refresh('staging',$1)",[word]);await seed();
 const task=async()=> (await sql.query("select to_jsonb(d) row from teaching_dictionary_family_dependencies d where environment_key='staging' and micro_skill_key=$1 and canonical_word_id=$2 and component_part_id=$3",[skill,word,link.component_part_id])).rows[0]?.row;
 const choose=()=>sql.query("update teaching_dictionary_family_dependencies set confirmed_family_key=$1,status='waiting',family_resolved=false,lease_until=null,updated_at=clock_timestamp() where id=$2",[link.family_key,(current.id)]);
 let current=await task();assert(current);
 // Reproduce with the previous database function, then apply only this migration.
 await sql.query(fs.readFileSync('supabase/migrations/20261205100000_dictionary_suffix_fact_refresh.sql','utf8').split('create or replace function public.queue_dictionary_suffix_fact_refresh_trigger')[0].replace(/^begin;/,''));
 await choose();await seed();assert.equal((await task()).confirmed_family_key,null,'Reproduced: refresh erases a newly saved choice before the link exists');
 await sql.query(fs.readFileSync('supabase/migrations/20261209072000_preserve_saved_family_choice.sql','utf8').replace(/^begin;|commit;\s*$/g,''));
 await sql.query("update teaching_dictionary_family_dependencies set context=jsonb_build_object('suffixFacts',jsonb_build_object('age_band','middle_primary','frequency_band','medium','complexity_band','medium','has_schwa','No')) where id=$1",[current.id]);
 await choose();await seed();assert.equal((await task()).confirmed_family_key,link.family_key,'Unchanged approved facts retain the choice');
 assert.equal((await task()).context.suffixFacts.age_band,'middle_primary','Empty shared metadata must not erase reviewed workbook fields');
 await sql.query("update teaching_dictionary_family_dependencies set expected_reviewed_at=expected_reviewed_at-interval '1 second' where id=$1",[current.id]);await seed();assert.equal((await task()).confirmed_family_key,null,'Changed fact identity invalidates the old choice');
 current=await task();
 const input={id:current.id,expectedUpdatedAt:current.updated_at,familyKey:link.family_key};
 const save=require('../../../app/(authenticated)/admin/teaching-dictionary/lesson-updates/family-dependency-actions').assignSavedReviewFamily;
 const saved=await save(input);assert(saved.ok,JSON.stringify(saved));assert.equal((await task()).confirmed_family_key,link.family_key,'The real action acknowledges the durable choice');
 const retry=await save(input);assert(!retry.ok&&/newer saved facts/.test(retry.error),'Stale retry cannot overwrite a newer choice');
 const result=await require('../../../lib/teaching-dictionary-manager/family-dependencies').recheckWaitingFamilyWords(db,'staging',undefined,20,word);
 current=await task();assert(current.family_resolved,JSON.stringify({result,current}));assert.equal(current.status,'ready',current.detail);
 // Keep the reviewed workbook fact (No) canonical while making only the
 // dependency copy stale. This tests refresh without changing lesson facts.
 await sql.query("update canonical_teaching_dictionary_word_metadata set has_schwa=false where canonical_word_id=$1 and row_status='active'",[word]);
 // A later withdrawal must defeat the old choice, even if metadata refreshes too.
 await sql.query("update teaching_dictionary_family_dependencies set context=jsonb_set(context,'{suffixFacts,has_schwa}','\"Yes\"'::jsonb) where id=$1",[current.id]);
 await sql.query("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,'withdraw',$8,'Disposable later-withdrawal fixture')",[randomUUID(),word,link.sense_id,link.sense_morphology_id,link.family_key,link.component_part_id,link.relationship_kind,actor]);
 await seed();assert.equal((await task()).confirmed_family_key,null,'Later withdrawal must clear the old choice despite a metadata refresh');
 await require('../../../lib/teaching-dictionary-manager/family-dependencies').recheckWaitingFamilyWords(db,'staging',undefined,20,word);
 current=await task();assert(!current.family_resolved,'Background checks must not restore the removed membership');
 const chosenAgain=await save({id:current.id,expectedUpdatedAt:current.updated_at,familyKey:link.family_key});assert(chosenAgain.ok,JSON.stringify(chosenAgain));
 await require('../../../lib/teaching-dictionary-manager/family-dependencies').recheckWaitingFamilyWords(db,'staging',undefined,20,word);assert.equal((await task()).status,'ready');
 return{laterWithdrawalPreserved:true,explicitRechoiceRelinks:true,previousChoiceErasureReproduced:true,savedChoiceSurvivesRefresh:true,reviewedWorkbookMetadataPreserved:true,changedFactsInvalidateChoice:true,actualFamilySaveAction:true,staleRetrySafe:true,backgroundResumeReady:true};
};
