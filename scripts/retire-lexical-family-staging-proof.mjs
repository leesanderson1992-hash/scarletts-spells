// Real family guards, with every fixture and candidate schema change rolled back.
import fs from 'node:fs';import assert from 'node:assert/strict';import {parseEnv} from 'node:util';import {randomUUID} from 'node:crypto';import pg from 'pg';
const e=parseEnv(fs.readFileSync('.env.staging.local','utf8'));
assert.equal(e.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
const db=new pg.Client({connectionString:e.SUPABASE_STAGING_DB_URL,ssl:{rejectUnauthorized:false}});await db.connect();
try{
 await db.query('begin');
 const installed=(await db.query("select to_regprocedure('public.retire_empty_teaching_dictionary_family(uuid,text,uuid,text)') found")).rows[0].found;
 if(!installed)await db.query(fs.readFileSync('supabase/migrations/20261203120000_retire_empty_lexical_families.sql','utf8').replace(/^begin;\s*/,'').replace(/commit;\s*$/,''));
 const {rows:[family]}=await db.query(`select f.* from teaching_dictionary_families_with_current_meaning f
  where f.is_current_family and f.review_status='approved' and f.base_kind='free_base'
   and exists(select 1 from teaching_dictionary_current_sense_family_memberships m where m.family_key=f.family_key)
   and not exists(select 1 from canonical_teaching_dictionary_lexical_base_family_members m where m.family_key=f.family_key)
  order by f.family_key limit 1`);
 assert(family);
 const members=(await db.query('select * from teaching_dictionary_current_sense_family_memberships where family_key=$1',[family.family_key])).rows;
 const source=(await db.query('select to_jsonb(f) value from canonical_teaching_dictionary_lexical_base_families f where family_key=$1 order by revision',[family.family_key])).rows;
 const retire=()=>db.query('select retire_empty_teaching_dictionary_family($1,$2,$3,$4)',[randomUUID(),family.family_key,e.STAGING_ADMIN_USER_ID,'Disposable family retirement proof']);
 await db.query('savepoint occupied');let blocked=false;try{await retire();}catch(error){assert.match(error.message,/MOVE_MEMBERS_FIRST/);blocked=true;}assert(blocked);await db.query('rollback to savepoint occupied');
 for(const member of members)await db.query(`insert into teaching_dictionary_sense_family_membership_events
  (request_id,canonical_word_id,sense_id,sense_morphology_id,family_key,family_revision,component_part_id,base_meaning,relationship_kind,action,reviewed_by,source_reference)
  select $2,canonical_word_id,sense_id,sense_morphology_id,family_key,family_revision,component_part_id,base_meaning,relationship_kind,'withdraw',$3,'Disposable rollback-only retirement proof'
  from teaching_dictionary_sense_family_membership_events where id=$1`,[member.id,randomUUID(),e.STAGING_ADMIN_USER_ID]);
 await retire();await retire();
 const current=(await db.query('select * from teaching_dictionary_families_with_current_meaning where family_key=$1',[family.family_key])).rows;
 assert(current.every(f=>!f.is_current_family&&f.review_status==='retired'));
 assert.deepEqual((await db.query('select to_jsonb(f) value from canonical_teaching_dictionary_lexical_base_families f where family_key=$1 order by revision',[family.family_key])).rows,source);
 const m=members[0];await db.query('savepoint old_workbook');let restored=false;
 try{await db.query('select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
  [randomUUID(),m.canonical_word_id,m.sense_id,m.sense_morphology_id,m.family_key,m.component_part_id,m.relationship_kind,'approve',e.STAGING_ADMIN_USER_ID,'Old workbook retry proof']);restored=true;}
 catch(error){assert.match(error.message,/FAMILY_RETIRED_CHOOSE_CURRENT/);}assert(!restored);await db.query('rollback to savepoint old_workbook');
 await db.query('rollback');console.log({passed:true,occupiedFamilyProtected:true,approvalHistoryPreserved:true,currentChoicesRemoved:true,oldWorkbookCannotRestore:true,rolledBack:true});
}finally{await db.query('rollback').catch(()=>{});await db.end();}
