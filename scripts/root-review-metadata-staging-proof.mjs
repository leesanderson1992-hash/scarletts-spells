// Real canonical subset checks; all source changes and schema changes roll back.
import fs from 'node:fs';import assert from 'node:assert/strict';import {parseEnv} from 'node:util';import pg from 'pg';
const e=parseEnv(fs.readFileSync('.env.staging.local','utf8'));
assert.equal(e.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
const db=new pg.Client({connectionString:e.SUPABASE_STAGING_DB_URL,ssl:{rejectUnauthorized:false}});await db.connect();
try{
 await db.query('begin');
 const installed=(await db.query("select to_regprocedure('public.adle_latin_root_reviewed_subset_content_current_v1(jsonb)') found")).rows[0].found;
 if(!installed)await db.query(fs.readFileSync('supabase/migrations/20261203110000_root_review_metadata_continuity.sql','utf8').replace(/^begin;\s*/,'').replace(/commit;\s*$/,''));
 const keys=(await db.query("select distinct family_key from teaching_dictionary_root_skill_families where micro_skill_key='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'")).rows.map(r=>r.family_key);
 const source=(await db.query('select adle_latin_root_dictionary_v1($1) dictionary',[keys])).rows[0].dictionary;
 const guard=async p=>(await db.query('select adle_latin_root_reviewed_subset_content_current_v1($1) ok',[p])).rows[0].ok;
 const admission=async p=>(await db.query('select adle_latin_root_reviewed_subset_current_v1($1) ok',[p])).rows[0].ok;
 let projection;
 for(const family of source.families){
  const words=source.words.filter(w=>w.familyKey===family.familyKey);
  if(words.length<5)continue;
  for(let offset=0;offset+5<=words.length;offset++){
   const selected=words.slice(offset,offset+5),p={schemaVersion:1,routeId:'latin_root_word_lab',microSkillKey:'D4_MOR_ROOTS_COMMON_LATIN_ROOTS',selectionMode:'reviewed_subset',reviewEnvironment:'staging',dictionary:{families:[family],words:selected},teachingSenseBindings:Object.fromEntries(selected.map(w=>[w.canonicalWordId,w.senseId]))};
   if(await guard(p)){projection=p;break;}
  }
  if(projection)break;
 }
 assert(projection,'A five-word canonical staging root subset must be available');
 assert(await admission(projection),'Initial package admission remains exact');
 const word=projection.dictionary.words[0];
 await db.query('savepoint source');
 await db.query('update teaching_dictionary_reviewed_sense_sets set reviewed_at=clock_timestamp() where canonical_word_id=$1',[word.canonicalWordId]);
 assert(await guard(projection),'Re-reviewing unchanged canonical facts must not invalidate the published subset');
 assert.equal(await admission(projection),false,'A new release must still capture the exact current source metadata');
 const shifted=structuredClone(projection);shifted.dictionary.words[0].morphologyId='00000000-0000-4000-8000-000000000001';
 assert(await guard(shifted),'A storage event ID alone does not alter lesson content');
 assert.equal(await admission(shifted),false,'A new publication cannot forge a morphology authority ID');
 for(const field of ['definition','ipa','sentence','wordSum','familyKey','senseId','reviewStatus']){
  const changed=structuredClone(projection);changed.dictionary.words[0][field]+=' changed';
  assert.equal(await guard(changed),false,field+' must remain exact');
 }
 const parts=structuredClone(projection);parts.dictionary.words[0].parts[0].gloss+=' changed';
 assert.equal(await guard(parts),false,'A part meaning must remain exact');
 await db.query('rollback to savepoint source');
 await db.query(`update teaching_dictionary_reviewed_sense_sets set sense_set=jsonb_set(sense_set,'{senses}',
   (select jsonb_agg(case when s->>'id'=$2 then jsonb_set(s,'{definition}',to_jsonb('A changed meaning.'::text)) else s end)
    from jsonb_array_elements(sense_set->'senses') s)),reviewed_at=clock_timestamp() where canonical_word_id=$1`,[word.canonicalWordId,word.senseId]);
 assert.equal(await guard(projection),false,'A real approved-source change still blocks old published facts');
 await db.query('rollback');
 console.log(JSON.stringify({passed:true,canonicalSubsetWords:5,metadataOnlyReviewPreserved:true,materialChangesRejected:true,sourceMeaningChangeHeld:true,rolledBack:true}));
}finally{await db.query('rollback').catch(()=>{});await db.end();}
