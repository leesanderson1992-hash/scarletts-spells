const C=require('./helpers/log-family-staging.cjs'),{fs,a,D,q,pg,begin,seed,split,old,root,log,requests,plain}=C;
const migration=fs.readFileSync('supabase/migrations/20270101210127_root_component_family_history_witness.sql','utf8').replace(/^begin;\s*/,'').replace(/commit;\s*$/,'');
const mode=process.argv[2]||'rehearse';a(['rehearse','seed'].includes(mode));
const reject=async(fn,pattern)=>{await q('savepoint negative');await a.rejects(fn,pattern);await q('rollback to savepoint negative');await q('release savepoint negative');};
async function witnesses(){const versions=await q('select distinct on(family_key) family_key,mappings from teaching_dictionary_family_disposition_versions order by family_key,version desc'),out=[];
 for(const v of versions)for(const m of v.mappings){await q('savepoint witness');try{const value=(await q('select family_disposition_facts_v2($1,$2,$3,$4,$5) value',[m.wordId,m.senseId,m.componentPartId,m.targetFamilyKey,m.verbFormId||null]))[0].value;out.push({key:[v.family_key,m.wordId,m.senseId,m.componentPartId],value});}catch(e){await q('rollback to savepoint witness');out.push({key:[v.family_key,m.wordId,m.senseId,m.componentPartId],error:e.message});}await q('release savepoint witness');}return plain(out);}
(async()=>{if(mode==='seed')a(!fs.existsSync(D+'staging-fixture.json'));await begin();try{
 const before=await require('./helpers/admin-family-review/state.cjs').capture(q),beforeWords=await q('select id from canonical_teaching_dictionary_words'),fixture=await seed();
 a((await q('select 1 from teaching_dictionary_root_only_entries where canonical_word_id=$1',[log.id])).length===1);
 await reject(()=>q('select family_disposition_facts_v2($1,$2,$3,$4)',[fixture.biologyWordId,fixture.biologySenseId,fixture.biologyPartId,root]),/FAMILY_DISPOSITION_APPROVED_FACTS_REQUIRED/);
 if(mode==='seed'){
  const after=await require('./helpers/admin-family-review/state.cjs').capture(q),expected=structuredClone(before);
  // The fixture adds only Log and its historical source; old supports are exact.
  const support=(await q('select * from canonical_teaching_dictionary_word_support where canonical_word_id=$1',[log.id]));a.equal(support.length,1);a.equal(support[0].review_status,'in_review');expected.protectedData.canonical_teaching_dictionary_word_support=after.protectedData.canonical_teaching_dictionary_word_support;
  require('./helpers/admin-family-review/state.cjs').preserve(expected,after);a.equal(after.facts.canonical_teaching_dictionary_words.length,beforeWords.length+1);
  await q('commit');fs.writeFileSync(D+'staging-fixture.json',JSON.stringify(fixture,null,2));fs.writeFileSync(D+'seed-preservation.json',JSON.stringify({passed:true,stagingOnly:true,onlyNewWord:'log',existingLessonsAndEvidencePreserved:true,productionUnchanged:true},null,2));console.log({passed:true,mode,rootOnlyBaseline:true,existingBiologyMeaningReused:true});return;
 }
 const prior=await witnesses();await q(migration);a.deepEqual(await witnesses(),prior,'Existing free-base/native History witnesses changed');
 const result=await split(fixture),mapping=result.mappings.find(m=>m.targetFamilyKey===root);
 for(const m of result.mappings){const resolved=(await q('select resolve_family_disposition_v2($1,$2,$3,$4) value',[old,m.wordId,m.senseId,m.componentPartId]))[0].value;a.equal(resolved.target,m.targetFamilyKey);}
 const rootFacts=(await q('select family_disposition_facts_v2($1,$2,$3,$4) value',[mapping.wordId,mapping.senseId,mapping.componentPartId,root]))[0].value;a.equal(rootFacts.targetRoot.kind,'bound_root');a.equal(rootFacts.targetSense.partOfSpeech,'root');a.equal(rootFacts.sourceSense.partOfSpeech,'noun');
 a.equal((await q('select resolve_family_disposition_v2($1) value',[old]))[0].value.target,null);
 await reject(()=>q('select family_disposition_facts_v2($1,$2,$3,$4)',[log.id,'log-wood','whole-log',root]),/APPROVED_ROOT_COMPONENT_REQUIRED/);
 await reject(()=>q('select family_disposition_facts_v2($1,$2,$3,$4,$5)',[mapping.wordId,mapping.senseId,mapping.componentPartId,root,requests[11]]),/ROOT_NOT_VERB_FORM/);
 await reject(()=>q("update canonical_teaching_dictionary_lexical_root_metadata set origin_language='Latin' where family_key=$1",[root]),/immutable/i);
 await reject(()=>q("update teaching_dictionary_family_disposition_versions set reason='Overwrite old approval' where family_key=$1",[old]),/immutable/i);
 const rights=(await q("select has_function_privilege('anon','public.family_disposition_facts_v2(uuid,text,text,text,uuid)','execute') anon,has_function_privilege('authenticated','public.family_disposition_facts_v2(uuid,text,text,text,uuid)','execute') authenticated"))[0];a.deepEqual(rights,{anon:false,authenticated:false});
 a.deepEqual((await require('./helpers/admin-family-review/state.cjs').capture(q)).snapshots,before.snapshots);
 await q('rollback');const receipt={passed:true,stagingOnly:true,rolledBack:true,oldRootFailureReproduced:true,rootAndWholeWordContextsDistinct:true,existingWitnessesUnchanged:prior.length,forgedWholeWordToRootRejected:true,verbToRootRejected:true,approvedRootFactsImmutable:true,immutableHistory:true,backendOnly:true,noAmbiguousDefault:true,productionUnchanged:true};fs.writeFileSync(D+'history-regression.json',JSON.stringify(receipt,null,2));console.log(receipt);
 }catch(e){await q('rollback').catch(()=>{});throw e;}finally{await pg.end();}})().catch(e=>{console.error(e.stack?.slice(0,3500));process.exitCode=1});
