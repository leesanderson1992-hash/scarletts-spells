/* eslint-disable @typescript-eslint/no-require-imports -- Rolled-back staging fixtures. */
const {randomUUID,createHash}=require('crypto'),assert=require('node:assert/strict');
exports.seed=async function(sql,source,actor){
 const identityMap=new Map();
 for(const w of source.canonical_teaching_dictionary_words){const existing=(await sql.query("select id from canonical_teaching_dictionary_words where normalised_word=$1 and dialect_code=$2 and row_status in ('active','draft') order by row_status='active' desc limit 1",[w.normalised_word,w.dialect_code])).rows[0];if(existing&&existing.id!==w.id)identityMap.set(w.id,existing.id);}
 if(identityMap.size){const remapped=JSON.parse(JSON.stringify(source).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g,id=>identityMap.get(id)??id));Object.assign(source,remapped);}
 const batch=(await sql.query("insert into canonical_teaching_dictionary_import_batches(source_folder_path,source_folder_sha256,validator_version,row_counts,import_mode,batch_status,imported_by,imported_at) values($1,$2,'approved-source-fixture',$3,'admin_import','applied',$4,clock_timestamp()) returning id",['disposable-noticeable-'+randomUUID(),createHash('sha256').update(JSON.stringify(source)).digest('hex'),{words:source.canonical_teaching_dictionary_words.length},actor])).rows[0].id;
 const insert=async(table,row)=>sql.query('insert into '+table+' select (jsonb_populate_record(null::'+table+',$1::jsonb)).*',[JSON.stringify(row)]);
 for(const w of source.canonical_teaching_dictionary_words){
  if(!(await sql.query('select 1 from canonical_teaching_dictionary_words where id=$1',[w.id])).rowCount)await insert('canonical_teaching_dictionary_words',{...w,import_batch_id:batch});
  await sql.query('update canonical_teaching_dictionary_words set age_band=$2,frequency_band=$3,complexity_band=$4 where id=$1',[w.id,w.age_band,w.frequency_band,w.complexity_band]);
 }
 const morphIds=new Map();
 for(const table of ['canonical_teaching_dictionary_word_metadata','canonical_teaching_dictionary_word_morphology','canonical_teaching_dictionary_dictation_sentences']){
  for(const row of source[table].filter(r=>r.row_status==='active')){
   await sql.query('update '+table+" set row_status=$2 where canonical_word_id=$1 and row_status='active'",[row.canonical_word_id,table.endsWith('word_morphology')?'retired':'superseded']);
   const id=randomUUID();await insert(table,{...row,id,import_batch_id:batch});if(table.endsWith('word_morphology'))morphIds.set(row.canonical_word_id,id);
  }
 }
 for(const d of source.definitions){
  const draft=randomUUID(),word=source.canonical_teaching_dictionary_words.find(w=>w.id===d.canonical_word_id);
  await sql.query("insert into teaching_dictionary_manager_drafts(id,canonical_word_id,normalised_word,payload,source_kind,source_reference,created_by) values($1,$2,$3,$4,'manual','Disposable copy of existing approved definition',$5)",[draft,word.id,word.normalised_word,{definition:d.definition},actor]);
  await sql.query('insert into teaching_dictionary_definition_versions(canonical_word_id,definition,draft_id,published_at) values($1,$2,$3,clock_timestamp())',[word.id,d.definition,draft]);
  await sql.query('insert into teaching_dictionary_manager_publications(draft_id,canonical_word_id,published_by) values($1,$2,$3)',[draft,word.id,actor]);
 }
 for(const ss of source.teaching_dictionary_reviewed_sense_sets)await sql.query('insert into teaching_dictionary_reviewed_sense_sets(canonical_word_id,sense_set,reviewed_by,reviewed_at) values($1,$2,$3,$4) on conflict(canonical_word_id) do update set sense_set=excluded.sense_set,reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at',[ss.canonical_word_id,ss.sense_set,actor,ss.reviewed_at]);
 for(const sentence of source.teaching_dictionary_reviewed_sense_sentences??[])await sql.query(
  "insert into teaching_dictionary_reviewed_sense_sentences(canonical_word_id,sense_id,sentence,target_token_index,source_row_hash,reviewed_by,reviewed_at) values($1,$2,$3,$4,adle_generic_snapshot_json_sha256_v1(jsonb_build_object('senseId',$2::text,'sentence',$3::text,'targetTokenIndex',$4::int)),$5,$6) on conflict(canonical_word_id,sense_id,source_row_hash) do nothing",
  [sentence.canonical_word_id,sentence.sense_id,sentence.sentence,sentence.target_token_index,actor,sentence.reviewed_at]);
 const modernIds=new Map();
 for(const m of source.teaching_dictionary_current_sense_morphology){const id=(await sql.query('select approve_teaching_dictionary_word_parts($1,$2,$3,$4,$5,$6,$7,$8) id',[randomUUID(),m.canonical_word_id,m.sense_id,JSON.stringify(m.morphology_parts),JSON.stringify(m.morphology_joins),JSON.stringify(m.morphology_transformations),m.word_sum,actor])).rows[0].id;modernIds.set(m.canonical_word_id+':'+m.sense_id,id);}
 for(const family of source.families){
  const revision=Number((await sql.query('select coalesce(max(revision),0)+1 n from canonical_teaching_dictionary_lexical_base_families where family_key=$1',[family.family_key])).rows[0].n);
  await insert('canonical_teaching_dictionary_lexical_base_families',{...family,revision,review_status:'draft'});
  for(const m of source.canonical_teaching_dictionary_lexical_base_family_members.filter(m=>m.family_key===family.family_key&&m.revision===family.revision))await insert('canonical_teaching_dictionary_lexical_base_family_members',{...m,revision,canonical_morphology_id:morphIds.get(m.canonical_word_id)??m.canonical_morphology_id});
  const root=source.roots.find(r=>r.family_key===family.family_key&&r.revision===family.revision);if(root)await insert('canonical_teaching_dictionary_lexical_root_metadata',{...root,revision});
  await sql.query("update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1 and revision=$2",[family.family_key,revision]);
 }
 for(const link of source.teaching_dictionary_current_sense_family_memberships)await sql.query("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,'approve',$8,'Disposable copy of existing approved family choice')",[randomUUID(),link.canonical_word_id,link.sense_id,modernIds.get(link.canonical_word_id+':'+link.sense_id),link.family_key,link.component_part_id,link.relationship_kind,actor]);
 let profile=(await sql.query("select * from canonical_teaching_dictionary_suffix_profiles where micro_skill_key='D4_MOR_SUFFIXES_ABLE_IBLE' and row_status='active'")).rows[0];assert(profile);
 await sql.query("update canonical_teaching_dictionary_suffix_profiles set row_status='superseded',production_enabled=false where id=$1",[profile.id]);
 profile={...profile,id:randomUUID(),import_batch_id:batch};await insert('canonical_teaching_dictionary_suffix_profiles',profile);
 for(const m of source.members)await insert('canonical_teaching_dictionary_suffix_members',{...m,id:randomUUID(),suffix_profile_id:profile.id,import_batch_id:batch});
 return {profileId:profile.id};
};
