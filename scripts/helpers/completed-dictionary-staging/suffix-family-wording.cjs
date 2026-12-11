/* eslint-disable @typescript-eslint/no-require-imports -- Rollback-only SQL proof under the existing staging transaction. */
const fs=require('fs'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('crypto');
exports.prove=async({sql,actor})=>{
 const word='883685c3-9d0d-5071-871c-fca55770d90a';
 const current=(await sql.query('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1',[word])).rows[0];assert(current,'A reviewed readable fixture is required');
 const links=async()=>(await sql.query('select family_key,component_part_id,relationship_kind from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and sense_id=$2 order by family_key,component_part_id',[word,current.sense_id])).rows;
 const before=await links();assert(before.length);const link=before[0];
 const source=(await sql.query('select to_jsonb(f) row from canonical_teaching_dictionary_lexical_base_families f where family_key=$1 order by revision desc limit 1',[link.family_key])).rows[0].row;
 const anchor=(await sql.query('select sense_id from teaching_dictionary_legacy_family_sense_anchors where family_key=$1 and canonical_word_id=$2',[link.family_key,source.canonical_base_word_id])).rows[0];
 const reviewed=(await sql.query('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[source.canonical_base_word_id])).rows[0].sense_set;
 const chosen=anchor?.sense_id??source.canonical_base_sense_id;const senses=reviewed.senses.filter(s=>chosen?s.id===chosen:s.partOfSpeech===source.base_part_of_speech);assert.equal(senses.length,1,'Use the exact reviewed base meaning');const sense=senses[0];
 const legacyMeaning=/^to /i.test(sense.definition)?sense.definition.replace(/^to /i,''):'To '+sense.definition;assert.notEqual(legacyMeaning,sense.definition);
 const parts=structuredClone(current.morphology_parts);parts.find(p=>p.kind==='suffix').gloss='worthy of';
 const save=async(p)=>sql.query('select approve_teaching_dictionary_word_parts($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),word,current.sense_id,JSON.stringify(p),JSON.stringify(current.morphology_joins),JSON.stringify(current.morphology_transformations??[]),current.word_sum,actor]);
 const setup=async()=>{
  // Append a legacy-shaped revision and explicit approved anchor; never edit
  // existing immutable family, sense or membership records, even in the proof.
  const revision={...source,revision:source.revision+1,canonical_base_sense_id:null,base_meaning:legacyMeaning,source_reference:'Rollback-only suffix wording fixture',reviewed_by:actor,reviewed_at:new Date().toISOString(),created_at:new Date().toISOString(),approval_reference:'staging:suffix-wording-fixture',semantic_fingerprint:createHash('sha256').update(JSON.stringify([source.family_key,legacyMeaning])).digest('hex')};
  await sql.query('insert into canonical_teaching_dictionary_lexical_base_families select (jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1::jsonb)).*',[JSON.stringify(revision)]);
  if(!anchor)await sql.query('insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)',[link.family_key,source.canonical_base_word_id,sense.id,actor,'Rollback-only same-meaning legacy anchor fixture']);
  await sql.query('select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[randomUUID(),word,current.sense_id,current.id,link.family_key,link.component_part_id,link.relationship_kind,'approve',actor,'Rollback-only current approved anchor connection']);
 };
 await sql.query('savepoint legacy_family_wording');await setup();await save(parts);assert(!(await links()).some(l=>l.family_key===link.family_key&&l.component_part_id===link.component_part_id),'The old raw-family reader must reproduce the legacy wording mismatch');await sql.query('rollback to savepoint legacy_family_wording');await sql.query('release savepoint legacy_family_wording');
 await sql.query(fs.readFileSync('supabase/migrations/20261211155137_suffix_wording_family_continuity.sql','utf8').replace(/^begin;|commit;\s*$/g,''));
 await sql.query('savepoint canonical_family_wording');await setup();await save(parts);assert.deepEqual(await links(),before,'A suffix-only edit must retain the approved anchor connection');await sql.query('rollback to savepoint canonical_family_wording');await sql.query('release savepoint canonical_family_wording');
 await sql.query('savepoint changed_component');await setup();const changed=structuredClone(parts),component=changed.find(p=>p.id===link.component_part_id);assert(component);component.gloss+=' — changed synthetic component fact';await save(changed);assert(!(await links()).some(l=>l.family_key===link.family_key&&l.component_part_id===link.component_part_id),'Changed component facts must still require their family review');await sql.query('rollback to savepoint changed_component');await sql.query('release savepoint changed_component');
 assert.deepEqual(await links(),before);return{passed:true,legacyMismatchReproduced:true,unchangedAnchorApprovalRetained:true,changedComponentGuardRetained:true};
};
