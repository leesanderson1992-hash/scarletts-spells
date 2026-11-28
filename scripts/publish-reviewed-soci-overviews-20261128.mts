import fs from 'node:fs';import assert from 'node:assert/strict';import {parseEnv}from'node:util';import pg from'pg';
import{publicationBlockers}from'../lib/teaching-dictionary-manager/contracts';
const prod=process.argv.includes('--production'),apply=process.argv.includes('--apply'),environment=prod?'production':'staging';
const dir='outputs/soci-family-import-20261128',data=JSON.parse(fs.readFileSync('data/teaching-dictionary/soci-family-owner-review-2026-11-28.json','utf8'));
fs.mkdirSync(dir,{recursive:true});
const imported=JSON.parse(fs.readFileSync(`${dir}/${environment}-import-applied.json`,'utf8'));const bundles=imported.reviewed;const metadata=bundles.map((b:{displayWord:string;metadata:unknown})=>({normalisedWord:b.displayWord,payload:b.metadata,error:null}));assert.equal(bundles.length,10);
const e=parseEnv(fs.readFileSync(prod?'.env.local':'.env.staging.local','utf8')),conn=prod?e.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:e.SUPABASE_STAGING_DB_URL;assert(conn && conn.includes(prod?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk'));const actor=prod?'a28d4885-8328-4853-ba11-6c676619b9ea':e.STAGING_ADMIN_USER_ID;
const db=new pg.Client({connectionString:conn,ssl:{rejectUnauthorized:false},connectionTimeoutMillis:15000,query_timeout:45000});await db.connect();const q=async(s:string,p:unknown[]=[]) =>(await db.query(s,p)).rows;
try{await q('begin isolation level serializable');await q('set local jit=off');await q("set local statement_timeout='40s'");
 const head=await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]);
 const links=await q('select canonical_word_id,sense_id,family_key,component_part_id from teaching_dictionary_current_sense_family_memberships where family_key=$1 order by canonical_word_id,sense_id',[data.family]);const results=[];
 for(const b of bundles){
  const w=(await q("select * from canonical_teaching_dictionary_words where normalised_word=$1 and dialect_code='en-GB' and row_status='active'",[b.displayWord]));assert.equal(w.length,1);const id=w[0].id;
  const senses=(await q('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[id]))[0].sense_set;assert.deepEqual(senses,b.senseSet);
  // Social and Society have reviewed shared Overviews with governed dependencies.
  // Preserve their meanings, sentences and identities. The new root analyses
  // and additional approved meanings live in the canonical sense tables.
  // Preserve the old shared morphology projection and route records rather than
  // using an unrouted publisher to replace a governed historical dependency.
  if(['social','society'].includes(b.displayWord)){
   const existing=(await q("select w.review_status,m.written_syllable_breakdown,m.phoneme_hint,d.dictation_sentence,d.dictation_target_token_index,(select definition from teaching_dictionary_definition_versions where canonical_word_id=w.id and route_id is null order by published_at desc limit 1) definition from canonical_teaching_dictionary_words w join canonical_teaching_dictionary_word_metadata m on m.canonical_word_id=w.id and m.row_status='active' join canonical_teaching_dictionary_dictation_sentences d on d.canonical_word_id=w.id and d.row_status='active' where w.id=$1",[id]))[0];
   if(prod){
    const prior=data.originalSnapshot.extra.find((x:{canonical_word_id:string})=>x.canonical_word_id===id);assert(prior);assert.equal(existing.definition,prior.definition);assert.equal(existing.dictation_sentence,prior.dictation_sentence);
   }
   if(prod||existing?.definition===b.metadata.definition&&existing.dictation_sentence===b.metadata.dictationSentence){
    assert.equal(existing.review_status,'approved_for_first_exposure');assert.equal(existing.dictation_target_token_index,b.metadata.dictationTargetTokenIndex);assert.equal(existing.phoneme_hint,b.metadata.metadata.phoneme_hint);assert.equal(existing.written_syllable_breakdown,b.metadata.writtenSyllableBreakdown);
    const routeBefore=await q('select * from teaching_dictionary_route_content_versions where canonical_word_id=$1 order by id',[id]);
    const analyses=await q('select sense_id,morphology_parts,word_sum from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 order by sense_id',[id]);
    for(const a of b.analyses){const saved=analyses.find(s=>s.sense_id===a.senseId);assert(saved);assert.deepEqual(saved.morphology_parts,a.parts);assert.equal(saved.word_sum,a.wordSum);}
    assert.deepEqual(await q('select * from teaching_dictionary_route_content_versions where canonical_word_id=$1 order by id',[id]),routeBefore);
    results.push({word:b.displayWord,wordId:id,overviewPublished:false,existingSharedOverviewPreserved:true,canonicalSenseFactsVerified:true,publishedRouteFactsPreserved:true});console.log(environment+': existing Social/Society overview and route records preserved; canonical root facts verified');continue;
   }
  }
  const meta=metadata.find((r:{normalisedWord:string})=>r.normalisedWord===b.displayWord)!;assert(!meta.error);const payload=structuredClone(meta.payload),a=b.analyses[0];payload.senseSet=b.senseSet;payload.dictationVariants=[{id:'primary',sentence:payload.dictationSentence,audioText:payload.dictationSentence,targetTokenIndex:payload.dictationTargetTokenIndex}];
  const live=(await q('select skill_keys from teaching_dictionary_import_live_skill_keys($1,array[$2::uuid])',[environment,id]))[0].skill_keys;payload.skillKeys=live;payload.requestedSkillKeys=[];payload.routeContents=[];delete payload.rootFamilyReview;
  payload.provenance={...payload.provenance,sourceCategory:'internal_authored',confidence:'high',sourceName:'Owner approved Soci family overview',sourceUseNote:'Owner approved all ten Soci review spellings and meanings, 2026-11-28. Shared Overview publication of the same approved meaning, morphology and metadata. Source sheet: 1onpnqhK3bI5Z0GiHeMeut7a6FF8wajznohwwlrSi-7M.'};
  payload.canonicalMorphology={...payload.canonicalMorphology,parts:a.parts,joins:a.joins,transformations:a.transformations,wordSum:a.wordSum,rawPartOfSpeech:b.senseSet.senses[0].partOfSpeech,analysisStatus:'approved'};
  assert.deepEqual(publicationBlockers(payload,b.displayWord,{requireCanonicalParts:true}),[],'Incomplete overview: '+b.displayWord);
  const draft=(await q("insert into teaching_dictionary_manager_drafts(canonical_word_id,normalised_word,dialect_code,payload,source_kind,source_reference,created_by) values($1,$2,'en-GB',$3,'manual',$4,$5) returning id",[id,b.displayWord,JSON.stringify(payload),payload.provenance.sourceUseNote,actor]))[0].id;
  await q('select review_teaching_dictionary_overview($1,$2)',[draft,actor]);await q('savepoint publish_overview');
  try{assert.equal((await q('select publish_teaching_dictionary_manager_draft($1,$2) id',[draft,actor]))[0].id,id);}catch(error){await q('rollback to savepoint publish_overview');if(!(error instanceof Error)||!error.message.includes('TEACHING_DRAFT_ROUTE_RELEASE_REQUIRED'))throw error;assert.equal((await q('select publish_teaching_dictionary_reviewed_unrouted_draft($1,$2,$3) id',[draft,actor,environment]))[0].id,id);}
  assert.deepEqual((await q('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[id]))[0].sense_set,senses);
  const saved=(await q("select w.review_status,m.written_syllable_breakdown,x.morphology_parts,x.word_sum,x.raw_morpholex_pos,d.dictation_sentence,d.dictation_target_token_index,(select definition from teaching_dictionary_definition_versions where canonical_word_id=w.id and route_id is null order by published_at desc limit 1) definition from canonical_teaching_dictionary_words w join canonical_teaching_dictionary_word_metadata m on m.canonical_word_id=w.id and m.row_status='active' join canonical_teaching_dictionary_word_morphology x on x.canonical_word_id=w.id and x.row_status='active' join canonical_teaching_dictionary_dictation_sentences d on d.canonical_word_id=w.id and d.row_status='active' where w.id=$1",[id]))[0];assert(saved);assert.equal(saved.review_status,'approved_for_first_exposure');assert.equal(saved.definition,payload.definition);assert.equal(saved.dictation_sentence,payload.dictationSentence);assert.equal(saved.dictation_target_token_index,payload.dictationTargetTokenIndex);assert.equal(saved.word_sum,a.wordSum);assert.deepEqual(saved.morphology_parts,a.parts);assert.equal(saved.written_syllable_breakdown,payload.writtenSyllableBreakdown);
  assert.deepEqual((await q('select skill_keys from teaching_dictionary_import_live_skill_keys($1,array[$2::uuid])',[environment,id]))[0].skill_keys,live);
  results.push({word:b.displayWord,wordId:id,draftId:draft,overviewPublished:true});console.log(environment+': shared overview verified '+b.displayWord);
 }
 assert.deepEqual(await q('select canonical_word_id,sense_id,family_key,component_part_id from teaching_dictionary_current_sense_family_memberships where family_key=$1 order by canonical_word_id,sense_id',[data.family]),links);
 assert.deepEqual(await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]),head);
 await q(apply?'commit':'rollback');const report={environment,applied:apply,approvedSenseFactsPreserved:true,familyLinksPreserved:true,lessonActivationUnchanged:true,words:results};fs.writeFileSync(`${dir}/${environment}-overview-${apply?'applied':'dry'}.json`,JSON.stringify(report,null,2));console.log({environment,applied:apply,words:results.length});
}catch(error){await q('rollback');throw error;}finally{await db.end();}
