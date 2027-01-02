const B=require('./helpers/family-closeout.cjs'),C={...B,D:'outputs/adle-family-alignment/isnt-family-closeout-20270102/'},{fs,a,D,q,pg,begin,db,environment}=C;
(async()=>{await begin(true);try{
 const index=await require('../lib/teaching-dictionary-manager/family-management').loadManagedFamilyIndex(db),queue=await require('../lib/teaching-dictionary-manager/family-review-queue').loadFamilyReviewQueue(db,index,environment),current=index.filter(f=>f.is_current_family),holds=current.filter(f=>f.reviewReasons.length&&!queue.some(q=>q.familyKey===f.family_key));
 const anchorProblems=await q(`with f as(select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning order by family_key,revision desc)
 select f.family_key,f.base_lemma,f.base_kind,f.canonical_base_word_id,f.canonical_base_sense_id,s.value->>'partOfSpeech' meaning_role,
 case when w.id is null then 'missing_word' when s.value is null then 'missing_meaning' when f.base_kind='bound_root' and s.value->>'partOfSpeech'<>'root' then 'root_uses_whole_word_meaning' when f.base_kind='free_base' and s.value->>'partOfSpeech'='root' then 'whole_word_uses_root_meaning' end issue
 from f left join canonical_teaching_dictionary_words w on w.id=f.canonical_base_word_id left join teaching_dictionary_reviewed_sense_sets r on r.canonical_word_id=w.id
 left join lateral jsonb_array_elements(r.sense_set->'senses')s(value) on s.value->>'id'=f.canonical_base_sense_id
 where f.is_current_family and f.review_status='approved' and f.canonical_base_sense_id is not null and (w.id is null or s.value is null or f.base_kind='bound_root' and s.value->>'partOfSpeech'<>'root' or f.base_kind='free_base' and s.value->>'partOfSpeech'='root') order by f.family_key`);
 const brokenLinks=await q(`select m.id,m.family_key,m.canonical_word_id,m.sense_id from teaching_dictionary_current_sense_family_memberships m
 left join canonical_teaching_dictionary_words w on w.id=m.canonical_word_id left join teaching_dictionary_sense_morphology_events p on p.id=m.sense_morphology_id
 where w.id is null or p.id is null or not exists(select 1 from jsonb_array_elements(p.morphology_parts)c where c->>'id'=m.component_part_id)`);
 const counts=(await q(`select (select count(*) from canonical_teaching_dictionary_words where row_status='active') active_dictionary_words,
 (select count(*) from teaching_dictionary_current_sense_family_memberships) reviewed_word_meaning_component_links,
 (select count(*) from teaching_dictionary_grammatical_family_links) retained_grammatical_links,
 (select count(*) from teaching_dictionary_root_only_entries) root_only_support_entries`))[0];
 const out={passed:true,readOnly:true,environment,at:new Date().toISOString(),currentFamilies:current.length,historyRecords:index.length-current.length,flaggedRecords:current.filter(f=>f.reviewReasons.length).length,flaggedWords:new Set(current.filter(f=>f.reviewReasons.length).map(f=>f.canonical_base_word_id??f.family_key)).size,...counts,missingMeaningTasks:queue,otherReviewRows:holds.map(f=>({key:f.family_key,base:f.base_lemma,kind:f.base_kind,status:f.review_status,reasons:f.reviewReasons})),anchorProblems,brokenLinks,coverageScope:'Structural inventory of every current family and every current reviewed word/meaning/component membership; not a semantic approval of every dictionary word.'};
 const label=process.argv[3]||'before';fs.writeFileSync(D+environment+'-audit-'+label+'.json',JSON.stringify(out,null,2));console.log({...out,missingMeaningTasks:queue.map(r=>({word:r.base,reason:r.reason})),otherReviewRows:out.otherReviewRows});
 }finally{await q('rollback').catch(()=>{});await pg.end()}})().catch(e=>{console.error(e.stack?.slice(0,2200));process.exitCode=1});
