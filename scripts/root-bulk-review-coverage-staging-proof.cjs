/* Read-only proof: a lost current family link must not hide a released word. */
const assert=require('node:assert/strict'),Module=require('node:module');
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
assert.equal(process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT,'staging');
const old=Module._load;
Module._load=function(name,...args){if(name==='next/cache')return{unstable_cache:fn=>fn,cacheLife(){},cacheTag(){}};return old.call(this,name,...args)};
const db=require('../lib/supabase/service-role').createServiceRoleClient();
(async()=>{
 for(const skill of ['D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS']){
  const review=await require('../lib/teaching-dictionary-manager/latin-root-bulk-review').loadLatinRootBulkReview(db,undefined,skill);
  const visible=new Set(review.rows.map(row=>row.id));
  assert(review.publishedWordIds.every(id=>visible.has(id)),'Every released word must remain visible after current-fact changes');
  assert(review.rows.every(row=>!row.excluded||!row.active),'Excluded words cannot become Active during reconciliation');
  if(skill==='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'){
   const missing=review.publishedWordIds[0];assert(missing);
   const affected=new Set(['teaching_dictionary_current_sense_family_memberships','teaching_dictionary_spelling_lexical_members',
    'teaching_dictionary_lesson_review_requests','teaching_dictionary_pair_latest_decisions','teaching_dictionary_bulk_review_exclusions']);
   // Simulate a released member losing all current-family/queue sources.
   // No production-like fixture writes or new approvals are needed.
   const wrap=(query,table)=>new Proxy(query,{get(target,key){
    if(key==='then')return(ok,bad)=>target.then(result=>ok({...result,data:affected.has(table)&&Array.isArray(result.data)
      ?result.data.filter(row=>row.canonical_word_id!==missing):result.data}),bad);
    const value=target[key];return typeof value==='function'?(...args)=>{const next=value.apply(target,args);return next&&typeof next==='object'?wrap(next,table):next;}:value;
   }});
   const simulated=new Proxy(db,{get(target,key){return key==='from'?table=>wrap(target.from(table),table):target[key];}});
   const changed=await require('../lib/teaching-dictionary-manager/latin-root-bulk-review').loadLatinRootBulkReview(simulated,undefined,skill);
   const row=changed.rows.find(row=>row.id===missing);
   assert(row&&!row.active&&!row.ready&&row.issues.length,'A lost family must be visible with its genuine gap, not vanish or remain Active');
  }
  console.log({skill,passed:true,published:review.publishedWordIds.length,visible:visible.size,
    noLongerCanonical:review.publishedWordIds.filter(id=>!review.facts.words.some(word=>word.canonicalWordId===id)).length});
 }
})().catch(error=>{console.error(error);process.exitCode=1});
