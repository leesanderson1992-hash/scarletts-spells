/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
exports.prove=async({sql,db,actor,skill,bundles})=>{
 await sql.query('savepoint partial_ready_publication');
 try{
  const held=(await sql.query('select id from canonical_teaching_dictionary_words where normalised_word=$1',[bundles[3].displayWord])).rows[0].id;
  const draft=(await sql.query('select * from teaching_dictionary_manager_drafts where canonical_word_id=$1 order by created_at desc limit 1',[held])).rows[0];
  await sql.query('insert into teaching_dictionary_manager_drafts(canonical_word_id,normalised_word,dialect_code,payload,source_kind,source_reference,created_by) values($1,$2,$3,$4,$5,$6,$7)',[held,draft.normalised_word,draft.dialect_code,draft.payload,'manual','Disposable newer same-lesson draft; no new fact approvals',actor]);
  const before=(await sql.query('select canonical_word_id,sense_set,reviewed_at,reviewed_by from teaching_dictionary_reviewed_sense_sets where canonical_word_id in(select id from canonical_teaching_dictionary_words where normalised_word=any($1)) order by canonical_word_id',[bundles.map(b=>b.displayWord)])).rows;
  const {loadAbleIbleReview}=require('../../../lib/teaching-dictionary-manager/able-ible-review');const review=await loadAbleIbleReview(db,skill);
  assert.equal(review.heldReviewCount,1);assert.equal(review.lesson.reviewedCandidateIds.length,3);assert.equal(review.lesson.status,'ready_to_launch',JSON.stringify(review.lesson.blockers));assert.equal(review.rows.find(r=>r.id===held)?.status,'Needs review');
  const form=new FormData();form.set('skill',skill);form.set('fingerprint',review.lesson.preflightFingerprint);
  const publish=require('../../../app/(authenticated)/admin/teaching-dictionary/lesson-updates/able-ible-actions').publishAbleIbleLesson;
  for(let i=0;i<2;i++)try{await publish(form);assert.fail('Expected redirect')}catch(e){assert(e.fixtureRedirect?.includes('published=1'),e.fixtureRedirect??e.stack)}
  const after=await loadAbleIbleReview(db,skill);assert(after.rows.some(r=>r.id===held),'Blocked review must stay visible');assert.equal(after.lesson.reviewedCandidateIds.length,0);
  const pool=await require('../../../lib/adle/morphology/dynamic-suffix-profile-loader').loadDynamicSuffixProfiles(db,'00000000-0000-4000-8000-000000000001',{microSkillKeys:[skill],allowStagingProfiles:true,curriculumPreview:true});const profile=pool.profiles.find(p=>p.microSkillKey===skill&&p.productionEnabled);assert(profile);assert(!profile.wordsByCanonicalId.has(held));for(const b of bundles.slice(0,3)){const id=before.find(r=>r.sense_set.senses[0].dictationSentence===b.senseSet.senses[0].dictationSentence).canonical_word_id;assert(profile.wordsByCanonicalId.has(id));}
  assert.deepEqual((await sql.query('select canonical_word_id,sense_set,reviewed_at,reviewed_by from teaching_dictionary_reviewed_sense_sets where canonical_word_id=any($1) order by canonical_word_id',[before.map(r=>r.canonical_word_id)])).rows,before,'Publishing must reuse all canonical fact approvals');
  console.log(JSON.stringify({step:'mixed_ready_publish',readyPublished:3,blockedRetained:1,blockedAbsentFromNativePool:true,retryNoDuplicateRelease:true,factApprovalsUnchanged:true}));
 }finally{await sql.query('rollback to savepoint partial_ready_publication');await sql.query('release savepoint partial_ready_publication')}
};
