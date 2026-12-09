/* eslint-disable @typescript-eslint/no-require-imports -- guarded rollback-only real staging proof. */
const assert = require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
exports.prove=async({db,sql,skill,word,actor,form,importReviewedMultiSenseCsv})=>{
 assert.equal(process.env.ADLE_SUFFIX_CURRICULUM_PROOF,'1');
 assert(process.env.SUPABASE_STAGING_DB_URL.includes('qkpjbajicacbrphthibk'));
 const {SUFFIX_SKILL_SUCCESSORS}=require('../../../lib/adle/morphology/suffix-curriculum');
 const {changeWordLessonAssignment}=require('../../../app/(authenticated)/admin/teaching-dictionary/word-lesson-actions');
 const {saveBulkSkillApprovalsAsActor}=require('../../../lib/teaching-dictionary-manager/bulk-approval-service');
 const {loadDynamicSuffixProfiles}=require('../../../lib/adle/morphology/dynamic-suffix-profile-loader');
 const {GET}=require('../../../app/(authenticated)/admin/teaching-dictionary/export/review-workbook/route');
 const Excel=require('exceljs');
 const legacy=Object.entries(SUFFIX_SKILL_SUCCESSORS).filter(([,target])=>target===skill).map(([key])=>key);
 const bundle=(await require('../../../lib/teaching-dictionary-manager/multi-sense-export').loadReviewedMeaningBundles(db,[word.canonicalWordId]))[0];
 const senseId=bundle.senseSet.senses[0].id;
 // Views may not have a separate id; stable JSON ordering avoids changing fact records.
 async function stableFacts(){const rows=[];for(const table of ['teaching_dictionary_reviewed_sense_sets','teaching_dictionary_current_sense_morphology','teaching_dictionary_current_sense_family_memberships'])rows.push((await sql.query('select to_jsonb(t) row from '+table+' t where canonical_word_id=$1 order by to_jsonb(t)::text',[word.canonicalWordId])).rows);return createHash('sha256').update(JSON.stringify(rows)).digest('hex');}
 const before=await stableFacts();
 async function pool(expected,requested=skill){console.log(JSON.stringify({step:"assignment_pool",skill,expected,requested}));const loaded=await loadDynamicSuffixProfiles(db,'00000000-0000-4000-8000-000000000001',{microSkillKeys:[requested],allowStagingProfiles:true});const profile=loaded.profiles.find(p=>p.microSkillKey===skill);assert(profile,JSON.stringify(loaded.diagnostics));assert.equal(profile.wordsByCanonicalId.has(word.canonicalWordId),expected);if(!expected){const review=await require('../../../lib/teaching-dictionary-manager/able-ible-review').loadAbleIbleReview(db,skill);assert(!review.rows.some(row=>row.id===word.canonicalWordId),'Deassigned word must disappear from Bulk review');}const response=await GET(new Request('http://localhost/admin/teaching-dictionary/export/review-workbook?skill='+skill+'&scope=pool'));assert.equal(response.status,200);const book=new Excel.Workbook();await book.xlsx.load(await response.arrayBuffer());const sheet=book.getWorksheet('Active lesson pool'),headers=sheet.getRow(2).values,ids=[];for(let row=3;row<=sheet.rowCount;row++){const id=sheet.getCell(row,headers.indexOf('Word ID')).text;if(id)ids.push(id);}assert.deepEqual(ids.sort(),[...profile.wordsByCanonicalId.keys()].sort(),'Active export equals the exact native pool');return profile;}
 let staleImportBlocked=false;
 for(const key of legacy.length?legacy:[skill]){
  // Historical state is retained; the current assigner must be able to supersede it.
  await sql.query("insert into teaching_dictionary_pair_decision_events(environment_key,micro_skill_key,canonical_word_id,action,decided_by,request_id) values('staging',$1,$2,'deassign',$3,$4)",[key,word.canonicalWordId,actor,randomUUID()]);
  await pool(false,key);
  console.log(JSON.stringify({step:"stale_workbook",skill}));const stale=await importReviewedMultiSenseCsv({},form);
  assert(stale.issues?.some(issue=>/de.assigned|assign it again/iu.test(issue.reason)),JSON.stringify(stale));
  await pool(false,key);staleImportBlocked=true;
  console.log(JSON.stringify({step:"assign_again",skill,key}));const assigned=await changeWordLessonAssignment({wordId:word.canonicalWordId,skillKey:key,senseId,action:'assign'});assert(assigned.ok,JSON.stringify(assigned));
  const latest=(await sql.query("select micro_skill_key,action from teaching_dictionary_pair_decision_events where canonical_word_id=$1 order by sequence_number desc limit 1",[word.canonicalWordId])).rows[0];assert.deepEqual(latest,{micro_skill_key:skill,action:'restore'});
  await pool(true,key);
  const oldDraft=await saveBulkSkillApprovalsAsActor({microSkillKey:key,applyWordIds:[word.canonicalWordId],excludeWordIds:[],clearWordIds:[],deassignWordIds:[],senseIds:{[word.canonicalWordId]:senseId},requestId:randomUUID(),allowReassignment:false,workbookReadback:true,sourceKind:'teaching_dictionary_import'},actor);assert(oldDraft.ok,JSON.stringify(oldDraft));
  const removed=await changeWordLessonAssignment({wordId:word.canonicalWordId,skillKey:key,senseId,action:'deassign'});assert(removed.ok,JSON.stringify(removed));await pool(false,key);
  const restored=await changeWordLessonAssignment({wordId:word.canonicalWordId,skillKey:skill,senseId,action:'assign'});assert(restored.ok,JSON.stringify(restored));await pool(true);
 }
 assert.equal(await stableFacts(),before,'Assignment changes and unchanged imports preserve shared fact approvals');
 return {assignerOwnsCurrentDecision:true,legacyAssignmentKeys:legacy,explicitReassignmentRestores:true,laterDeassignmentWins:true,staleWorkbookCannotRestore:staleImportBlocked,sharedApprovalsUnchanged:true,activeExportEqualsNativePool:true};
};
