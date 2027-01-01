const Workbook=require('exceljs').Workbook;
module.exports=async function workbookProof(C,batch,results){const {a,q,db,environment,fs,D}=C,{approvedWorkbookFamily,createWorkbookFamily}=require('../../lib/teaching-dictionary-manager/workbook-family-resolution'),checks=[];
 if(batch==='present'){
  const {loadWordGrammaticalLinks}=require('../../lib/teaching-dictionary-manager/grammatical-links');
  for(const r of results){const links=await loadWordGrammaticalLinks(db,r.wordId);a(links.some(l=>l.relation_kind==='reviewed_present_form'&&l.sense_id===r.senseId&&l.current),'Current present form not visible');
   a.equal((await approvedWorkbookFamily(db,r.familyKey,false))?.key,r.retired?r.targetFamilyKey:r.familyKey);
   a.equal((await q('select count(*)::int n from teaching_dictionary_irregular_past_choices where relationship_id=$1',[r.relationshipId]))[0].n,0);
   checks.push({word:r.word,grammarVisible:true,pastChoice:false,oldWorkbookKeyRetained:true,retirement:r.retired?'History':'Held for Is-not contraction'});
  }return{passed:true,environment,batch,checks};
 }
 const {buildReviewWorkbook,readReviewWorkbook}=require('../../lib/teaching-dictionary-manager/review-workbook'),old='cry_noun_base_family',tears='cry_verb_y_ed_base_cry_verb_1_base_family',call='cry_verb_y_ed_base_cry_verb_2_base_family',r=results[0],bundles=[],families=new Map(),selected=new Map();
 for(const n of ['cry','cries','cried']){const w=(await q("select * from canonical_teaching_dictionary_words where normalised_word=$1 and row_status='active' and dialect_code='en-GB'",[n]))[0],set=(await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[w.id]))[0],maps=r.mappings.filter(m=>m.wordId===w.id),ids=[...new Set(maps.map(m=>m.senseId))],morph=await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1',[w.id]);a(ids.length);
  bundles.push({wordId:w.id,displayWord:w.display_word,sourceSenseReviewedAt:set.token,senseSet:{...set.sense_set,senses:set.sense_set.senses.filter(s=>ids.includes(s.id))},analyses:morph.filter(m=>ids.includes(m.sense_id)).map(m=>{const target=maps.find(t=>t.senseId===m.sense_id);return{senseId:m.sense_id,parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum,requestedSkillKeys:[],familyKey:target.targetFamilyKey,componentPartId:target.componentPartId,relationshipKind:n==='cry'?'free_base':'regular_inflection'};})});families.set(w.display_word,[tears,call]);selected.set(w.id,ids);
  for(const m of maps)if(environment==='production')a.equal((await approvedWorkbookFamily(db,old,false,{wordId:w.id,senseId:m.senseId,componentPartId:m.componentPartId,definition:set.sense_set.senses.find(s=>s.id===m.senseId).definition}))?.key,m.targetFamilyKey);
 }
 const skill='D4_MOR_BASE_WORDS_IDENTIFY_BASE',bytes=await buildReviewWorkbook({skill,title:'Reviewed Cry cores',bundles,notes:new Map(),families,selectedSenseIds:selected}),variants=[];
 for(const variant of ['current','older-keys']){const book=new Workbook();await book.xlsx.load(bytes);const sheet=book.getWorksheet('Words to review'),headers=sheet.getRow(3).values;
  if(variant==='older-keys')sheet.eachRow((row,n)=>{if(n<=3)return;for(let col=1;col<headers.length;col++)if((headers[col]==='Word family'||/^Part \d+ family key$/.test(String(headers[col])))&&row.getCell(col).text)row.getCell(col).value=old;});
  const file=Buffer.from(await book.xlsx.writeBuffer()),parsed=await readReviewWorkbook(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),skill,{decisions:[],resolve:async(_,decision,context)=>approvedWorkbookFamily(db,decision.familyKey,false,context)});
  a.equal(parsed.pendingFamilies.length,0,JSON.stringify(parsed.pendingFamilies));
  fs.writeFileSync(D+environment+'-cry-'+variant+'.xlsx',file);variants.push({variant,pendingFamilies:parsed.pendingFamilies.length,selectedWords:parsed.reviewSummary.selectedWords});
 }
 const before=(await q('select count(*)::int n from canonical_teaching_dictionary_lexical_base_families'))[0].n;
 a.equal((await createWorkbookFamily(db,C.actor,'cry','cry-noun-call',null)).key,call);a.equal((await q('select count(*)::int n from canonical_teaching_dictionary_lexical_base_families'))[0].n,before,'Authoring retry created another family');
 const mixed=(await q("select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=(select id from canonical_teaching_dictionary_words where normalised_word='cries' and row_status='active' and dialect_code='en-GB')"))[0].sense_set.senses.find(s=>s.id==='review');a.deepEqual(mixed,r.existingMixedCriesMeaning);
 return{passed:true,environment,batch,variants,noDuplicateOnAuthoringRetry:true,oldMixedMeaningAndLessonsRetained:true,nounSharesCallingOutCore:true};
};
