import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {parseEnv} from 'node:util';
import pg from 'pg';
import {parseMultiSenseCsv,renderMultiSenseCsvBundles} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {parseDictionaryCsv} from '../lib/teaching-dictionary-manager/csv';
import {WORD_METADATA_FIELDS} from '../lib/teaching-dictionary-manager/contracts';
const prod=process.argv.includes('--production'),apply=process.argv.includes('--apply'),environment=prod?'production':'staging';
const dir='outputs/veget-family-import-20261128',e=parseEnv(fs.readFileSync(prod?'.env.local':'.env.staging.local','utf8'));
const conn=prod?e.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:e.SUPABASE_STAGING_DB_URL;assert(conn.includes(prod?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk'));
const actor=prod?'a28d4885-8328-4853-ba11-6c676619b9ea':e.STAGING_ADMIN_USER_ID;
const approved=JSON.parse(fs.readFileSync('data/teaching-dictionary/veget-family-owner-review-2026-11-28.json','utf8'));
const live=approved.source as {sheet:string;values:(string|number)[][]}[];
const csv=(sheet:string)=>{const rows=live.find(s=>s.sheet===sheet)!.values;return rows.map(r=>rows[0].map((_,i)=>'"'+String(r[i]??'').replaceAll('"','""')+'"').join(',')).join('\r\n');};
const bundles=parseMultiSenseCsv(csv('Meanings CSV')),metadata=parseDictionaryCsv(csv('Dictionary CSV'));assert.equal(bundles.length,7);assert.equal(metadata.length,7);assert(metadata.every(r=>!r.error));
const plan={family:approved.family};assert.equal(createHash('sha256').update(renderMultiSenseCsvBundles(bundles)).digest('hex'),approved.meaningCsvSha256,'Google meaning rows changed: review must be reconciled before applying');
const source='Owner approved veget Google Sheet import 2026-11-28: 1Z6cdPmijvqD6YlXhYMDnuELmeP6RNb4D68JlaM4X3k0. Seven words assigned to the existing veget root family. Dictionary facts only; no lesson-pool publication.';
const db=new pg.Client({connectionString:conn,ssl:{rejectUnauthorized:false}});await db.connect();const q=async(s:string,p:unknown[]=[]) =>(await db.query(s,p)).rows;
try{
 await q('begin isolation level serializable');await q('set local jit=off');await q("set local statement_timeout='40s'");
 const family=(await q('select * from canonical_teaching_dictionary_lexical_base_families where family_key=$1 order by revision desc limit 1',[plan.family]))[0];assert.equal(family.review_status,'approved');assert.equal(family.base_kind,'bound_root');
 const rootBefore=await q('select to_jsonb(w) word,to_jsonb(s) senses from canonical_teaching_dictionary_words w left join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id where w.id=$1',[family.canonical_base_word_id]);assert.equal(rootBefore.length,1);
 const headBefore=await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]);
 const results=[];
 for(const original of bundles){
  const b=structuredClone(original),meta=metadata.find(r=>r.normalisedWord===b.displayWord)!.payload;
  const existing=(await q("select w.id,w.source_row_hash,s.reviewed_at::text,s.sense_set from canonical_teaching_dictionary_words w left join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id where w.normalised_word=$1 and w.dialect_code='en-GB' and w.row_status in ('active','draft') for update of w",[b.displayWord]))[0];
  if(prod&&existing?.sense_set){assert.deepEqual(existing.sense_set,b.senseSet,'Existing reviewed facts changed; refuse overwrite');}
  if(!prod&&existing?.sense_set){assert.equal(existing.sense_set.senses.length,1);b.senseSet.senses[0].id=existing.sense_set.senses[0].id;b.analyses[0].senseId=b.senseSet.senses[0].id;}
  if(prod&&b.wordId)assert.equal(existing?.id,b.wordId,'Existing vegetable identity changed');
  for(const a of b.analyses)a.parts.find(p=>p.kind==='root')!.gloss=family.base_meaning;
  const id=(await q('select import_reviewed_teaching_dictionary_word($1,$2,$3,$4,$5,$6,$7,$8) id',[randomUUID(),existing?.id??null,b.displayWord,existing?.reviewed_at??null,JSON.stringify(b.senseSet),JSON.stringify(b.analyses),actor,source]))[0].id;
  const old=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active' order by created_at desc,id desc limit 1 for update",[id]))[0];
  const word=(await q('select * from canonical_teaching_dictionary_words where id=$1',[id]))[0];
  const values={...Object.fromEntries(WORD_METADATA_FIELDS.map(k=>[k,meta.metadata[k]])),has_schwa:meta.metadata.has_schwa,written_syllable_breakdown:meta.writtenSyllableBreakdown};
  const hash=createHash('sha256').update(JSON.stringify({word:id,values,source})).digest('hex');
  if(old?.source_row_hash!==hash){
   const record={...(old??{}),id:randomUUID(),import_batch_id:word.import_batch_id,canonical_word_id:id,row_status:'active',source_sheet:'Owner reviewed veget family',source_row_number:results.length+2,source_row_hash:hash,source_metadata:{...(old?.source_metadata??{}),ownerApprovedGoogleSheet:'1Z6cdPmijvqD6YlXhYMDnuELmeP6RNb4D68JlaM4X3k0',sourceReference:source},...values,source_category:'internal_authored',source_name:'Owner reviewed veget family',source_url:meta.provenance.sourceUrl,source_licence:meta.provenance.sourceLicence,source_use_note:source,confidence:'high',review_status:'approved_for_first_exposure',reviewed_by:actor,reviewed_at:new Date().toISOString(),created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   await q("update canonical_teaching_dictionary_word_metadata set row_status='superseded',updated_at=now() where canonical_word_id=$1 and row_status='active'",[id]);
   await q('insert into canonical_teaching_dictionary_word_metadata select (jsonb_populate_record(null::canonical_teaching_dictionary_word_metadata,$1::jsonb)).*',[JSON.stringify(record)]);
  }
  await q('update canonical_teaching_dictionary_words set age_band=$2,frequency_band=$3,complexity_band=$4 where id=$1',[id,meta.ageBand,meta.frequencyBand,meta.complexityBand]);
  const senses=(await q('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[id]))[0];assert.deepEqual(senses.sense_set,b.senseSet);
  assert.equal((await q('select count(*)::int n from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and family_key=$2 and sense_id=$3',[id,plan.family,b.senseSet.senses[0].id]))[0].n,1);
  assert((await q('select * from teaching_dictionary_root_language_assignments where canonical_word_id=$1 and family_key=$2',[id,plan.family])).some(r=>r.micro_skill_key==='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'));
  const saved=(await q("select * from canonical_teaching_dictionary_word_metadata where canonical_word_id=$1 and row_status='active'",[id]))[0];for(const[k,v]of Object.entries(values))assert.equal(saved[k],v,'metadata '+b.displayWord+' '+k);
  assert.equal((await q('select teaching_dictionary_word_is_root_only($1) root',[id]))[0].root,false);
  results.push({word:b.displayWord,wordId:id,created:!existing,familyLinked:true,metadataSaved:true});
 }
 assert.deepEqual(await q('select to_jsonb(w) word,to_jsonb(s) senses from canonical_teaching_dictionary_words w left join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id where w.id=$1',[family.canonical_base_word_id]),rootBefore);
 assert.deepEqual(await q("select * from adle_route_activation_heads where environment_key=$1 and route_id='latin_root_word_lab'",[environment]),headBefore);
 await q(apply?'commit':'rollback');const report={environment,applied:apply,rootEntryPreserved:true,rootWordId:family.canonical_base_word_id,family:plan.family,latinLessonActivationUnchanged:true,words:results};fs.writeFileSync(`${dir}/${environment}-import-${apply?'applied':'dry'}.json`,JSON.stringify(report,null,2));console.log(report);
}catch(error){await q('rollback');throw error;}finally{await db.end();}
