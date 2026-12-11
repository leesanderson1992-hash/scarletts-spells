/* eslint-disable @typescript-eslint/no-require-imports -- Disposable rollback-only publication proof. */
const fs=require('fs'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('crypto');
exports.prepare=async({sql,actor,skill,bundles})=>{
  assert.equal(skill,'D4_MOR_SUFFIXES_ABLE_IBLE');
  await sql.query(fs.readFileSync('supabase/migrations/20261211132632_canonical_suffix_dictionary_refresh.sql','utf8'));
  const words=(await sql.query("select id,display_word from canonical_teaching_dictionary_words where normalised_word=any($1) and row_status='active'",[bundles.map(b=>b.displayWord.toLowerCase())])).rows;
  assert(words.length);const word=words[0].id;
  const row=(await sql.query("select to_jsonb(m) data from canonical_teaching_dictionary_suffix_members m join canonical_teaching_dictionary_suffix_profiles p on p.id=m.suffix_profile_id where p.micro_skill_key<>$1 and p.row_status='active' and m.row_status='active' limit 1",[skill])).rows[0];assert(row);
  // Deliberately ineligible membership still exercises the dependent-route guard.
  const member={...row.data,id:randomUUID(),canonical_word_id:word,assignment_eligible:false,source_row_hash:createHash('sha256').update(randomUUID()).digest('hex')};
  await sql.query('insert into canonical_teaching_dictionary_suffix_members select (jsonb_populate_record(null::canonical_teaching_dictionary_suffix_members,$1::jsonb)).*',[JSON.stringify(member)]);
  let draft;
  for(const wordRow of words){const payload=(await sql.query("select d.payload from teaching_dictionary_manager_drafts d join teaching_dictionary_route_content_versions v on v.draft_id=d.id where v.canonical_word_id=$1 and v.micro_skill_key=$2 and exists(select 1 from teaching_dictionary_overview_reviews r where r.draft_id=d.id) and teaching_dictionary_affix_draft_matches_canonical($1,$2,d.payload) order by v.published_at desc,v.id desc limit 1",[wordRow.id,skill])).rows[0]?.payload;assert(payload,'Fixture needs an approved canonical-matching draft');const id=(await sql.query("insert into teaching_dictionary_manager_drafts(canonical_word_id,normalised_word,dialect_code,payload,source_kind,source_reference,created_by) values($1,$2,'en-GB',$3,'manual','Approved suffix dictionary review',$4) returning id",[wordRow.id,wordRow.display_word.toLowerCase(),payload,actor])).rows[0].id;await sql.query('select review_teaching_dictionary_overview($1,$2)',[id,actor]);const version=(await sql.query('select stage_teaching_dictionary_route_draft($1,$2) versions',[id,actor])).rows[0].versions[0];assert(version);await sql.query('select review_teaching_dictionary_route_content($1,$2)',[version,actor]);if(wordRow.id===word)draft=payload;}
  assert(draft);
  assert((await sql.query('select teaching_dictionary_affix_draft_matches_canonical($1,$2,$3) ok',[word,skill,draft])).rows[0].ok);
  const changed=structuredClone(draft);changed.senseSet.senses[0].definition='Unapproved changed definition';
  assert.equal((await sql.query('select teaching_dictionary_affix_draft_matches_canonical($1,$2,$3) ok',[word,skill,changed])).rows[0].ok,false,'Changed facts must remain rejected');
  console.log(JSON.stringify({step:'canonical_dictionary_refresh_guard',otherLessonLinkPresent:true,canonicalFactsMatch:true,unapprovedDefinitionRejected:true}));
};
