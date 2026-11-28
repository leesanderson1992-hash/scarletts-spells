import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {parseEnv,isDeepStrictEqual} from 'node:util';
import pg from 'pg';
import {parseMultiSenseCsv} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {parseDictionaryCsv} from '../lib/teaching-dictionary-manager/csv';
import {reviewedAffixMeanings,unreviewedAffixMeaningParts} from '../lib/teaching-dictionary-manager/affix-meanings';
import {WORD_METADATA_FIELDS} from '../lib/teaching-dictionary-manager/contracts';
import {evaluateLessonCandidate} from '../lib/teaching-dictionary-manager/lesson-candidate';
const prod=process.argv.includes('--production'),apply=process.argv.includes('--apply'),environment=prod?'production':'staging';
const dir='outputs/posit-family-import-20261128',e=parseEnv(fs.readFileSync(prod?'.env.local':'.env.staging.local','utf8'));
const conn=prod?e.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:e.SUPABASE_STAGING_DB_URL;assert(conn && conn.includes(prod?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk'));
fs.mkdirSync(dir,{recursive:true});
const actor=prod?'a28d4885-8328-4853-ba11-6c676619b9ea':e.STAGING_ADMIN_USER_ID;
const approved=JSON.parse(fs.readFileSync('data/teaching-dictionary/posit-family-owner-review-2026-11-28.json','utf8'));
const live=approved.source as {sheet:string;values:(string|number)[][]}[];
const csv=(sheet:string)=>{const rows=live.find(s=>s.sheet===sheet)!.values;return rows.map(r=>rows[0].map((_,i)=>'"'+String(r[i]??'').replaceAll('"','""')+'"').join(',')).join('\r\n');};
const bundles=parseMultiSenseCsv(csv('Meanings CSV')),metadata=parseDictionaryCsv(csv('Dictionary CSV'));assert.equal(bundles.length,11);assert.equal(metadata.length,11);assert(metadata.every(r=>!r.error));
const plan={family:approved.family};
for(const b of bundles)for(const a of b.analyses){assert.equal(a.familyKey,approved.proposedFamilyKey);a.familyKey=plan.family;}
assert.equal(bundles.reduce((n,b)=>n+b.senseSet.senses.length,0),17);
const snapshot=approved.originalSnapshot;
assert.deepEqual(bundles.map(b=>b.displayWord).sort(),['position','reposition','deposit','deposition','depositor','composite','composition','preposition','opposite','opposition','imposition'].sort());
for(const b of bundles){const meta=metadata.find(r=>r.normalisedWord===b.displayWord)!.payload;const sense=b.senseSet.senses.find(s=>s.partOfSpeech!=='root')!;assert.equal(meta.definition,sense.definition,'Google dictionary and meanings disagree: '+b.displayWord);}
const source='Owner approved Posit Google Sheet import 2026-11-28: 1eBMoLv8vsv1pKLNZdLcQBI2uE9B8ObJPjJkeOogq2uA. Eleven approved spellings, seventeen meanings. Add a separate Put, place root sense to existing posit, preserve its ordinary verb and free-base family, create its reviewed Latin root family, and assign all seventeen approved meanings. Resolve the proposed family key through the canonical root-creation helper. Dictionary facts only; no lesson-pool publication.';
const db=new pg.Client({connectionString:conn,ssl:{rejectUnauthorized:false},connectionTimeoutMillis:15000,query_timeout:45000});await db.connect();console.log(environment+': connected');const q=async(s:string,p:unknown[]=[]) =>(await db.query(s,p)).rows;
try{
 await q('begin isolation level serializable');await q('set local jit=off');await q("set local statement_timeout='40s'");
 const headBefore=await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]);
 const relatedBefore=await q("select canonical_word_id,sense_id,family_key from teaching_dictionary_current_sense_family_memberships where family_key in ('veget_bound_root_base_family','scribe_root_root_base_family','struct_bound_root_base_family','cred_root_root_base_family') order by canonical_word_id,sense_id");
 const prefixes=await q("select prefix_choices from canonical_teaching_dictionary_prefix_profiles where row_status='active' and review_status='approved_for_first_exposure'");
 const suffixes=await q("select micro_skill_key,meaning_bins from canonical_teaching_dictionary_suffix_profiles where row_status='active' and review_status='approved_for_first_exposure'");
 const affixes=await q("select part_kind,source_text,gloss from canonical_teaching_dictionary_affix_meanings where row_status='active' and review_status='approved'");
 console.log(environment+': loaded current affix choices');
 const choices=reviewedAffixMeanings(prefixes,suffixes,affixes);
 for(const b of bundles)for(const a of b.analyses)for(const p of a.parts.filter(p=>p.kind==='prefix'||p.kind==='suffix')){
  if(!choices[p.sourceText]?.includes(p.gloss)){
   // Explicit dictionary choices override profile fallbacks: carry those approved choices forward first.
   for(const gloss of choices[p.sourceText]??[])await q('select register_teaching_dictionary_affix_meaning($1,$2,$3,$4)',[p.kind,p.sourceText,gloss,actor]);
   await q('select register_teaching_dictionary_affix_meaning($1,$2,$3,$4)',[p.kind,p.sourceText,p.gloss,actor]);
  }
 }
 console.log(environment+': registered approved affix meanings');
 const afterChoices=reviewedAffixMeanings(prefixes,suffixes,await q("select part_kind,source_text,gloss from canonical_teaching_dictionary_affix_meanings where row_status='active' and review_status='approved'"));
 for(const [form,meanings]of Object.entries(choices))assert(meanings.every(m=>afterChoices[form]?.includes(m)),'Existing affix meaning lost: '+form);
 for(const b of bundles)for(const a of b.analyses)assert.deepEqual(unreviewedAffixMeaningParts(a.parts,afterChoices),[]);
 let posit=(await q("select w.*,s.sense_set,s.reviewed_at::text from canonical_teaching_dictionary_words w left join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id where w.normalised_word='posit' and w.dialect_code='en-GB' and w.row_status='active' for update of w"))[0];assert(posit||!prod,'Existing ordinary posit required in production');posit??={id:null,sense_set:null,reviewed_at:null};
 const anchorSnapshot=snapshot.words.find((w:{word:{normalised_word:string}})=>w.word.normalised_word==='posit');assert(anchorSnapshot);
 if(prod)assert.equal(posit.id,anchorSnapshot.word.id);
 const ordinaryBefore=await q("select * from canonical_teaching_dictionary_lexical_base_families where family_key='posit_verb_base_family' order by revision");
 const poseBefore=await q("select * from teaching_dictionary_root_skill_families where family_key='pose_bound_root_base_family'");
 const ordinaryId=posit.sense_set?.senses.find((s:{partOfSpeech:string})=>s.partOfSpeech!=='root')?.id??'posit-verb';
 const senseSet=posit.sense_set??{pronunciations:[{id:'legacy-pronunciation',ipa:anchorSnapshot.metadata.phoneme_hint,spokenSyllableCount:anchorSnapshot.metadata.syllables,stressPattern:anchorSnapshot.metadata.stress_pattern}],senses:[{id:ordinaryId,definition:anchorSnapshot.extraDefinition??snapshot.extra.find((x:{canonical_word_id:string})=>x.canonical_word_id===anchorSnapshot.word.id).definition,partOfSpeech:'verb',pronunciationId:'legacy-pronunciation',dictationSentence:snapshot.extra.find((x:{canonical_word_id:string})=>x.canonical_word_id===anchorSnapshot.word.id).dictation_sentence,dictationTargetTokenIndex:snapshot.extra.find((x:{canonical_word_id:string})=>x.canonical_word_id===anchorSnapshot.word.id).dictation_target_token_index}]};
 if(!senseSet.senses.some((s:{id:string})=>s.id==='posit-bound-root'))senseSet.senses.push({id:'posit-bound-root',definition:'Put, place',partOfSpeech:'root',pronunciationId:null,dictationSentence:null,dictationTargetTokenIndex:null});
 const anchorAnalyses=[{senseId:ordinaryId,parts:[{id:'base',kind:'base',sourceText:'posit',surfaceText:'posit',gloss:'To suggest an idea as a possible explanation.',displayRange:{start:0,end:5}}],joins:[],transformations:[],wordSum:'posit → posit',familyKey:'posit_verb_base_family',componentPartId:'base',relationshipKind:'derived',requestedSkillKeys:[]},{senseId:'posit-bound-root',parts:[{id:'root',kind:'root',sourceText:'posit',surfaceText:'posit',gloss:'Put, place',displayRange:{start:0,end:5}}],joins:[],transformations:[],wordSum:'posit → posit',requestedSkillKeys:[]}];
 if(!ordinaryBefore.length)delete (anchorAnalyses[0] as {familyKey?:string}).familyKey;
 posit.id=(await q('select import_reviewed_teaching_dictionary_word($1,$2,$3,$4,$5,$6,$7,$8) id',[randomUUID(),posit.id,'posit',posit.reviewed_at??null,JSON.stringify(senseSet),JSON.stringify(anchorAnalyses),actor,source]))[0].id;
 assert.equal((await q("select create_reviewed_root_family_from_entry($1,'posit-bound-root','Latin','not_applicable',null,$2) family",[posit.id,actor]))[0].family,plan.family);
 const family=(await q('select * from canonical_teaching_dictionary_lexical_base_families where family_key=$1 order by revision desc limit 1',[plan.family]))[0];assert.equal(family.canonical_base_word_id,posit.id);assert.equal(family.base_meaning,'Put, place');assert.equal(family.base_kind,'bound_root');assert.equal(family.review_status,'approved');
 const rootBefore=await q('select * from teaching_dictionary_root_skill_families where family_key=$1',[plan.family]);assert.equal(rootBefore[0].micro_skill_key,'D4_MOR_ROOTS_COMMON_LATIN_ROOTS');
 const anchorId=posit.id;assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[anchorId]))[0].root,false);
 const candidateInput={wordId:anchorId,displayWord:'posit',skillKey:'D4_MOR_ROOTS_COMMON_LATIN_ROOTS',senseSet,morphology:null,familyLinks:[]};
 assert(evaluateLessonCandidate({...candidateInput,senseId:'posit-bound-root'}).issues.some(issue=>issue.code==='ROOT_SUPPORT_ONLY'));
 assert(!evaluateLessonCandidate({...candidateInput,senseId:ordinaryId}).issues.some(issue=>issue.code==='ROOT_SUPPORT_ONLY'));
 const results=[];const reviewed=[];
 for(const original of bundles){
  const b=structuredClone(original),meta=metadata.find(r=>r.normalisedWord===b.displayWord)!.payload;
  const existing=(await q("select w.id,w.source_row_hash,s.reviewed_at::text,s.sense_set from canonical_teaching_dictionary_words w left join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id where w.normalised_word=$1 and w.dialect_code='en-GB' and w.row_status in ('active','draft') for update of w",[b.displayWord]))[0];
  if(prod&&existing?.sense_set&&!isDeepStrictEqual(existing.sense_set,b.senseSet)){const expected=snapshot.words.find((w:{word:{id:string}})=>w.word.id===existing.id);assert(expected,'Unexpected existing spelling: '+b.displayWord);assert.deepEqual(existing.sense_set,expected.reviewed_senses?.sense_set,'Existing reviewed facts changed since owner review; refuse overwrite');assert.equal(Date.parse(existing.reviewed_at),Date.parse(expected.reviewed_senses?.reviewed_at),'Meaning revision changed since review');}
  if(!prod&&existing?.sense_set&&!isDeepStrictEqual(existing.sense_set,b.senseSet)){assert.equal(existing.sense_set.senses.length,1);const oldPron=existing.sense_set.pronunciations[0].id;b.senseSet.senses[0].id=existing.sense_set.senses[0].id;b.analyses[0].senseId=b.senseSet.senses[0].id;b.senseSet.pronunciations[0].id=oldPron;b.senseSet.senses[0].pronunciationId=oldPron;}
  if(prod&&b.wordId)assert.equal(existing?.id,b.wordId,'Existing Complement identity changed');
  for(const a of b.analyses){const root=a.parts.find(p=>p.kind==='root');if(root)assert.equal(root.gloss,'Put, place');}
  const id=(await q('select import_reviewed_teaching_dictionary_word($1,$2,$3,$4,$5,$6,$7,$8) id',[randomUUID(),existing?.id??null,b.displayWord,existing?.reviewed_at??null,JSON.stringify(b.senseSet),JSON.stringify(b.analyses),actor,source]))[0].id;
  const old=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active' order by created_at desc,id desc limit 1 for update",[id]))[0];
  const word=(await q('select * from canonical_teaching_dictionary_words where id=$1',[id]))[0];
  const values={...Object.fromEntries(WORD_METADATA_FIELDS.map(k=>[k,meta.metadata[k]])),has_schwa:meta.metadata.has_schwa,written_syllable_breakdown:meta.writtenSyllableBreakdown};
  const hash=createHash('sha256').update(JSON.stringify({word:id,values,source})).digest('hex');
  if(old?.source_row_hash!==hash){
   const record={...(old??{}),id:randomUUID(),import_batch_id:word.import_batch_id,canonical_word_id:id,row_status:'active',source_sheet:'Owner reviewed posit family',source_row_number:results.length+2,source_row_hash:hash,source_metadata:{...(old?.source_metadata??{}),ownerApprovedGoogleSheet:'1eBMoLv8vsv1pKLNZdLcQBI2uE9B8ObJPjJkeOogq2uA',sourceReference:source},...values,source_category:'internal_authored',source_name:'Owner reviewed posit family',source_url:meta.provenance.sourceUrl,source_licence:meta.provenance.sourceLicence,source_use_note:source,confidence:'high',review_status:'approved_for_first_exposure',reviewed_by:actor,reviewed_at:new Date().toISOString(),created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   await q("update canonical_teaching_dictionary_word_metadata set row_status='superseded',updated_at=now() where canonical_word_id=$1 and row_status='active'",[id]);
   await q('insert into canonical_teaching_dictionary_word_metadata select (jsonb_populate_record(null::canonical_teaching_dictionary_word_metadata,$1::jsonb)).*',[JSON.stringify(record)]);
  }
  await q('update canonical_teaching_dictionary_words set age_band=$2,frequency_band=$3,complexity_band=$4 where id=$1',[id,meta.ageBand,meta.frequencyBand,meta.complexityBand]);
  const senses=(await q('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[id]))[0];assert.deepEqual(senses.sense_set,b.senseSet);
  for(const sense of b.senseSet.senses)assert.equal((await q('select count(*)::int n from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and family_key=$2 and sense_id=$3',[id,plan.family,sense.id]))[0].n,1);
  assert((await q('select * from teaching_dictionary_root_language_assignments where canonical_word_id=$1 and family_key=$2',[id,plan.family])).some(r=>r.micro_skill_key==='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'));
  const saved=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active'",[id]))[0];for(const[k,v]of Object.entries(values))assert.equal(saved[k],v,'metadata '+b.displayWord+' '+k);
  assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[id]))[0].root,false);
  reviewed.push({wordId:id,displayWord:b.displayWord,senseSet:b.senseSet,analyses:b.analyses,metadata:meta});
  console.log(environment+': verified '+b.displayWord);
  results.push({word:b.displayWord,wordId:id,created:!existing,familyLinked:true,rootSupport:false,meanings:b.senseSet.senses.length,metadataSaved:true});
 }
 const relatedAfter=await q("select canonical_word_id,sense_id,family_key from teaching_dictionary_current_sense_family_memberships where family_key in ('veget_bound_root_base_family','scribe_root_root_base_family','struct_bound_root_base_family','cred_root_root_base_family') order by canonical_word_id,sense_id");
 for(const member of relatedBefore)assert(relatedAfter.some(r=>r.canonical_word_id===member.canonical_word_id&&r.sense_id===member.sense_id&&r.family_key===member.family_key),'Existing family member lost');
 assert.deepEqual(await q('select * from teaching_dictionary_root_skill_families where family_key=$1',[plan.family]),rootBefore,'Root family metadata changed');
 assert.deepEqual((await q('select distinct on(family_key) * from canonical_teaching_dictionary_lexical_base_families where family_key=$1 order by family_key,revision desc',[plan.family]))[0],family,'Root anchor changed');
 assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[anchorId]))[0].root,false);
 assert.deepEqual(await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]),headBefore);
 assert.deepEqual(await q("select * from canonical_teaching_dictionary_lexical_base_families where family_key='posit_verb_base_family' order by revision"),ordinaryBefore,'Ordinary posit family changed');
 assert.deepEqual(await q("select * from teaching_dictionary_root_skill_families where family_key='pose_bound_root_base_family'"),poseBefore,'Related pose family changed');
 await q(apply?'commit':'rollback');const report={environment,applied:apply,rootEntryPreserved:true,ordinaryVerbPreserved:true,rootSenseExcludedFromOrdinaryTargets:true,rootWordId:family.canonical_base_word_id,existingAffixMeaningsPreserved:true,existingFamilyMembersPreserved:true,family:plan.family,latinLessonActivationUnchanged:true,reviewed,words:results};fs.writeFileSync(`${dir}/${environment}-import-${apply?'applied':'dry'}.json`,JSON.stringify(report,null,2));console.log(report);
}catch(error){await q('rollback');throw error;}finally{await db.end();}
