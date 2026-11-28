import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {parseEnv,isDeepStrictEqual} from 'node:util';
import pg from 'pg';
import {parseMultiSenseCsv} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {parseDictionaryCsv} from '../lib/teaching-dictionary-manager/csv';
import {reviewedAffixMeanings,unreviewedAffixMeaningParts} from '../lib/teaching-dictionary-manager/affix-meanings';
import {WORD_METADATA_FIELDS} from '../lib/teaching-dictionary-manager/contracts';
const prod=process.argv.includes('--production'),apply=process.argv.includes('--apply'),environment=prod?'production':'staging';
const dir='outputs/cred-family-import-20261128',e=parseEnv(fs.readFileSync(prod?'.env.local':'.env.staging.local','utf8'));
const conn=prod?e.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:e.SUPABASE_STAGING_DB_URL;assert(conn.includes(prod?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk'));
fs.mkdirSync(dir,{recursive:true});
const actor=prod?'a28d4885-8328-4853-ba11-6c676619b9ea':e.STAGING_ADMIN_USER_ID;
const approved=JSON.parse(fs.readFileSync('data/teaching-dictionary/cred-family-owner-review-2026-11-28.json','utf8'));
const live=approved.source as {sheet:string;values:(string|number)[][]}[];
const csv=(sheet:string)=>{const rows=live.find(s=>s.sheet===sheet)!.values;return rows.map(r=>rows[0].map((_,i)=>'"'+String(r[i]??'').replaceAll('"','""')+'"').join(',')).join('\r\n');};
const bundles=parseMultiSenseCsv(csv('Meanings CSV')),metadata=parseDictionaryCsv(csv('Dictionary CSV'));assert.equal(bundles.length,11);assert.equal(metadata.length,11);assert(metadata.every(r=>!r.error));
const plan={family:approved.family};
assert.equal(bundles.reduce((n,b)=>n+b.senseSet.senses.length,0),12);
const snapshot=approved.originalSnapshot;
assert.equal(bundles.length,11);
const credit=bundles.find(b=>b.displayWord==='credit')!;
const trustDefinition='Trust or belief in someone or something.';
credit.senseSet.senses.push({id:'credit-trust',definition:trustDefinition,partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:'I give no credit to that rumour.',dictationTargetTokenIndex:3});
credit.analyses.push({senseId:'credit-trust',parts:[{id:'base',kind:'base',sourceText:'credit',surfaceText:'credit',gloss:trustDefinition,displayRange:{start:0,end:6}}],joins:[],transformations:[],wordSum:'credit → credit',familyKey:'',componentPartId:'',relationshipKind:'',requestedSkillKeys:[]});
const credentialDefinition='Proof of qualifications or authority.';
const support=structuredClone(bundles.find(b=>b.displayWord==='credentials')!);support.wordId='';support.displayWord='credential';support.sourceSenseReviewedAt='';support.senseSet={pronunciations:[{id:'uk',ipa:'krɪˈden.ʃəl',spokenSyllableCount:3,stressPattern:'unstressed-primary-unstressed'}],senses:[{id:'credential-proof',definition:credentialDefinition,partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:'She earned a useful credential.',dictationTargetTokenIndex:4}]};support.analyses=[{senseId:'credential-proof',parts:[{id:'base',kind:'base',sourceText:'credential',surfaceText:'credential',gloss:credentialDefinition,displayRange:{start:0,end:10}}],joins:[],transformations:[],wordSum:'credential → credential',familyKey:'',componentPartId:'',relationshipKind:'',requestedSkillKeys:[]}];bundles.push(support);
const supportMeta=structuredClone(metadata.find(r=>r.normalisedWord==='credentials')!);supportMeta.normalisedWord='credential';Object.assign(supportMeta.payload,{displayWord:'credential',definition:credentialDefinition,dictationSentence:'She earned a useful credential.',dictationTargetTokenIndex:4,writtenSyllableBreakdown:'cre·den·tial'});supportMeta.payload.metadata.phoneme_hint='krɪˈden.ʃəl';supportMeta.payload.metadata.morphemes='credential';metadata.push(supportMeta);
// All new free-base links are created after their reviewed anchor meanings exist.
for(const b of bundles)for(const a of b.analyses)if(a.familyKey!==plan.family){a.familyKey='';a.componentPartId='';a.relationshipKind='';a.requestedSkillKeys=[];}
for(const b of bundles){const meta=metadata.find(r=>r.normalisedWord===b.displayWord)!.payload;const sense=b.senseSet.senses.find(s=>s.partOfSpeech!=='root')!;assert.equal(meta.definition,sense.definition,'Google dictionary and meanings disagree: '+b.displayWord);}
const source='Owner approved Cred review and family creation, 2026-11-28: 1vpLgMFk-7LgJkPdWMnfKjMz0tkKtPJbVtjOIGilkoG8. Preserve separate credit meanings; create required credit, creed and credential free-base families from approved meanings; assign five cred root words to Common Latin roots. Dictionary facts and family memberships only.';
const db=new pg.Client({connectionString:conn,ssl:{rejectUnauthorized:false},connectionTimeoutMillis:15000,query_timeout:45000});await db.connect();console.log(environment+': connected');const q=async(s:string,p:unknown[]=[]) =>(await db.query(s,p)).rows;
try{
 await q('begin isolation level serializable');await q('set local jit=off');await q("set local statement_timeout='40s'");
 const headBefore=await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]);
 const relatedBefore=await q("select canonical_word_id,sense_id,family_key from teaching_dictionary_current_sense_family_memberships where family_key in ('veget_bound_root_base_family','scribe_root_root_base_family','struct_bound_root_base_family') order by canonical_word_id,sense_id");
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
 const familyCandidates=await q("select distinct on(family_key) * from canonical_teaching_dictionary_lexical_base_families where base_lemma='cred' and base_kind='bound_root' order by family_key,revision desc");
 assert.equal(familyCandidates.length,1,'Use the existing reviewed Cred family');
 if(familyCandidates.length){family=familyCandidates[0];assert.equal(family.family_key,plan.family);assert.equal(family.base_meaning,'to believe or trust');assert.equal(family.review_status,'approved');}
 assert(family);const rootBefore=await q('select * from teaching_dictionary_root_skill_families where family_key=$1',[plan.family]);
 const anchorId=family.canonical_base_word_id;assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[anchorId]))[0].root,true);
 const results=[];const reviewed=[];
 for(const original of bundles){
  const b=structuredClone(original),meta=metadata.find(r=>r.normalisedWord===b.displayWord)!.payload;
  const existing=(await q("select w.id,w.source_row_hash,s.reviewed_at::text,s.sense_set from canonical_teaching_dictionary_words w left join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id where w.normalised_word=$1 and w.dialect_code='en-GB' and w.row_status in ('active','draft') for update of w",[b.displayWord]))[0];
  if(prod&&existing?.sense_set&&!isDeepStrictEqual(existing.sense_set,b.senseSet)){const expected=snapshot.words.find((w:{word:{id:string}})=>w.word.id===existing.id);assert(expected,'Unexpected existing spelling: '+b.displayWord);assert.deepEqual(existing.sense_set,expected.reviewed_senses.sense_set,'Existing reviewed facts changed since owner review; refuse overwrite');assert.equal(Date.parse(existing.reviewed_at),Date.parse(expected.reviewed_senses.reviewed_at),'Meaning revision changed since review');}
  if(!prod&&existing?.sense_set&&!isDeepStrictEqual(existing.sense_set,b.senseSet)){assert.equal(existing.sense_set.senses.length,1);const oldPron=existing.sense_set.pronunciations[0].id;b.senseSet.senses[0].id=existing.sense_set.senses[0].id;b.analyses[0].senseId=b.senseSet.senses[0].id;b.senseSet.pronunciations[0].id=oldPron;b.senseSet.senses[0].pronunciationId=oldPron;}
  if(prod&&b.wordId)assert.equal(existing?.id,b.wordId,'Existing word identity changed');
  for(const a of b.analyses){const root=a.parts.find(p=>p.kind==='root');if(root)assert.equal(root.gloss,'to believe or trust');}
  const id=(await q('select import_reviewed_teaching_dictionary_word($1,$2,$3,$4,$5,$6,$7,$8) id',[randomUUID(),existing?.id??null,b.displayWord,existing?.reviewed_at??null,JSON.stringify(b.senseSet),JSON.stringify(b.analyses),actor,source]))[0].id;
  const old=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active' order by created_at desc,id desc limit 1 for update",[id]))[0];
  const word=(await q('select * from canonical_teaching_dictionary_words where id=$1',[id]))[0];
  const values={...Object.fromEntries(WORD_METADATA_FIELDS.map(k=>[k,meta.metadata[k]])),has_schwa:meta.metadata.has_schwa,written_syllable_breakdown:meta.writtenSyllableBreakdown};
  const hash=createHash('sha256').update(JSON.stringify({word:id,values,source})).digest('hex');
  if(old?.source_row_hash!==hash){
   const record={...(old??{}),id:randomUUID(),import_batch_id:word.import_batch_id,canonical_word_id:id,row_status:'active',source_sheet:'Owner reviewed Cred family',source_row_number:results.length+2,source_row_hash:hash,source_metadata:{...(old?.source_metadata??{}),ownerApprovedGoogleSheet:'1vpLgMFk-7LgJkPdWMnfKjMz0tkKtPJbVtjOIGilkoG8',sourceReference:source},...values,source_category:'internal_authored',source_name:'Owner reviewed Cred family',source_url:meta.provenance.sourceUrl,source_licence:meta.provenance.sourceLicence,source_use_note:source,confidence:'high',review_status:'approved_for_first_exposure',reviewed_by:actor,reviewed_at:new Date().toISOString(),created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   await q("update canonical_teaching_dictionary_word_metadata set row_status='superseded',updated_at=now() where canonical_word_id=$1 and row_status='active'",[id]);
   await q('insert into canonical_teaching_dictionary_word_metadata select (jsonb_populate_record(null::canonical_teaching_dictionary_word_metadata,$1::jsonb)).*',[JSON.stringify(record)]);
  }
  await q('update canonical_teaching_dictionary_words set age_band=$2,frequency_band=$3,complexity_band=$4 where id=$1',[id,meta.ageBand,meta.frequencyBand,meta.complexityBand]);
  const senses=(await q('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[id]))[0];assert.deepEqual(senses.sense_set,b.senseSet);
  if(b.analyses.some(a=>a.familyKey===plan.family)){
   assert((await q('select * from teaching_dictionary_root_language_assignments where canonical_word_id=$1 and family_key=$2',[id,plan.family])).some(r=>r.micro_skill_key==='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'));
  }
  const saved=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active'",[id]))[0];for(const[k,v]of Object.entries(values))assert.equal(saved[k],v,'metadata '+b.displayWord+' '+k);
  assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[id]))[0].root,false);
  reviewed.push({wordId:id,displayWord:b.displayWord,senseSet:b.senseSet,analyses:b.analyses,metadata:meta});
  console.log(environment+': verified '+b.displayWord);
  results.push({word:b.displayWord,wordId:id,created:!existing,familyLinked:b.analyses.some(a=>Boolean(a.familyKey)),rootSupport:false,meanings:b.senseSet.senses.length,metadataSaved:true});
 }

 const byWord=new Map(results.map(r=>[r.word,r.wordId]));
 const findBundle=(word:string)=>bundles.find(b=>b.displayWord===word)!;
 const primarySense=(word:string)=>findBundle(word).senseSet.senses[0].id;
 const familyResults=[];
 const anchorPlans=[{word:'credit',sense:primarySense('credit'),members:[]},{word:'credit',sense:'credit-recognition',members:['accredit','accredited']},{word:'credit',sense:'credit-trust',members:['discredit']},{word:'creed',sense:primarySense('creed'),members:[]},{word:'credential',sense:'credential-proof',members:['credentials']}];
 for(const p of anchorPlans){const id=byWord.get(p.word)!;const existing=(await q('select * from canonical_teaching_dictionary_lexical_base_families where canonical_base_word_id=$1 and canonical_base_sense_id=$2 order by revision desc limit 1',[id,p.sense]))[0];const baseAnalysis=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[id,p.sense]))[0];const basePart=baseAnalysis.morphology_parts.find((v:{kind:string;sourceText:string})=>v.kind==='base'&&v.sourceText===p.word);assert(basePart);
 const key=existing?.family_key??(await q("select create_reviewed_free_base_family_from_sense($1,$2,$3,$2,$3,$4,'free_base',$5,$6) key",[randomUUID(),id,p.sense,basePart.id,actor,source]))[0].key;
 for(const member of [p.word,...p.members]){const wid=byWord.get(member)!;const sid=member===p.word?p.sense:primarySense(member);const analysis=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[wid,sid]))[0];const part=analysis.morphology_parts.find((v:{kind:string;sourceText:string})=>v.kind==='base'&&v.sourceText===p.word);assert(part);await q("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,'approve',$8,$9)",[randomUUID(),wid,sid,analysis.id,key,part.id,member===p.word?'free_base':member==='credentials'?'regular_inflection':'derived',actor,source]);assert.equal((await q('select count(*)::int n from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and sense_id=$2 and family_key=$3',[wid,sid,key]))[0].n,1);}
 familyResults.push({family:key,anchor:p.word,sense:p.sense,members:[p.word,...p.members],created:!existing});
 }
 for(const r of reviewed){for(const sense of r.senseSet.senses)assert((await q('select count(*)::int n from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and sense_id=$2',[r.wordId,sense.id]))[0].n>=1,'Missing reviewed family for '+r.displayWord);}
 for(const r of results)r.familyLinked=true;
 const relatedAfter=await q("select canonical_word_id,sense_id,family_key from teaching_dictionary_current_sense_family_memberships where family_key in ('veget_bound_root_base_family','scribe_root_root_base_family','struct_bound_root_base_family') order by canonical_word_id,sense_id");
 for(const member of relatedBefore)assert(relatedAfter.some(r=>r.canonical_word_id===member.canonical_word_id&&r.sense_id===member.sense_id&&r.family_key===member.family_key),'Existing family member lost');
 assert.deepEqual(await q('select * from teaching_dictionary_root_skill_families where family_key=$1',[plan.family]),rootBefore,'Root family metadata changed');
 assert.deepEqual((await q('select distinct on(family_key) * from canonical_teaching_dictionary_lexical_base_families where family_key=$1 order by family_key,revision desc',[plan.family]))[0],family,'Root anchor changed');
 assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[anchorId]))[0].root,true);
 assert.deepEqual(await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]),headBefore);
 await q(apply?'commit':'rollback');const report={environment,applied:apply,families:familyResults,reviewed,rootEntryPreserved:true,rootOnlyAnchorBlocked:true,rootWordId:family.canonical_base_word_id,existingAffixMeaningsPreserved:true,existingFamilyMembersPreserved:true,family:plan.family,latinLessonActivationUnchanged:true,words:results};fs.writeFileSync(`${dir}/${environment}-import-${apply?'applied':'dry'}.json`,JSON.stringify(report,null,2));console.log(report);
}catch(error){await q('rollback');throw error;}finally{await db.end();}
