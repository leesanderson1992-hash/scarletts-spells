/* Explicit disposable staging proof; invokes real workbook and publication actions. */
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module');
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
assert.equal(process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT,'staging');
const actor=process.env.STAGING_ADMIN_USER_ID,old=Module._load;assert(actor);
Module._load=function(r,...a){if(r==='@/lib/admin/access')return{requireAdminUser:async()=>({id:actor})};if(r==='next/cache')return{revalidatePath(){},updateTag(){},cacheLife(){},cacheTag(){},unstable_cache:fn=>fn};if(r==='next/navigation')return{redirect(url){throw Object.assign(new Error(url),{redirectTo:url})}};return old.call(this,r,...a)};
const {createServiceRoleClient}=require('../lib/supabase/service-role');
const {loadReviewedMeaningBundles}=require('../lib/teaching-dictionary-manager/multi-sense-export');
const {prefillReviewWorkbookFacts}=require('../lib/teaching-dictionary-manager/review-workbook-facts');
const {buildReviewWorkbook}=require('../lib/teaching-dictionary-manager/review-workbook');
const {importReviewedMultiSenseCsv}=require('../app/(authenticated)/admin/teaching-dictionary/multi-sense-actions');
const {publishPrefixWorkbookWords}=require('../app/(authenticated)/admin/teaching-dictionary/lesson-updates/prefix-actions');
const {loadPendingPrefixWorkbookQueue}=require('../lib/teaching-dictionary-manager/prefix-bulk-review');
const {loadDynamicPrefixProfiles}=require('../lib/adle/morphology/dynamic-prefix-profile-loader');
const {loadSpecialistBulkReview}=require('../lib/teaching-dictionary-manager/specialist-bulk-review');
const {loadTeachingDictionaryEvidenceAuthorityForSkill}=require('../lib/teaching-dictionary-manager/evidence-authority');
const db=createServiceRoleClient(),skill='D4_MOR_PREFIXES_IN_IM_IL_IR',child='00000000-0000-4000-8000-000000000001';
const read=async q=>{const r=await q;assert.ifError(r.error);return r.data};
(async()=>{
const words=await read(db.from('canonical_teaching_dictionary_words').select('id,display_word').in('display_word',['imperfect','inaccurate']).eq('row_status','active'));assert.equal(words.length,2);
const receipts=[];let originalWorkbook,reviewedDefinition;const expectedAge='upper_primary';
for(let attempt=1;attempt<=3;attempt++){
 const bundles=await loadReviewedMeaningBundles(db,words.map(w=>w.id));assert.equal(bundles.length,2);
 const facts=await prefillReviewWorkbookFacts(db,bundles,skill);
 let bytes=await buildReviewWorkbook({skill,title:'Prefix republishing staging regression',notes:new Map(),requestedSenses:new Map(bundles.map(b=>[b.wordId,b.senseSet.senses[0].id])),...facts});
 if(attempt===1){const book=new(require('exceljs').Workbook)();await book.xlsx.load(bytes);const sh=book.getWorksheet('Words to review'),h=sh.getRow(3).values;for(let r=4;r<=sh.rowCount;r++){const row=sh.getRow(r);if(row.getCell(h.indexOf('Word')).text!=='imperfect')continue;row.getCell(h.indexOf('Dictionary spoken syllable divisions')).value='im-per-fect';row.getCell(h.indexOf('Age band')).value=expectedAge;row.getCell(h.indexOf('Has schwa')).value='No';const oldDefinition=row.getCell(h.indexOf('Meaning')).text;reviewedDefinition=oldDefinition==='Not perfect; having faults or flaws.'?'Not perfect; having minor faults.':'Not perfect; having faults or flaws.';}bytes=Buffer.from(await book.xlsx.writeBuffer());originalWorkbook=bytes;}else bytes=originalWorkbook;
 const form=new FormData();form.set('workbook_skill',skill);form.set('review_workbook',new File([bytes],'reviewed-prefix-republication.xlsx'));
 const imported=await importReviewedMultiSenseCsv({},form);console.log({attempt,imported});assert(!imported.error,JSON.stringify(imported));assert.equal(imported.issues?.length??0,0,JSON.stringify(imported));assert(!imported.familyTasks?.length,JSON.stringify(imported));
 const queue=await loadPendingPrefixWorkbookQueue(db,skill);const selected=queue.filter(r=>words.some(w=>w.id===r.wordId));assert.equal(selected.length,2,JSON.stringify(imported));assert(selected.every(r=>!r.blockers.length),JSON.stringify(selected.map(r=>r.blockers)));const target=selected.find(r=>r.payload.displayWord==='imperfect');assert.equal(target.payload.ageBand,expectedAge);assert.equal(target.payload.metadata.has_schwa,false);assert.equal(target.payload.writtenSyllableBreakdown,'im·per·fect');
 const publish=new FormData();publish.set('skill',skill);for(const r of selected){publish.append('word_id',r.wordId);publish.append('draft_id',r.id)}
 try{await publishPrefixWorkbookWords(publish);assert.fail('Expected redirect')}catch(e){assert.match(e.redirectTo??e.message,/published=2$/,e.redirectTo??e.message)}
 const {profiles}=await loadDynamicPrefixProfiles(db,child,{microSkillKeys:[skill],allowStagingProfiles:true});const profile=profiles.find(p=>p.microSkillKey===skill);assert(profile);assert(words.every(w=>profile.wordsByCanonicalId.has(w.id)));const canon=await read(db.from('canonical_teaching_dictionary_words').select('age_band').eq('id',target.wordId).single());assert.equal(canon.age_band,expectedAge);const meta=await read(db.from('canonical_teaching_dictionary_word_metadata').select('written_syllable_breakdown,has_schwa').eq('canonical_word_id',target.wordId).eq('row_status','active').single());assert.equal(meta.written_syllable_breakdown,'im·per·fect');assert.equal(meta.has_schwa,false);const published=profile.wordsByCanonicalId.get(target.wordId);assert.equal(published.derivedMeaning,target.payload.definition);assert.equal(published.dictationSentence,target.payload.dictationSentence);assert.deepEqual(published.parts.map(p=>p.sourceText),target.payload.canonicalMorphology.parts.map(p=>p.sourceText));
 const raw=await read(db.from('canonical_teaching_dictionary_prefix_profiles').select('id,intro_content').eq('micro_skill_key',skill).eq('row_status','active').single());const audits=raw.intro_content.validChoiceAudit;assert.equal(new Set(audits.map(a=>a.word)).size,audits.length);for(const w of words)assert.equal(audits.filter(a=>a.word===w.display_word).length,1);
 receipts.push({attempt,profile:raw.id,words:words.map(w=>w.display_word),auditCount:audits.length});
 if(attempt===2){
  const launch=await read(db.from('teaching_dictionary_lesson_launches').select('id').eq('published_profile_id',raw.id).single());
  await read(db.rpc('rollback_teaching_dictionary_launch_v2',{p_launch:launch.id,p_actor:actor,p_reason:'Disposable staging regression: republish and retry after rollback'}));
  const pending=await loadPendingPrefixWorkbookQueue(db,skill);
  assert(words.every(w=>pending.some(r=>r.wordId===w.id)),'Rolled-back words must remain in the pending queue');
  const review=await loadSpecialistBulkReview(db,skill,'dynamic_prefix_word_lab');
  assert(words.every(w=>review.rows.some(r=>r.id===w.id)),'Rolled-back words must remain in the review export');
 }

}
// The reviewed workbook is authoritative even when exported before another review.
const Excel=require('exceljs'),stale=new Excel.Workbook();await stale.xlsx.load(originalWorkbook);
const sheet=stale.getWorksheet('Words to review'),headers=sheet.getRow(3).values;
for(let n=4;n<=sheet.rowCount;n++){
 const row=sheet.getRow(n),word=row.getCell(headers.indexOf('Word')).text;if(!word)continue;
 row.getCell(headers.indexOf('Use in lesson')).value=word==='imperfect'?'Yes':'No';
 if(word==='imperfect')row.getCell(headers.indexOf('Meaning')).value=reviewedDefinition;
}
const staleForm=new FormData();staleForm.set('workbook_skill',skill);staleForm.set('review_workbook',new File([await stale.xlsx.writeBuffer()],'stale-prefix.xlsx'));
const accepted=await importReviewedMultiSenseCsv({},staleForm);assert.equal(accepted.words,1,JSON.stringify(accepted));assert.equal(accepted.issues?.length??0,0,JSON.stringify(accepted));assert(accepted.conflicts?.some(row=>row.word==='imperfect'),JSON.stringify(accepted));
const [updated]=await loadReviewedMeaningBundles(db,[words.find(w=>w.display_word==='imperfect').id]);assert.equal(updated.senseSet.senses[0].definition,reviewedDefinition);
// A later review invalidates the draft immediately in Preview, before Publish.
await read(db.rpc('import_reviewed_teaching_dictionary_word',{p_request_id:require('node:crypto').randomUUID(),p_word_id:updated.wordId,p_display_word:updated.displayWord,p_expected_reviewed_at:updated.sourceSenseReviewedAt,p_sense_set:updated.senseSet,p_analyses:updated.analyses,p_actor:actor,p_source_reference:'Disposable staging review version refresh'}));
const noOpRow=(await loadPendingPrefixWorkbookQueue(db,skill)).find(r=>r.wordId===updated.wordId);
if(process.env.ADLE_CANONICAL_LESSON_REVALIDATION==='enabled')assert.equal(noOpRow.blockers.length,0,'Unchanged approved facts revalidate without another upload');
else assert(noOpRow.blockers.some(b=>b.includes('review version')));
// The same original workbook repairs both the conflicting facts and stale draft.
const retryForm=new FormData();retryForm.set('workbook_skill',skill);retryForm.set('review_workbook',new File([originalWorkbook],'authoritative-prefix-retry.xlsx'));
const retried=await importReviewedMultiSenseCsv({},retryForm);assert.equal(retried.words,2,JSON.stringify(retried));assert.equal(retried.issues?.length??0,0,JSON.stringify(retried));
const finalQueue=(await loadPendingPrefixWorkbookQueue(db,skill)).filter(r=>words.some(w=>w.id===r.wordId));assert.equal(finalQueue.length,2);assert(finalQueue.every(r=>!r.blockers.length),JSON.stringify(finalQueue.map(r=>r.blockers)));
const finalPublish=new FormData();finalPublish.set('skill',skill);for(const r of finalQueue){finalPublish.append('word_id',r.wordId);finalPublish.append('draft_id',r.id)}
try{await publishPrefixWorkbookWords(finalPublish);assert.fail('Expected redirect')}catch(e){assert.match(e.redirectTo??e.message,/published=2$/,e.redirectTo??e.message)}
const finalRuntime=await loadDynamicPrefixProfiles(db,child,{microSkillKeys:[skill],allowStagingProfiles:true});
for(const w of words)assert(finalRuntime.profiles.find(p=>p.microSkillKey===skill).wordsByCanonicalId.has(w.id));
let approvedEditWithoutUpload=false;
if(process.env.ADLE_CANONICAL_LESSON_REVALIDATION==='enabled'){
 const target=words.find(w=>w.display_word==='imperfect');
 const [current]=await loadReviewedMeaningBundles(db,[target.id]);
 const senseId=finalRuntime.profiles.find(p=>p.microSkillKey===skill).wordsByCanonicalId.get(target.id);
 const oldMeaning=senseId.derivedMeaning;
 const changed=structuredClone(current);changed.senseSet.senses[0].definition=oldMeaning==='Not perfect; having small faults.'?'Not perfect; having minor flaws.':'Not perfect; having small faults.';
 await read(db.rpc('import_reviewed_teaching_dictionary_word',{p_request_id:require('node:crypto').randomUUID(),p_word_id:changed.wordId,p_display_word:changed.displayWord,p_expected_reviewed_at:changed.sourceSenseReviewedAt,p_sense_set:changed.senseSet,p_analyses:changed.analyses,p_actor:actor,p_source_reference:'Disposable canonical revalidation proof: already reviewed definition update'}));
 const stillPublished=await loadDynamicPrefixProfiles(db,child,{microSkillKeys:[skill],allowStagingProfiles:true});
 assert.equal(stillPublished.profiles.find(p=>p.microSkillKey===skill).wordsByCanonicalId.get(target.id).derivedMeaning,oldMeaning,'Approved but unpublished facts cannot leak into a lesson');
 const pending=(await loadPendingPrefixWorkbookQueue(db,skill)).find(r=>r.wordId===target.id);
 assert(pending);assert.equal(pending.blockers.length,0,'Approved canonical edits must be ready without re-upload or reapproval');
 const publish=new FormData();publish.set('skill',skill);publish.append('word_id',pending.wordId);publish.append('draft_id',pending.id);
 try{await publishPrefixWorkbookWords(publish);assert.fail('Expected redirect')}catch(e){assert.match(e.redirectTo??e.message,/published=1$/)}
 const next=await loadDynamicPrefixProfiles(db,child,{microSkillKeys:[skill],allowStagingProfiles:true});
 assert.equal(next.profiles.find(p=>p.microSkillKey===skill).wordsByCanonicalId.get(target.id).derivedMeaning,changed.senseSet.senses[0].definition);
 approvedEditWithoutUpload=true;
}
const [authority,pool]=await Promise.all([loadTeachingDictionaryEvidenceAuthorityForSkill(db,'staging',skill),loadSpecialistBulkReview(db,skill,'dynamic_prefix_word_lab')]);
const covered=new Set([...pool.current.map(w=>w.canonicalWordId),...pool.rows.map(w=>w.id)]);assert(authority.every(r=>covered.has(r.canonicalWordId)),'Every assignment must be Active or in review');
const {selectDynamicPrefixWordLab,compileDynamicPrefixWordLabPayload}=require('../lib/adle/morphology/dynamic-prefix-word-lab');const latestRuntime=await loadDynamicPrefixProfiles(db,child,{microSkillKeys:[skill],allowStagingProfiles:true});const p=latestRuntime.profiles.find(p=>p.microSkillKey===skill);const target=words.find(w=>w.display_word==='imperfect');const selection=selectDynamicPrefixWordLab({profiles:[p],learningItems:[{learningItemId:'canonical-prefix-proof',childId:child,canonicalWordId:target.id,microSkillKey:skill,itemStatus:'pending',sourceKind:'verified_misspelling',sourceRef:'disposable-staging-proof',sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:'2026-01-01',rowStatus:'active'}]});assert(selection);const generated=compileDynamicPrefixWordLabPayload(selection);assert(generated);assert(generated.words.lesson.some(w=>w.canonicalWordId===target.id));if(process.env.ADLE_CANONICAL_LESSON_REVALIDATION==='enabled'){
 const raw=await read(db.from('canonical_teaching_dictionary_prefix_profiles').select('canonical_teaching_dictionary_prefix_members(canonical_word_id,source_metadata)').eq('micro_skill_key',skill).eq('row_status','active').single());
 const snapshots=await require('../lib/teaching-dictionary-manager/lesson-revalidation-source').loadPublishedPrefixPayloads(db,skill,raw.canonical_teaching_dictionary_prefix_members.map(m=>({wordId:m.canonical_word_id,contentVersionId:m.source_metadata?.contentVersionId})));
 for(const w of generated.words.lesson){const snapshot=snapshots.get(w.canonicalWordId);assert(snapshot,'Every target and practice word needs canonical publication proof');const selected=snapshot.senseSet.senses.find(s=>s.id===snapshot.skillSenseIds[skill]);assert.equal(w.derivedMeaning,selected.definition);assert.equal(w.audioText,selected.dictationSentence);assert.deepEqual(w.parts.map(p=>p.sourceText),snapshot.canonicalMorphology.parts.map(p=>p.sourceText));}
}
const result={canonicalFactsVerified:true,approvedEditWithoutUpload,generatedWords:generated.words.lesson.map(w=>w.displayWord),status:'passed',receipts,assigned:authority.length,active:pool.current.length,review:pool.rows.length};fs.writeFileSync('.tmp/prefix-workbook-canonical-facts-staging-proof.json',JSON.stringify(result,null,2));console.log(result);
})().catch(e=>{console.error(e);process.exitCode=1});
