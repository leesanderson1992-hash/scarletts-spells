const C=require('../log-family-staging-common.cjs'),{randomUUID}=require('crypto'),M=require('module');
const {fs,a,D,q,pg,actor,plain,hash}=C,source=JSON.parse(fs.readFileSync(D+'production-inventory.private.json'));
const db=require('../helpers/completed-dictionary-staging/adapter.cjs').adapter(pg),prior=M._load;
M._load=function(n,...args){if(n==='server-only')return{};if(n==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>db};if(n==='next/cache')return{unstable_cache:f=>f,cacheTag(){},cacheLife(){},revalidateTag(){},revalidatePath(){},updateTag(){}};return prior.call(this,n,...args)};require('tsx/cjs');
Object.assign(process.env,C.env,{ADLE_ROUTE_ACTIVATION_ENVIRONMENT:'staging',ADLE_IRREGULAR_PAST_NATIVE_WORKBOOK:'enabled'});
const log=source.words.find(w=>w.normalised_word==='log'),old='log_noun_base_family',root='log_root_log_reasoning_study_root_base_family';
const ref='Owner-authorised staging Log trial: distinct wood and record meanings; study root remains support, never a filler. Preserve old workbook keys, existing lessons, Bio links and levelling. Production unchanged.';
const planFile=D+'requests.private.json';
if(!fs.existsSync(planFile))fs.writeFileSync(planFile,JSON.stringify({requests:Array.from({length:24},()=>randomUUID())}),{mode:0o600,flag:'wx'});
const requests=JSON.parse(fs.readFileSync(planFile)).requests;
async function seed(){
 a.equal((await q("select count(*)::int n from canonical_teaching_dictionary_words where normalised_word='log' and row_status='active'"))[0].n,0,'Do not overwrite an independent staged Log');
 const pool=await require('../../lib/teaching-dictionary-manager/greek-root-native-preflight').readActiveGreekPool(db,'staging');
 const template=(await q("select * from canonical_teaching_dictionary_words where normalised_word='actual' and row_status='active' limit 1"))[0];a(template);
 const word={...log,import_batch_id:template.import_batch_id,source_id:template.source_id,source_sheet:'Owner-authorised family batch staging mirror',source_row_hash:hash(['log-staging',log.id]),source_use_note:ref};
 await q('insert into canonical_teaching_dictionary_words select * from jsonb_populate_record(null::canonical_teaching_dictionary_words,$1)',[JSON.stringify(word)]);
 for(const support of source.support.filter(r=>r.canonical_word_id===log.id&&r.row_status==='active')){
  // Mirror the referenced catalogue label, without assigning or publishing a lesson.
  if(!(await q('select 1 from micro_skill_catalog where micro_skill_key=$1',[support.micro_skill_key])).length){
   const skill=source.skills.find(s=>s.micro_skill_key===support.micro_skill_key);a(skill);
   await q('insert into micro_skill_catalog select * from jsonb_populate_record(null::micro_skill_catalog,$1)',[JSON.stringify(skill)]);
  }
 }
 for(const [label,table]of Object.entries({metadata:'canonical_teaching_dictionary_word_metadata',globalMorph:'canonical_teaching_dictionary_word_morphology',sentences:'canonical_teaching_dictionary_dictation_sentences',support:'canonical_teaching_dictionary_word_support'})){
  for(const original of source[label].filter(r=>r.canonical_word_id===log.id&&r.row_status==='active')){
   const row={...original,id:label==='globalMorph'?requests[0]:randomUUID(),import_batch_id:template.import_batch_id,source_id:template.source_id,source_sheet:'Owner-authorised Log staging mirror',source_row_hash:hash(['log-staging',label,original.id]),source_use_note:ref};
   await q('insert into '+table+' select * from jsonb_populate_record(null::'+table+',$1)',[JSON.stringify(row)]);
  }
 }
 const set=source.sets.find(s=>s.canonical_word_id===log.id),analyses=source.morph.filter(m=>m.canonical_word_id===log.id).map(m=>({senseId:m.sense_id,parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum,requestedSkillKeys:[]}));a(set);
 await q('select review_teaching_dictionary_multi_sense_csv($1,$2,null,$3,$4,$5,$6)',[requests[1],log.id,JSON.stringify(set.sense_set),JSON.stringify(analyses),actor,ref+' Baseline mirrors the existing root-only Production meaning.']);
 for(const f of source.rawFamilies.filter(f=>f.base_lemma==='log')){
  const row={...f,review_status:'draft',reviewed_by:actor,reviewed_at:new Date().toISOString(),created_at:new Date().toISOString(),source_reference:ref};
  await q('insert into canonical_teaching_dictionary_lexical_base_families select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1)',[JSON.stringify(row)]);
  for(const metadata of source.rootMetadata.filter(r=>r.family_key===f.family_key&&r.revision===f.revision))await q('insert into canonical_teaching_dictionary_lexical_root_metadata select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_root_metadata,$1)',[JSON.stringify({...metadata,reviewed_by:actor,source_reference:ref,approval_reference:ref})]);
  if(f.family_key!==old)await q("update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1 and revision=$2",[f.family_key,f.revision]);
 }
 const bio=(await q("select * from canonical_teaching_dictionary_words where normalised_word='biology' and row_status='active' and dialect_code='en-GB'"))[0];a(bio);
 const morphs=await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 order by reviewed_at',[bio.id]);
 const chosen=morphs.find(m=>m.morphology_parts.some(p=>p.kind==='root'&&p.sourceText==='log')&&!pool?.roster.some(r=>r.canonicalWordId===bio.id&&r.senseId===m.sense_id));a(chosen,'A non-published existing Biology meaning is needed for the older-key fixture');
 const component=chosen.morphology_parts.find(p=>p.kind==='root'&&p.sourceText==='log');
 await q("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,'derived','approve',$7,$8)",[requests[2],bio.id,chosen.sense_id,chosen.id,root,component.id,actor,ref+' Preserve the existing Biology parts and Bio component membership.']);
 let global=(await q('select * from canonical_teaching_dictionary_word_morphology where canonical_word_id=$1 order by created_at desc limit 1',[bio.id]))[0];
 if(!global){const prodBio=source.words.find(w=>w.normalised_word==='biology'),original=source.globalMorph.find(m=>m.canonical_word_id===prodBio.id&&m.row_status==='active');a(original);global={...original,id:requests[3],canonical_word_id:bio.id,import_batch_id:template.import_batch_id,source_id:template.source_id,row_status:'retired',source_sheet:'Owner-authorised Log historical-key provenance',source_row_hash:hash(['log-bio-provenance',bio.id]),source_use_note:ref};await q('insert into canonical_teaching_dictionary_word_morphology select * from jsonb_populate_record(null::canonical_teaching_dictionary_word_morphology,$1)',[JSON.stringify(global)]);}
 for(const member of source.rawMembers.filter(r=>r.family_key===old)){
  const isLog=member.canonical_word_id===log.id,row={...member,canonical_word_id:isLog?log.id:bio.id,canonical_morphology_id:isLog?requests[0]:global.id,source_reference:ref+' Historical source-key QA mirror, not a new spelling approval.'};
  a(isLog||source.words.find(w=>w.id===member.canonical_word_id)?.normalised_word==='biology');await q('insert into canonical_teaching_dictionary_lexical_base_family_members select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_family_members,$1)',[JSON.stringify(row)]);
 }
 await q("update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1",[old]);
 const after=await require('../../lib/teaching-dictionary-manager/greek-root-native-preflight').readActiveGreekPool(db,'staging');a.deepEqual(plain(after),plain(pool),'The fixture changed an existing published Greek lesson');
 return{wordId:log.id,oldKey:old,rootKey:root,biologyWordId:bio.id,biologySenseId:chosen.sense_id,biologyPartId:component.id,biologyMorphId:chosen.id,rootSenseId:set.sense_set.senses[0].id,publishedGreekPool:plain(pool),productionIdsAreNotStagingBiologyIds:true};
}
const split=require('./log-meaning-split.cjs').createLogMeaningSplit({q,a,requests,actor,ref,wordId:log.id,old,root,environment:'staging'});

module.exports={...C,source,db,requests,log,old,root,ref,seed,split};
