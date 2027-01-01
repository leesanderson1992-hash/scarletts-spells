import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
export type NativeFamilyDispositionLink={familyKey:string;targetFamilyKey:string;wordId:string;senseId:string;word:string;baseWordId:string;base:string;grammaticalForm:string;current:boolean};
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
  links.push({familyKey:row.family_key,targetFamilyKey:m.targetFamilyKey,wordId:m.wordId,senseId:m.senseId,baseWordId:m.facts.targetWordId,grammaticalForm:m.facts.grammaticalForm??'simple_past',current:!checked.error&&checked.data?.target===m.targetFamilyKey});
 }
 if(!links.length)return [];
 const words=await db.from("canonical_teaching_dictionary_words").select("id,display_word").in("id",[...new Set(links.flatMap(l=>[l.wordId,l.baseWordId]))]);
 if(words.error)throw Error("The grammatical parent word names could not load.");
 return links.map(l=>({...l,word:words.data.find(w=>w.id===l.wordId)?.display_word??'Word',base:words.data.find(w=>w.id===l.baseWordId)?.display_word??'Base'}));
}
