/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
exports.prove=async({sql,db,actor,skill})=>{
 await sql.query('savepoint staged_publication_proof');
 try{
  const service=require('../../../lib/teaching-dictionary-manager/suffix-publication-service');
  const {loadAbleIbleReview}=require('../../../lib/teaching-dictionary-manager/able-ible-review');
  const review=await loadAbleIbleReview(db,skill);assert.equal(review.lesson.status,'ready_to_launch');
  const before=(await sql.query('select canonical_word_id,sense_set,reviewed_at,reviewed_by from teaching_dictionary_reviewed_sense_sets order by canonical_word_id')).rows;
  const scope={actor,skill,environment:'staging'},fingerprint=review.lesson.preflightFingerprint;
  const saved=await service.commitSuffixPublication(db,scope,fingerprint);assert.equal(saved.phase,'verifying');
  const launchId=(await sql.query('select receipt.id from teaching_dictionary_lesson_launches receipt join teaching_dictionary_suffix_publication_plans plan on plan.batch_fingerprint=receipt.preflight_fingerprint where plan.id=$1 and receipt.micro_skill_key=$2',[saved.launchId,skill])).rows[0].id;
  await sql.query('savepoint historical_receipt_check');
  await sql.query('delete from teaching_dictionary_publish_jobs where id=$1',[launchId]);
  assert.equal((await service.readSuffixPublication(db,scope)).phase,'verifying','The durable selection recovers progress even if job acknowledgement was lost');
  await sql.query('rollback to savepoint historical_receipt_check');await sql.query('release savepoint historical_receipt_check');
  const launches=(await sql.query('select count(*)::int n from teaching_dictionary_lesson_launches where micro_skill_key=$1',[skill])).rows[0].n;
  assert.equal((await service.readSuffixPublication(db,scope)).phase,'verifying','A new page must recover the committed receipt');
  const from=db.from.bind(db);let interrupted=false;
  db.from=(table)=>{const q=from(table);if(table==='canonical_teaching_dictionary_suffix_profiles'){const select=q.select.bind(q);let native=false;q.select=(columns,...args)=>{native=columns.includes('canonical_teaching_dictionary_suffix_members');return select(columns,...args);};const then=q.then.bind(q);q.then=(resolve,reject)=>{if(native&&!interrupted){interrupted=true;return Promise.resolve({data:null,error:{message:'Synthetic transport interruption after commit'}}).then(resolve,reject);}return then(resolve,reject);};}return q;};
  await assert.rejects(()=>service.verifySuffixPublication(db,scope,fingerprint));db.from=from;assert(interrupted);
  assert.equal((await sql.query('select count(*)::int n from teaching_dictionary_lesson_launch_rollbacks where launch_id=$1',[launchId])).rows[0].n,0,'A read interruption must never roll back saved words');
  assert.equal((await service.verifySuffixPublication(db,scope,fingerprint)).phase,'completed');
  assert.equal(await service.readSuffixPublication(db,scope),null,'Completed verification must not be offered again');
  assert.equal((await service.commitSuffixPublication(db,scope,fingerprint)).phase,'completed','Retry must return its original receipt');
  assert.equal((await sql.query('select count(*)::int n from teaching_dictionary_lesson_launches where micro_skill_key=$1',[skill])).rows[0].n,launches);
  assert.deepEqual((await sql.query('select canonical_word_id,sense_set,reviewed_at,reviewed_by from teaching_dictionary_reviewed_sense_sets order by canonical_word_id')).rows,before);
  console.log(JSON.stringify({step:'staged_suffix_publication',skill,commitAcknowledgedBeforeVerification:true,reloadedSavedReceipt:true,readFailureDidNotRollback:true,verificationResumed:true,noDuplicateLaunch:true,allSharedApprovalsUnchanged:true}));
 }finally{await sql.query('rollback to savepoint staged_publication_proof');await sql.query('release savepoint staged_publication_proof');}
};
