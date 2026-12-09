/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
exports.prove=async({sql,db,actor,skill,form,importReviewedMultiSenseCsv,bundles})=>{
  const batch=async(offset,size=1)=>{const next=new FormData();for(const [k,v]of form.entries())next.set(k,v);next.set('workbook_batch_size',String(size));next.set('workbook_batch_offset',String(offset));return importReviewedMultiSenseCsv({},next)};
  const first=await batch(0);assert.equal(first.words,1,JSON.stringify(first));assert.deepEqual(first.progress,{offset:0,nextOffset:1,total:4});assert(!first.issues?.length,JSON.stringify(first));
  const word=(await sql.query('select id from canonical_teaching_dictionary_words where normalised_word=$1',[bundles[0].displayWord])).rows[0].id;
  const before=(await sql.query('select reviewed_at,sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word])).rows[0];
  const replay=await batch(0,3);assert.equal(replay.words,3,JSON.stringify(replay));assert(!replay.issues?.length,JSON.stringify(replay));
  assert.deepEqual((await sql.query('select reviewed_at,sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[word])).rows[0],before,'Acknowledged words must not be approved again');
  // Lose the response after the atomic fact checkpoint, before the lesson stage.
  const rpc=db.rpc.bind(db);let lost=false;
  db.rpc=(name,args)=>name==='save_teaching_dictionary_workbook_checkpoint'&&!lost?{then(resolve,reject){return Promise.resolve(rpc(name,args)).then(result=>{assert(!result.error,JSON.stringify(result));lost=true;return{data:null,error:{message:'synthetic lost acknowledgement'}}}).then(resolve,reject)}}:rpc(name,args);
  const interrupted=await batch(3);db.rpc=rpc;assert(lost&&interrupted.issues?.length,'Interruption must be reproduced');
  const saved=(await sql.query('select c.canonical_word_id,s.reviewed_at,s.sense_set from teaching_dictionary_workbook_checkpoints c join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=c.canonical_word_id where c.reviewed_by=$1 and c.micro_skill_key=$2 and c.completed_result is null',[actor,skill])).rows;assert.equal(saved.length,1);
  const resumed=await batch(3);assert.equal(resumed.words,1,JSON.stringify(resumed));assert(!resumed.issues?.length,JSON.stringify(resumed));
  assert.deepEqual((await sql.query('select reviewed_at,sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[saved[0].canonical_word_id])).rows[0],{reviewed_at:saved[0].reviewed_at,sense_set:saved[0].sense_set},'Resuming the lesson stage must preserve approved facts and approval timestamp');
  const payload=(await sql.query('select payload from teaching_dictionary_manager_drafts where canonical_word_id=$1 order by created_at desc limit 1',[saved[0].canonical_word_id])).rows[0].payload;assert.equal(payload.ageBand,'middle_primary','Interrupted first-save must retain the workbook band');assert.equal(payload.metadata.has_schwa,false);
  assert.equal((await sql.query('select count(*)::int n from teaching_dictionary_workbook_checkpoints where reviewed_by=$1 and micro_skill_key=$2 and completed_result is not null',[actor,skill])).rows[0].n,4);
  console.log(JSON.stringify({step:'workbook_stages',oneWordBatch:true,threeWordResume:true,lostResponseRecovered:true,approvalPreserved:true,complete:4}));
  return{...resumed,words:4,approved:(replay.approved??0)+(resumed.approved??0),alreadyApproved:(replay.alreadyApproved??0)+(resumed.alreadyApproved??0),lessons:[...replay.lessons,...resumed.lessons]};
};
exports.staleProof=async({sql,db,actor,skill,review})=>{
  const version=review.lesson.reviewedCandidateIds[0];assert(version);
  const old=(await sql.query('select d.* from teaching_dictionary_route_content_versions v join teaching_dictionary_manager_drafts d on d.id=v.draft_id where v.id=$1',[version])).rows[0];
  const unrelated=structuredClone(old.payload);unrelated.skillKeys=['D4_SCHWA_FINAL_AL'];unrelated.routeContents=[];
  await sql.query('insert into teaching_dictionary_manager_drafts(canonical_word_id,normalised_word,dialect_code,payload,source_kind,source_reference,created_by) values($1,$2,$3,$4,$5,$6,$7)',[old.canonical_word_id,old.normalised_word,old.dialect_code,unrelated,'manual','Synthetic unrelated newer Schwa draft',actor]);
  // A newer draft of THIS lesson still blocks; exercise the real SQL gate.
  await sql.query('savepoint same_lesson_stale');
  try{
    await sql.query('insert into teaching_dictionary_manager_drafts(canonical_word_id,normalised_word,dialect_code,payload,source_kind,source_reference,created_by) values($1,$2,$3,$4,$5,$6,$7)',[old.canonical_word_id,old.normalised_word,old.dialect_code,old.payload,'manual','Synthetic newer same-lesson draft',actor]);
    const result=await db.rpc('launch_teaching_dictionary_canonical_suffix_v1',{p_micro_skill_key:skill,p_versions:review.lesson.reviewedCandidateIds,p_expected_profile:review.lesson.releaseId,p_expected_profile_hash:review.lesson.profileSourceHash,p_preflight_fingerprint:review.lesson.preflightFingerprint,p_actor:actor,p_compiler_witnesses:review.lesson.compilerWitnesses,p_environment:'staging'});
    assert(result.error?.message.includes('TEACHING_LESSON_DRAFT_STALE'),JSON.stringify(result));
  }finally{await sql.query('rollback to savepoint same_lesson_stale');await sql.query('release savepoint same_lesson_stale')}
  console.log(JSON.stringify({step:'stale_guard',newerSameLessonRejected:true,unrelatedNewerDraftPresent:true}));
};
