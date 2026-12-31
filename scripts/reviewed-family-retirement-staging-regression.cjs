/* Rollback-only proof against the owner-reviewed staging records. */
const fs=require('node:fs'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{parseEnv}=require('node:util'),{Client}=require('pg');
const env=parseEnv(fs.readFileSync('.env.staging.local','utf8'));
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
assert(env.SUPABASE_STAGING_DB_URL.includes('qkpjbajicacbrphthibk'));
const db=new Client({connectionString:env.SUPABASE_STAGING_DB_URL,statement_timeout:30000,application_name:'reviewed_retirement_rollback_regression'});
(async()=>{await db.connect();const q=async(s,p)=>(await db.query(s,p)).rows;try{
 await q('begin');await q('set local jit=off');const snapshots=await q("select id,md5(coalesce(compiled_lesson_snapshot::text,'')) hash from daily_assignments order by id");
 const keys=['lolly_noun_base_family','lolly_noun_ies_base_noun_lolly_frozen_base_family','people_noun_base_family','used_verb_base_family'];
 const rows=await q('select * from teaching_dictionary_lexical_family_retirements where family_key=any($1) order by family_key',[keys]);assert.equal(rows.length,4,'Apply the reviewed staging batch first');
 const reject=async(fn,pattern)=>{await q('savepoint negative_case');await assert.rejects(fn,pattern);await q('rollback to savepoint negative_case');await q('release savepoint negative_case');};
 for(const row of rows){const r=row.source_family.reviewedRetainedRelationship;assert.equal((await q('select resolve_reviewed_retired_family_target_v1($1) key',[row.family_key]))[0].key,r.targetFamilyKey);
  await reject(()=>q('update teaching_dictionary_lexical_family_retirements set reason=\'forged\' where family_key=$1',[row.family_key]),/immutable/i);
  if(r.mode==='grammatical_parent')await reject(()=>q("select resolve_reviewed_family_identity_v1($1,$2,'free_base')",[r.sourceWordId,r.sourceSenseId]),/FAMILY_IDENTITY_RETIRED_USE_PARENT/);
 }
 const frozen=rows.find(r=>r.family_key.includes('frozen')),r=frozen.source_family.reviewedRetainedRelationship;
 assert.equal((await q("select resolve_reviewed_family_identity_v1($1,$2,'free_base') key",[r.sourceWordId,r.sourceSenseId]))[0].key,r.targetFamilyKey);
 // Exercise the actual native-past save path with an older Have workbook key.
 Object.assign(process.env,env,{ADLE_ROUTE_ACTIVATION_ENVIRONMENT:'staging'});require('tsx/cjs');
 const M=require('node:module'),originalLoad=M._load,client=require('./helpers/completed-dictionary-staging/adapter.cjs').adapter(db);
 M._load=function(name,...args){if(name==='server-only')return{};if(name==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>client};return originalLoad.call(this,name,...args)};
 const [past]=await q("select r.*,c.id choice_id,c.pattern,c.subject_context,c.build_mode from teaching_dictionary_verb_form_versions r join teaching_dictionary_irregular_past_choices c on c.relationship_id=r.id join canonical_teaching_dictionary_words w on w.id=r.canonical_word_id where w.normalised_word='had' and c.environment_key='staging' order by c.reviewed_at desc limit 1");assert(past);
 const [bundle]=await require('../lib/teaching-dictionary-manager/multi-sense-export').loadReviewedMeaningBundles(client,[past.canonical_word_id]);
 const choice=await require('../lib/teaching-dictionary-manager/irregular-past-choices').saveIrregularPastChoice(client,env.STAGING_ADMIN_USER_ID,bundle,past.sense_id,{past_base:'have',past_base_sense:past.base_sense_id,past_base_family:'have_verb_base_family',past_pattern:past.pattern,past_subject:past.subject_context,past_build_mode:past.build_mode,past_family_action:'Reuse approved family'});assert.equal(choice,past.choice_id,'Older Have key reuses the same native past choice');
 for(const row of rows.filter(row=>row.source_family.reviewedRetainedRelationship.mode==='grammatical_parent')){const r=row.source_family.reviewedRetainedRelationship,cards=await require('../lib/teaching-dictionary-manager/base-family-summary').loadWordBaseFamilies(client,r.sourceWordId);assert(!cards.some(c=>c.name===row.family_key),'An old proficiency registry must not resurrect a retired Dictionary family');assert(cards.some(c=>c.name===r.targetFamilyKey),'The retained parent remains visible');}
 assert.equal((await q('select teaching_dictionary_family_base_senses_equivalent($1,$2,$3,null) valid',[r.sourceWordId,r.sourceSenseId,'ies-base-noun-lolly']))[0].valid,false,'Distinct contextual examples are not asserted identical');
 await q("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,'approve',$8,$9)",[randomUUID(),r.sourceWordId,r.sourceSenseId,r.sourceMorphologyId,r.targetFamilyKey,r.componentPartId,r.relationshipKind,env.STAGING_ADMIN_USER_ID,'Rollback-only exact workbook reapproval regression']);
 assert.equal((await q('select resolve_reviewed_retired_family_target_v1($1) key',[frozen.family_key]))[0].key,r.targetFamilyKey,'Identical renewed approval preserves the reviewed mapping');
 await q('savepoint withdrawal');await q("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,'withdraw',$8,$9)",[randomUUID(),r.sourceWordId,r.sourceSenseId,r.sourceMorphologyId,r.targetFamilyKey,r.componentPartId,r.relationshipKind,env.STAGING_ADMIN_USER_ID,'Rollback-only withdrawal regression']);
 await reject(()=>q('select resolve_reviewed_retired_family_target_v1($1)',[frozen.family_key]),/FAMILY_RETIREMENT_REVIEW_CHANGED/);await q('rollback to savepoint withdrawal');await q('release savepoint withdrawal');
 await q('savepoint changed_meaning');await q("update teaching_dictionary_reviewed_sense_sets set sense_set=jsonb_set(sense_set,'{senses,1,definition}',to_jsonb('A changed meaning requiring a new decision.'::text)) where canonical_word_id=$1",[r.sourceWordId]);await reject(()=>q('select resolve_reviewed_retired_family_target_v1($1)',[frozen.family_key]),/FAMILY_RETIREMENT_REVIEW_CHANGED/);await q('rollback to savepoint changed_meaning');await q('release savepoint changed_meaning');
 for(const role of ['anon','authenticated']){await q('savepoint permissions');await q('set local role '+role);await assert.rejects(()=>q('select resolve_reviewed_retired_family_target_v1($1)',[frozen.family_key]),/permission denied/);await q('rollback to savepoint permissions');await q('release savepoint permissions');}
 assert.deepEqual(await q("select id,md5(coalesce(compiled_lesson_snapshot::text,'')) hash from daily_assignments order by id"),snapshots);
 await q('rollback');console.log(JSON.stringify({passed:true,stagingOnly:true,rolledBack:true,reviewedRetirements:4,exactReapprovalAccepted:true,nativeOlderHaveKeyAccepted:true,withdrawalAndChangedFactsRejected:true,noSenseEquivalenceShortcut:true,historyImmutable:true,backendOnly:true,savedSnapshots:snapshots.length}));
 }finally{await db.query('rollback').catch(()=>{});await db.end()}})().catch(e=>{console.error(e.stack);process.exitCode=1});
