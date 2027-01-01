import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
export type NativeFamilyDispositionLink={familyKey:string;targetFamilyKey:string;wordId:string;senseId:string;word:string;baseWordId:string;base:string;grammaticalForm:string;current:boolean;historyAvailable?:boolean};
/** Only explicitly reviewed retirements participate; never infer a verb pair from spelling. */
export async function loadNativeFamilyDispositionLinks(db:SupabaseClient,scope:{wordId?:string;families?:string[]}):Promise<NativeFamilyDispositionLink[]>{
 let query=db.from("teaching_dictionary_family_disposition_versions").select("family_key,version,mappings").order("version",{ascending:false}).limit(1000);
 if(scope.wordId)query=query.contains("mappings",JSON.stringify([{wordId:scope.wordId}]));
 else if(scope.families?.length)query=query.in("family_key",scope.families);
 else return [];
 const result=await query;if(result.error||result.data.length===1000)throw Error("The reviewed grammatical parent links could not load safely.");
 const latest=new Map<string,typeof result.data[number]>();for(const row of result.data)if(!latest.has(row.family_key))latest.set(row.family_key,row);
 const links:Omit<NativeFamilyDispositionLink,'word'|'base'>[]=[];
 for(const row of latest.values())for(const m of row.mappings??[]){
  if(!m.verbFormId||scope.wordId&&m.wordId!==scope.wordId)continue;
  const checked=await db.rpc("resolve_family_disposition_v2",{p_family:row.family_key,p_word:m.wordId,p_sense:m.senseId,p_component:m.componentPartId});
  links.push({familyKey:row.family_key,targetFamilyKey:m.targetFamilyKey,wordId:m.wordId,senseId:m.senseId,baseWordId:m.facts.targetWordId,grammaticalForm:m.facts.grammaticalForm??'simple_past',historyAvailable:true,current:!checked.error&&checked.data?.target===m.targetFamilyKey});
 }
 if(!links.length)return [];
 const words=await db.from("canonical_teaching_dictionary_words").select("id,display_word").in("id",[...new Set(links.flatMap(l=>[l.wordId,l.baseWordId]))]);
 if(words.error)throw Error("The grammatical parent word names could not load.");
 return links.map(l=>({...l,word:words.data.find(w=>w.id===l.wordId)?.display_word??'Word',base:words.data.find(w=>w.id===l.baseWordId)?.display_word??'Base'}));
}

/** An approved present-form relationship is visible before an older family can
 * safely retire. It grants no past-lesson choice or spelling membership. */
export async function loadNativePresentFormLinks(db:SupabaseClient,scope:{wordId?:string;families?:string[]}):Promise<NativeFamilyDispositionLink[]>{
 let query=db.from('teaching_dictionary_verb_form_versions').select('id,canonical_word_id,sense_id,base_word_id,family_key,grammatical_form').in('grammatical_form',['present_am','present_is']).order('reviewed_at',{ascending:false}).limit(501);
 if(scope.wordId)query=query.eq('canonical_word_id',scope.wordId);
 else if(scope.families?.length)query=query.in('family_key',scope.families);
 else return [];
 const rows=await query;if(rows.error||rows.data.length===501)throw Error('Present-form relationships could not load completely.');
 const seen=new Set<string>(),links:Omit<NativeFamilyDispositionLink,'word'|'base'>[]=[];
 for(const r of rows.data){const key=JSON.stringify([r.canonical_word_id,r.sense_id,r.family_key,r.grammatical_form]);if(seen.has(key))continue;seen.add(key);
  const checked=await db.rpc('family_disposition_facts_v2',{p_word:r.canonical_word_id,p_sense:r.sense_id,p_component:'',p_target:r.family_key,p_verb:r.id});
  links.push({familyKey:r.family_key,targetFamilyKey:r.family_key,wordId:r.canonical_word_id,senseId:r.sense_id,baseWordId:r.base_word_id,grammaticalForm:r.grammatical_form,historyAvailable:false,current:!checked.error&&checked.data?.grammaticalForm===r.grammatical_form});
 }
 if(!links.length)return [];
 const words=await db.from('canonical_teaching_dictionary_words').select('id,display_word').in('id',[...new Set(links.flatMap(l=>[l.wordId,l.baseWordId]))]);if(words.error)throw Error('Present-form word names could not load.');
 return links.map(l=>({...l,word:words.data.find(w=>w.id===l.wordId)?.display_word??'Word',base:words.data.find(w=>w.id===l.baseWordId)?.display_word??'Base'}));
}
