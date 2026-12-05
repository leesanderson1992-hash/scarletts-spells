import type { SupabaseClient } from '@supabase/supabase-js';

export function pendingReviewFingerprintWordIds(contents: Iterable<{id:string;canonical_word_id:string}>,
  reviewed:ReadonlySet<string>,published:ReadonlySet<string>,weakPublished:ReadonlySet<string>) {
  return [...new Set([...contents].filter(row=>reviewed.has(row.id)&&!published.has(row.id)&&!weakPublished.has(row.id))
    .map(row=>row.canonical_word_id))];
}

/** Published snapshots do not need a mutable baseline check. Every reviewed
 * unpublished candidate still gets the exact hash used by atomic Publish. */
export async function loadLessonReviewFingerprints(db:SupabaseClient,wordIds:readonly string[]) {
  const ids=[...new Set(wordIds)],fingerprints=new Map<string,string>();
  const batchSize=25,concurrency=2;
  for(let start=0;start<ids.length;start+=batchSize*concurrency){
    const batches=Array.from({length:Math.min(concurrency,Math.ceil((ids.length-start)/batchSize))},
      (_,index)=>ids.slice(start+index*batchSize,start+(index+1)*batchSize));
    await Promise.all(batches.map(async p_words=>{
      const {data,error}=await db.rpc('teaching_dictionary_route_dictionary_fingerprints',{p_words});
      if(error)throw new Error('ADLE_LESSON_REVIEW_FINGERPRINT: '+error.message);
      for(const row of (data??[]) as Array<{word_id:string;fingerprint:string|null}>)fingerprints.set(row.word_id,row.fingerprint??'');
    }));
  }
  return fingerprints;
}
