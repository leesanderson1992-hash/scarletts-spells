/* eslint-disable @typescript-eslint/no-require-imports */
// Rollback-only 41-word proof; run suffix.cjs with ADLE_SUFFIX_BATCH_PUBLISH_PROOF=1.
const assert=require('node:assert/strict');exports.prove=async({sql,db,actor,skill})=>{
const service=require('../../../lib/teaching-dictionary-manager/suffix-publication-service');
const ready=require('../../../lib/teaching-dictionary-manager/ready-lesson-publication');
const scope={actor,skill,environment:'staging'},preview=await ready.loadReadyLessonPublication(db,{routeId:'dynamic_affix_word_lab',microSkillKey:skill});
assert.equal(preview.lesson.reviewedCandidateIds.length,41);const fingerprint=preview.lesson.preflightFingerprint;
const before=(await sql.query('select canonical_word_id,sense_set,reviewed_at,reviewed_by from teaching_dictionary_reviewed_sense_sets order by canonical_word_id')).rows;
let saved=await service.commitSuffixPublication(db,scope,fingerprint);assert.equal(saved.phase,'verifying');assert.equal(saved.totalWords,41);
// Lost commit response, another tab and retry recover the same frozen batch.
assert.equal((await service.readSuffixPublication(db,scope)).fingerprint,fingerprint);
assert.equal((await service.commitSuffixPublication(db,scope,fingerprint)).phase,'verifying');
let verified=await service.verifySuffixPublication(db,scope,fingerprint);console.log(JSON.stringify({step:'verified_batch',...verified}));assert.equal(verified.completedWords,20);assert.equal(verified.phase,'publishing');
assert.equal((await service.verifySuffixPublication(db,scope,fingerprint)).completedWords,20);
assert.equal((await service.readSuffixPublication(db,scope)).completedWords,20);
await sql.query('savepoint outside_profile_change');
try{await sql.query("update canonical_teaching_dictionary_suffix_profiles set source_row_hash=$2 where micro_skill_key=$1 and row_status='active'",[skill,'f'.repeat(64)]);await assert.rejects(()=>service.commitSuffixPublication(db,scope,fingerprint),/changed outside this publication/);}finally{await sql.query('rollback to savepoint outside_profile_change');await sql.query('release savepoint outside_profile_change');}
for(let n=0;n<5&&verified.phase!=='completed';n++){try{await service.commitSuffixPublication(db,scope,fingerprint);}catch(error){const plan=(await sql.query('select * from teaching_dictionary_suffix_publication_plans where fingerprint=$1',[fingerprint])).rows[0];const lesson=(await require('../../../lib/teaching-dictionary-manager/lesson-preflight').loadLessonReadiness({routeId:'dynamic_affix_word_lab',microSkillKey:skill,candidateVersionIds:plan.version_ids.slice(plan.next_index,plan.next_index+20)}))[0];console.error(JSON.stringify({step:'batch_readiness_failure',index:plan.next_index,status:lesson.status,ready:lesson.compilerReady,candidateCount:lesson.reviewedCandidateIds.length,blockers:lesson.blockers,words:lesson.words.filter(w=>w.blockers.length).map(w=>({word:w.word,blockers:w.blockers}))}));throw error;}verified=await service.verifySuffixPublication(db,scope,fingerprint);console.log(JSON.stringify({step:'verified_batch',...verified}));}
assert.equal(verified.phase,'completed');assert.equal(verified.completedWords,41);
const launches=(await sql.query('select content_version_ids from teaching_dictionary_lesson_launches where micro_skill_key=$1 order by published_at desc limit 3',[skill])).rows;
assert.deepEqual(launches.map(r=>r.content_version_ids.length).sort((a,b)=>b-a),[20,20,1]);
assert.deepEqual(launches.flatMap(r=>r.content_version_ids).sort(),preview.lesson.reviewedCandidateIds.slice().sort());
assert.equal((await service.commitSuffixPublication(db,scope,fingerprint)).phase,'completed');
assert.equal(await service.readSuffixPublication(db,scope),null);
await sql.query('savepoint completed_head_change');
try{await sql.query("update canonical_teaching_dictionary_suffix_profiles set row_status='superseded' where micro_skill_key=$1 and row_status='active'",[skill]);await assert.rejects(()=>service.commitSuffixPublication(db,scope,fingerprint),/no longer the current release/);}finally{await sql.query('rollback to savepoint completed_head_change');await sql.query('release savepoint completed_head_change');}
assert.deepEqual((await sql.query('select canonical_word_id,sense_set,reviewed_at,reviewed_by from teaching_dictionary_reviewed_sense_sets order by canonical_word_id')).rows,before);
const plan=(await sql.query("insert into teaching_dictionary_suffix_publication_plans(environment_key,micro_skill_key,created_by,fingerprint,version_ids,batch_fingerprint,origin_profile_id,origin_profile_hash,current_profile_id,current_profile_hash) values ('staging',$1,$2,$3,$4,$5,$6,$7,$6,$7) returning id",[skill,actor,'a'.repeat(64),preview.lesson.reviewedCandidateIds,'b'.repeat(64),preview.lesson.releaseId,preview.lesson.profileSourceHash])).rows[0];
await sql.query('select cancel_teaching_dictionary_suffix_plan($1,$2,$3)',[plan.id,actor,'staging']);
await sql.query('savepoint cancelled_launch');try{await sql.query('select launch_teaching_dictionary_suffix_plan_batch($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[plan.id,'staging',true,skill,preview.lesson.reviewedCandidateIds.slice(0,20),preview.lesson.releaseId,'c'.repeat(64),'b'.repeat(64),actor,'{}']);assert.fail('Cancelled selection must not launch');}catch(error){assert.equal(error.message,'TEACHING_SUFFIX_PUBLICATION_PLAN_CHANGED');}finally{await sql.query('rollback to savepoint cancelled_launch');await sql.query('release savepoint cancelled_launch');}
const grants=(await sql.query("select has_table_privilege('authenticated','teaching_dictionary_suffix_publication_plans','SELECT') access,has_function_privilege('authenticated','launch_teaching_dictionary_suffix_plan_batch(uuid,text,boolean,text,uuid[],uuid,text,text,uuid,jsonb)','EXECUTE') execute")).rows[0];assert.deepEqual(grants,{access:false,execute:false});
console.log(JSON.stringify({step:'bounded_publication_complete',words:41,phases:[20,20,1],resume:true,retry:true,unchangedApprovals:true}));
};