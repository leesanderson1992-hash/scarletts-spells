import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {parseEnv,isDeepStrictEqual} from 'node:util';
import pg from 'pg';
import {parseMultiSenseCsv} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {parseDictionaryCsv} from '../lib/teaching-dictionary-manager/csv';
import {reviewedAffixMeanings,unreviewedAffixMeaningParts} from '../lib/teaching-dictionary-manager/affix-meanings';
import {evaluateLessonCandidate} from '../lib/teaching-dictionary-manager/lesson-candidate';
import {WORD_METADATA_FIELDS} from '../lib/teaching-dictionary-manager/contracts';
const prod=process.argv.includes('--production'),apply=process.argv.includes('--apply'),environment=prod?'production':'staging';
const dir='outputs/pose-family-import-20261128',e=parseEnv(fs.readFileSync(prod?'.env.local':'.env.staging.local','utf8'));
const conn=prod?e.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:e.SUPABASE_STAGING_DB_URL;assert(conn && conn.includes(prod?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk'));
fs.mkdirSync(dir,{recursive:true});
const actor=prod?'a28d4885-8328-4853-ba11-6c676619b9ea':e.STAGING_ADMIN_USER_ID;
const approved=JSON.parse(fs.readFileSync('data/teaching-dictionary/pose-family-owner-review-2026-11-28.json','utf8'));
const live=approved.source as {sheet:string;values:(string|number)[][]}[];
const csv=(sheet:string)=>{const rows=live.find(s=>s.sheet===sheet)!.values;return rows.map(r=>rows[0].map((_,i)=>'"'+String(r[i]??'').replaceAll('"','""')+'"').join(',')).join('\r\n');};
const bundles=parseMultiSenseCsv(csv('Meanings CSV')),metadata=parseDictionaryCsv(csv('Dictionary CSV'));assert.equal(bundles.length,11);assert.equal(metadata.length,11);assert(metadata.every(r=>!r.error));
const plan={family:approved.family};
assert.equal(bundles.reduce((n,b)=>n+b.senseSet.senses.length,0),16);
const snapshot=approved.originalSnapshot;
assert.deepEqual(bundles.map(b=>b.displayWord).sort(),['pose','compose','composer','decompose','expose','impose','oppose','propose','proposal','transpose','juxtapose'].sort());
for(const b of bundles){const meta=metadata.find(r=>r.normalisedWord===b.displayWord)!.payload;const sense=b.senseSet.senses.find(s=>s.partOfSpeech!=='root')!;assert.equal(meta.definition,sense.definition,'Google dictionary and meanings disagree: '+b.displayWord);}
const source='Owner approved Pose Google Sheet import 2026-11-28: 1LJAcsOFpwSWFTe1EO0wRf0cQDCdbEu9fVRTOIqH9Zck. Eleven spellings, fifteen approved ordinary meanings plus the retained historical root meaning. Reuse Latin-derived pose = Put, place for ten derived spellings; preserve its existing root entry and create separate free-base families for the two ordinary pose verb meanings. Preserve Oppose IDs and sentence. Dictionary facts only; no lesson-pool publication.';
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
 let family:Record<string,unknown>|undefined;
 const familyCandidates=await q("select distinct on(family_key) * from canonical_teaching_dictionary_lexical_base_families where base_lemma='pose' and base_kind='bound_root' order by family_key,revision desc");
 assert.equal(familyCandidates.length,1,'Use the existing reviewed pose family');
 if(familyCandidates.length){family=familyCandidates[0]!;assert(family);assert.equal(family.family_key,plan.family);assert.equal(family.base_meaning,'Put, place');assert.equal(family.review_status,'approved');}
 assert(family);const rootBefore=await q('select * from teaching_dictionary_root_skill_families where family_key=$1',[plan.family]);
 const anchorId=family.canonical_base_word_id;const anchorBefore=(await q('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[anchorId]))[0].sense_set;assert(anchorBefore.senses.some((s:{id:string;partOfSpeech:string;definition:string})=>s.id==='root'&&s.partOfSpeech==='root'&&s.definition==='Put, place'));
 const results=[];const reviewed=[];const freeBaseFamilies:{family:string;senseId:string;created:boolean}[]=[];
 for(const original of bundles){
  const b=structuredClone(original),meta=metadata.find(r=>r.normalisedWord===b.displayWord)!.payload;
  const existing=(await q("select w.id,w.source_row_hash,s.reviewed_at::text,s.sense_set from canonical_teaching_dictionary_words w left join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id where w.normalised_word=$1 and w.dialect_code='en-GB' and w.row_status in ('active','draft') for update of w",[b.displayWord]))[0];
  if(prod&&existing?.sense_set&&!isDeepStrictEqual(existing.sense_set,b.senseSet)){const expected=snapshot.words.find((w:{word:{id:string}})=>w.word.id===existing.id);assert(expected,'Unexpected existing spelling: '+b.displayWord);assert.deepEqual(existing.sense_set,expected.reviewed_senses.sense_set,'Existing reviewed facts changed since owner review; refuse overwrite');assert.equal(Date.parse(existing.reviewed_at),Date.parse(expected.reviewed_senses.reviewed_at),'Meaning revision changed since review');}
  if(!prod&&b.displayWord!=='pose'&&existing?.sense_set&&!isDeepStrictEqual(existing.sense_set,b.senseSet)){assert.equal(existing.sense_set.senses.length,1);const oldPron=existing.sense_set.pronunciations[0].id;b.senseSet.senses[0].id=existing.sense_set.senses[0].id;b.analyses[0].senseId=b.senseSet.senses[0].id;b.senseSet.pronunciations[0].id=oldPron;b.senseSet.senses[0].pronunciationId=oldPron;}
  if(prod&&b.wordId)assert.equal(existing?.id,b.wordId,'Existing Complement identity changed');
  for(const a of b.analyses){const root=a.parts.find(p=>p.kind==='root');if(root)assert.equal(root.gloss,'Put, place');}
  const id=(await q('select import_reviewed_teaching_dictionary_word($1,$2,$3,$4,$5,$6,$7,$8) id',[randomUUID(),existing?.id??null,b.displayWord,existing?.reviewed_at??null,JSON.stringify(b.senseSet),JSON.stringify(b.analyses),actor,source]))[0].id;
  const old=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active' order by created_at desc,id desc limit 1 for update",[id]))[0];
  const word=(await q('select * from canonical_teaching_dictionary_words where id=$1',[id]))[0];
  const values={...Object.fromEntries(WORD_METADATA_FIELDS.map(k=>[k,meta.metadata[k]])),has_schwa:meta.metadata.has_schwa,written_syllable_breakdown:meta.writtenSyllableBreakdown};
  const hash=createHash('sha256').update(JSON.stringify({word:id,values,source})).digest('hex');
  if(old?.source_row_hash!==hash){
   const record={...(old??{}),id:randomUUID(),import_batch_id:word.import_batch_id,canonical_word_id:id,row_status:'active',source_sheet:'Owner reviewed pose family',source_row_number:results.length+2,source_row_hash:hash,source_metadata:{...(old?.source_metadata??{}),ownerApprovedGoogleSheet:'1LJAcsOFpwSWFTe1EO0wRf0cQDCdbEu9fVRTOIqH9Zck',sourceReference:source},...values,source_category:'internal_authored',source_name:'Owner reviewed pose family',source_url:meta.provenance.sourceUrl,source_licence:meta.provenance.sourceLicence,source_use_note:source,confidence:'high',review_status:'approved_for_first_exposure',reviewed_by:actor,reviewed_at:new Date().toISOString(),created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   await q("update canonical_teaching_dictionary_word_metadata set row_status='superseded',updated_at=now() where canonical_word_id=$1 and row_status='active'",[id]);
   await q('insert into canonical_teaching_dictionary_word_metadata select (jsonb_populate_record(null::canonical_teaching_dictionary_word_metadata,$1::jsonb)).*',[JSON.stringify(record)]);
  }
  await q('update canonical_teaching_dictionary_words set age_band=$2,frequency_band=$3,complexity_band=$4 where id=$1',[id,meta.ageBand,meta.frequencyBand,meta.complexityBand]);
  const senses=(await q('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[id]))[0];assert.deepEqual(senses.sense_set,b.senseSet);
  if(b.displayWord!=='pose'){
   for(const sense of b.senseSet.senses)assert.equal((await q('select count(*)::int n from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and family_key=$2 and sense_id=$3',[id,plan.family,sense.id]))[0].n,1);
   assert((await q('select * from teaching_dictionary_root_language_assignments where canonical_word_id=$1 and family_key=$2',[id,plan.family])).some(r=>r.micro_skill_key==='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'));
  }else {
   assert(evaluateLessonCandidate({wordId:id,displayWord:'pose',skillKey:'D4_MOR_ROOTS_COMMON_LATIN_ROOTS',senseId:'root',senseSet:b.senseSet,morphology:null,familyLinks:[]}).issues.some(i=>i.code==='ROOT_SUPPORT_ONLY'));
   const root=b.senseSet.senses.find(s=>s.id==='root');assert(root);assert.equal(root.definition,'Put, place');assert.equal(root.pronunciationId,null);
   for(const ordinary of b.senseSet.senses.filter(s=>s.partOfSpeech!=='root')){
    const existingBase=(await q('select * from canonical_teaching_dictionary_lexical_base_families where canonical_base_word_id=$1 and canonical_base_sense_id=$2 order by revision desc limit 1',[id,ordinary.id]))[0];
    const analysis=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[id,ordinary.id]))[0];const part=analysis.morphology_parts.find((p:{kind:string})=>p.kind==='base');assert(part);
    const baseFamily=existingBase?.family_key??(await q("select create_reviewed_free_base_family_from_sense($1,$2,$3,$2,$3,$4,'free_base',$5,$6) key",[randomUUID(),id,ordinary.id,part.id,actor,source]))[0].key;
    await q("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,'free_base','approve',$7,$8)",[randomUUID(),id,ordinary.id,analysis.id,baseFamily,part.id,actor,source]);
    freeBaseFamilies.push({family:baseFamily,senseId:ordinary.id,created:!existingBase});
   }
   assert.equal((await q("select count(*)::int n from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and family_key=$2 and sense_id<>'root'",[id,plan.family]))[0].n,0);
  }
  const saved=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active'",[id]))[0];for(const[k,v]of Object.entries(values))assert.equal(saved[k],v,'metadata '+b.displayWord+' '+k);
  assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[id]))[0].root,false);
  reviewed.push({wordId:id,displayWord:b.displayWord,senseSet:b.senseSet,analyses:b.analyses,metadata:meta});
  console.log(environment+': verified '+b.displayWord);
  results.push({word:b.displayWord,wordId:id,created:!existing,familyLinked:true,rootSupport:b.displayWord==='pose',meanings:b.senseSet.senses.length,metadataSaved:true});
 }
 const relatedAfter=await q("select canonical_word_id,sense_id,family_key from teaching_dictionary_current_sense_family_memberships where family_key in ('veget_bound_root_base_family','scribe_root_root_base_family','struct_bound_root_base_family','cred_root_root_base_family') order by canonical_word_id,sense_id");
 for(const member of relatedBefore)assert(relatedAfter.some(r=>r.canonical_word_id===member.canonical_word_id&&r.sense_id===member.sense_id&&r.family_key===member.family_key),'Existing family member lost');
 assert.deepEqual(await q('select * from teaching_dictionary_root_skill_families where family_key=$1',[plan.family]),rootBefore,'Root family metadata changed');
 assert.deepEqual((await q('select distinct on(family_key) * from canonical_teaching_dictionary_lexical_base_families where family_key=$1 order by family_key,revision desc',[plan.family]))[0],family,'Root anchor changed');
 assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[anchorId]))[0].root,false);
 assert.deepEqual(await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]),headBefore);
 await q(apply?'commit':'rollback');const report={environment,applied:apply,rootEntryPreserved:true,rootSenseExcludedFromOrdinaryTargets:true,ordinaryPoseVerbsSeparate:true,freeBaseFamilies,rootWordId:family.canonical_base_word_id,existingAffixMeaningsPreserved:true,existingFamilyMembersPreserved:true,family:plan.family,latinLessonActivationUnchanged:true,reviewed,words:results};fs.writeFileSync(`${dir}/${environment}-import-${apply?'applied':'dry'}.json`,JSON.stringify(report,null,2));console.log(report);
}catch(error){await q('rollback');throw error;}finally{await db.end();}
