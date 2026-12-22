/** Read-only staging permission checks after the bounded publication migrations. */
import assert from 'node:assert/strict';
import pg from 'pg';
const connection=process.env.SUPABASE_STAGING_DB_URL;
assert(connection?.includes('qkpjbajicacbrphthibk'),'Staging database required');
const sql=new pg.Client({connectionString:connection});await sql.connect();
try{
 await sql.query('begin read only');
 const functions=[
  'public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text)',
  'public.publish_teaching_dictionary_schwa_workbook_v1(uuid,uuid,text,text,text,text)',
  'public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb)',
  'public.complete_adle_release_bound_word_lab_v2(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)',
 ];
 for(const signature of functions){
  for(const role of ['anon','authenticated'])assert.equal((await sql.query('select has_function_privilege($1,$2,\'EXECUTE\') allowed',[role,signature])).rows[0].allowed,false,role+' must not call '+signature);
  assert.equal((await sql.query('select has_function_privilege(\'service_role\',$1,\'EXECUTE\') allowed',[signature])).rows[0].allowed,true);
 }
 for(const role of ['anon','authenticated','service_role'])for(const permission of ['INSERT','UPDATE','DELETE'])assert.equal((await sql.query('select has_table_privilege($1,\'public.teaching_dictionary_schwa_shared_publications\',$2) allowed',[role,permission])).rows[0].allowed,false,'Publication receipts are written only inside the definer boundary');
 assert.equal((await sql.query("select has_table_privilege('service_role','public.teaching_dictionary_schwa_shared_publications','SELECT') allowed")).rows[0].allowed,true);
 console.log({passed:true,serviceOnlyFunctions:functions.length,immutableReceiptDirectWritesDenied:true});
}finally{await sql.query('rollback');await sql.end();}
