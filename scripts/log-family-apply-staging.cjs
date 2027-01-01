const C=require('./helpers/log-family-staging.cjs'),{fs,a,D,q,pg,begin,split,log,old,root,plain}=C,S=require('./helpers/admin-family-review/state.cjs');
const mode=process.argv[2];a(['rehearse','apply'].includes(mode));const fixture=JSON.parse(fs.readFileSync(D+'staging-fixture.json'));
function preserve(before,after){
 const expected=structuredClone(before);
 for(const table of ['teaching_dictionary_reviewed_sense_sets','teaching_dictionary_current_sense_morphology','canonical_teaching_dictionary_word_metadata']){
  expected.facts[table]=expected.facts[table].filter(r=>r.canonical_word_id!==log.id);
 }
 const proof=S.preserve(expected,after);
 for(const table of ['teaching_dictionary_reviewed_sense_sets','teaching_dictionary_current_sense_morphology']){
  const original=before.facts[table].find(r=>r.canonical_word_id===log.id);
  const current=after.facts[table].find(r=>r.canonical_word_id===log.id&&(table.includes('sense_sets')||r.sense_id===fixture.rootSenseId));a(current);
  if(table.includes('sense_sets')){a.deepEqual(current.sense_set.senses.find(s=>s.id===fixture.rootSenseId),original.sense_set.senses[0]);for(const p of original.sense_set.pronunciations)a(current.sense_set.pronunciations.some(n=>JSON.stringify(n)===JSON.stringify(p)));}
  else for(const k of ['morphology_parts','morphology_joins','morphology_transformations','word_sum'])a.deepEqual(current[k],original[k]);
 }
 return{...proof,allowedDictionaryScope:'Log only; two ordinary meanings and precise UK pronunciation; Greek support sense unchanged'};
}
(async()=>{a(fs.existsSync(D+'staging-before-cross-lesson.private.json'));a(fs.existsSync(D+'staging-before-readiness.private.json'));a(JSON.parse(fs.readFileSync(D+'history-regression.json')).passed);if(mode==='apply')a(JSON.parse(fs.readFileSync(D+'staging-rehearsal.json')).passed);
 await begin();try{const before=await S.capture(q),result=await split(fixture),after=await S.capture(q),preservation=preserve(before,after);
 a.equal((await q('select count(*)::int n from teaching_dictionary_root_only_entries where canonical_word_id=$1',[log.id]))[0].n,0);const supports=await q('select * from canonical_teaching_dictionary_word_support where canonical_word_id=$1',[log.id]);a.equal(supports.length,1);a.equal(supports[0].review_status,'in_review');
 const bioAfter=await q('select * from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1',[fixture.biologyWordId]);a(bioAfter.some(m=>m.family_key===root));a(bioAfter.some(m=>m.family_key.includes('bio_root')));
 const review=await require('../lib/teaching-dictionary-manager/family-disposition').loadFamilyDispositionReview(C.db,old);a(review.choices.some(c=>c.wordId===fixture.biologyWordId&&c.targetFamilyKey===root&&c.kind==='root_component'));
 const receipt={passed:true,stagingOnly:true,mode,wordId:log.id,sourceKey:old,results:[{word:'log',wordId:log.id,sourceKey:old,targets:result.mappings}],...result,preservation,rootComponentLabel:true,bioAndLogComponentsPreserved:true,noNewLessonAssignments:true,productionUnchanged:true};
 if(mode==='apply'){await q('commit');fs.writeFileSync(D+'staging-apply.json',JSON.stringify(receipt,null,2));fs.writeFileSync(D+'staging-preservation-before.private.json',JSON.stringify(plain(before)),{mode:0o600});fs.writeFileSync(D+'staging-preservation-after.private.json',JSON.stringify(plain(after)),{mode:0o600});}
 else{await q('rollback');fs.writeFileSync(D+'staging-rehearsal.json',JSON.stringify(receipt,null,2));}
 console.log({passed:true,mode,mappings:result.mappings.length,preservation});
 }catch(e){await q('rollback').catch(()=>{});throw e}finally{await pg.end()}})().catch(e=>{console.error(e.stack?.slice(0,3500));process.exitCode=1});
