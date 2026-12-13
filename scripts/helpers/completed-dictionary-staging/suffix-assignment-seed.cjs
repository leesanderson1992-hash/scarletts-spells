/* eslint-disable @typescript-eslint/no-require-imports -- rollback-only synthetic staging fixture. */
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
exports.prove=async({sql,skill,bundle,importReviewedMultiSenseCsv,legacyRestore=false})=>{
 assert.equal(process.env.ADLE_SUFFIX_CURRICULUM_PROOF,'1');assert(process.env.SUPABASE_STAGING_DB_URL.includes('qkpjbajicacbrphthibk'));
 const source=structuredClone(bundle);for(const analysis of source.analyses)analysis.requestedSkillKeys=[];
 const form=new FormData();form.set('multi_sense_csv',new File([require('../../../lib/teaching-dictionary-manager/multi-sense-csv').renderMultiSenseCsvBundles([source])],'disposable-existing-word.csv'));
 const imported=await importReviewedMultiSenseCsv({},form);assert(!imported.error&&!imported.issues?.length,JSON.stringify(imported));
 const word=(await sql.query("select id from canonical_teaching_dictionary_words where normalised_word=$1 and row_status='active'",[bundle.displayWord])).rows[0];assert(word);
 // Complete synthetic bands/divisions are fixture setup, not new approvals by the assigner.
 await sql.query("update canonical_teaching_dictionary_words set age_band='middle_primary',frequency_band='medium',complexity_band='medium' where id=$1",[word.id]);
 await sql.query("update canonical_teaching_dictionary_word_metadata set has_schwa=false,written_syllable_breakdown=$2 where canonical_word_id=$1 and row_status='active'",[word.id,bundle.divisions]);
 const snapshot=async()=>{const rows=[];for(const table of ['teaching_dictionary_reviewed_sense_sets','teaching_dictionary_current_sense_morphology','teaching_dictionary_current_sense_family_memberships'])rows.push((await sql.query('select to_jsonb(t) row from '+table+' t where canonical_word_id=$1 order by to_jsonb(t)::text',[word.id])).rows);return createHash('sha256').update(JSON.stringify(rows)).digest('hex');};const before=await snapshot();
 assert.equal((await sql.query('select count(*)::int n from teaching_dictionary_route_content_versions where canonical_word_id=$1',[word.id])).rows[0].n,0,'The approved source word starts without any lesson draft');
 const {SUFFIX_SKILL_SUCCESSORS}=require('../../../lib/adle/morphology/suffix-curriculum');const key=Object.entries(SUFFIX_SKILL_SUCCESSORS).find(([,target])=>target===skill)?.[0]??skill;
 if(legacyRestore){const existing=await require('../../../lib/writing-engine/whole-writing/knowledge-repository').loadPublishedWritingAssociations(require('./adapter.cjs').adapter(sql),'staging',[word.id]);assert(!existing.some(p=>p.microSkillKey===skill),'Restoration fixture must start without a modern reviewed association');await sql.query("insert into teaching_dictionary_pair_decision_events(environment_key,micro_skill_key,canonical_word_id,action,decided_by,request_id) values('staging',$1,$2,'deassign',$3,$4)",[key,word.id,process.env.STAGING_ADMIN_USER_ID,require('node:crypto').randomUUID()]);}
 const assigned=process.env.ADLE_BULK_ASSIGNMENT_SAVE_PROOF==='1'
  ? await require('../../../app/(authenticated)/admin/teaching-dictionary/bulk-assign/actions').saveBulkSkillApprovals({microSkillKey:key,applyWordIds:[word.id],excludeWordIds:[],clearWordIds:[],deassignWordIds:[],senseIds:{[word.id]:bundle.senseSet.senses[0].id},requestId:require('node:crypto').randomUUID(),queueForReview:true})
  : await require('../../../app/(authenticated)/admin/teaching-dictionary/word-lesson-actions').changeWordLessonAssignment({wordId:word.id,skillKey:key,senseId:bundle.senseSet.senses[0].id,action:'assign'});
 if(process.env.ADLE_BULK_ASSIGNMENT_SAVE_PROOF==='1')assert.deepEqual(assigned.readbackWordIds,[word.id]);assert(assigned.ok,JSON.stringify(assigned));
 const [lesson]=await require('../../../lib/teaching-dictionary-manager/lesson-preflight').loadLessonReadiness({routeId:'dynamic_affix_word_lab',microSkillKey:skill});const pending=lesson.words.find(w=>w.id===word.id);assert(pending?.ready&&pending.reviewedDraftId,JSON.stringify({assigned,pending}));
 assert.equal(await snapshot(),before,'Assigning the word must not alter its existing shared fact approvals');
 return {explicitHistoricalRestore:legacyRestore,existingApprovedWordAssignedWithoutWorkbook:true,sharedApprovalsUnchanged:true,canonicalLessonDraftPrepared:true,requestedSkillKey:key};
};
