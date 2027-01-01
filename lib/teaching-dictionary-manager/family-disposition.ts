import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type FamilyDispositionMapping = { wordId: string; senseId: string; componentPartId: string; targetFamilyKey: string; verbFormId?: string };
export type FamilyDispositionChoice = FamilyDispositionMapping & { word: string; meaning: string; targetMeaning: string; targetBase: string; kind: string };
export type FamilyDispositionReview = { familyKey: string; base: string; originalMeaning: string; version: number;
  choices: FamilyDispositionChoice[]; selected: FamilyDispositionMapping[];
  history: { version: number; reviewedAt: string; reason: string; mappings: FamilyDispositionMapping[]; contexts:{wordId:string;senseId:string;word:string;meaning:string;targetMeaning:string;targetKey:string}[] }[] };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const dispositionMappingKey = (m: FamilyDispositionMapping) => JSON.stringify([m.wordId,m.senseId,m.componentPartId,m.targetFamilyKey,m.verbFormId ?? ""]);
export function checkedDispositionMappings(value: FamilyDispositionMapping[]) {
  if (!Array.isArray(value) || !value.length || value.length > 100) throw Error("Choose between one and 100 reviewed relationships.");
  return value.map(m => {
    if (!uuid.test(m.wordId) || !m.senseId || m.senseId.length > 240 || typeof m.componentPartId !== "string"
      || m.componentPartId.length > 240 || !/^[a-z0-9_]{1,240}$/.test(m.targetFamilyKey) || m.verbFormId && !uuid.test(m.verbFormId))
      throw Error("Choose a current reviewed meaning and relationship.");
    return {wordId:m.wordId,senseId:m.senseId,componentPartId:m.componentPartId,targetFamilyKey:m.targetFamilyKey,...(m.verbFormId?{verbFormId:m.verbFormId}:{})};
  });
}
export async function loadFamilyDispositionReview(db: SupabaseClient, familyKey: string): Promise<FamilyDispositionReview> {
  if (!/^[a-z0-9_]{1,240}$/.test(familyKey)) throw Error("Choose an older family record.");
  const [family,versions,retirement,raw,events] = await Promise.all([
    db.from("canonical_teaching_dictionary_lexical_base_families").select("family_key,base_lemma,base_meaning,canonical_base_word_id").eq("family_key",familyKey).order("revision",{ascending:false}).limit(1).maybeSingle(),
    db.from("teaching_dictionary_family_disposition_versions").select("version,mappings,reason,reviewed_at").eq("family_key",familyKey).order("version",{ascending:false}),
    db.from("teaching_dictionary_lexical_family_retirements").select("source_family").eq("family_key",familyKey).maybeSingle(),
    db.from("canonical_teaching_dictionary_lexical_base_family_members").select("canonical_word_id").eq("family_key",familyKey).limit(501),
    db.from("teaching_dictionary_sense_family_membership_events").select("canonical_word_id").eq("family_key",familyKey).limit(501),
  ]);
  if ([family,versions,retirement,raw,events].some(r=>r.error) || !family.data || raw.data!.length>500 || events.data!.length>500)
    throw Error("The older family review could not load safely.");
  const sameBase=await db.from("teaching_dictionary_families_with_current_meaning").select("family_key").eq("canonical_base_word_id",family.data.canonical_base_word_id).eq("is_current_family",true).eq("review_status","approved");
  if(sameBase.error)throw Error("The current teaching-base families could not load.");
  const related=sameBase.data.length?await reviewedSpellingFamilyMemberships(db, { familyKeys: sameBase.data.map(f=>f.family_key) }).select("canonical_word_id").in("family_key",sameBase.data.map(f=>f.family_key)).limit(501):{data:[],error:null};
  if(related.error||related.data!.length>500)throw Error("Use a narrower family member review.");
  const ids = [...new Set([family.data.canonical_base_word_id,...raw.data!.map(r=>r.canonical_word_id),...events.data!.map(r=>r.canonical_word_id),...related.data!.map(r=>r.canonical_word_id)])].filter(Boolean);
  const [links,verbs,sets,words,families] = await Promise.all([
    reviewedSpellingFamilyMemberships(db, { wordIds: ids }).select("canonical_word_id,sense_id,component_part_id,family_key,relationship_kind").in("canonical_word_id",ids).neq("family_key",familyKey),
    db.from("teaching_dictionary_verb_form_versions").select("id,canonical_word_id,sense_id,family_key,grammatical_form").in("canonical_word_id",ids).order("reviewed_at",{ascending:false}),
    db.from("teaching_dictionary_reviewed_sense_sets").select("canonical_word_id,sense_set").in("canonical_word_id",ids),
    db.from("canonical_teaching_dictionary_words").select("id,display_word").in("id",ids),
    db.from("teaching_dictionary_families_with_current_meaning").select("family_key,base_lemma,base_meaning").eq("canonical_base_word_id",family.data.canonical_base_word_id).eq("is_current_family",true).eq("review_status","approved"),
  ]);
  if ([links,verbs,sets,words,families].some(r=>r.error)) throw Error("The current approved relationships could not load.");
  const targetKeys=[...new Set([...links.data!.map(l=>l.family_key),...verbs.data!.map(v=>v.family_key)])];
  const targets=targetKeys.length?await db.from("teaching_dictionary_families_with_current_meaning").select("family_key,base_lemma,base_meaning,base_kind,is_current_family,review_status").in("family_key",targetKeys):{data:[],error:null};
  if(targets.error)throw Error("The retained families could not load.");
  const choices: FamilyDispositionChoice[]=[];
  const add=(m:FamilyDispositionMapping,kind:string)=>{
    const target=targets.data!.find(f=>f.family_key===m.targetFamilyKey&&f.is_current_family&&f.review_status==='approved');
    const set=sets.data!.find(r=>r.canonical_word_id===m.wordId)?.sense_set as {senses?:{id:string;definition:string}[]}|undefined;
    const meaning=set?.senses?.find(s=>s.id===m.senseId)?.definition,word=words.data!.find(w=>w.id===m.wordId)?.display_word;
    if(target&&meaning&&word&&!choices.some(c=>dispositionMappingKey(c)===dispositionMappingKey(m)))choices.push({...m,word,meaning,targetBase:target.base_lemma,targetMeaning:target.base_meaning,kind:target.base_kind==='bound_root'?'root_component':kind});
  };
  for(const l of links.data!)add({wordId:l.canonical_word_id,senseId:l.sense_id,componentPartId:l.component_part_id,targetFamilyKey:l.family_key},l.relationship_kind);
  for(const v of verbs.data!)if(!choices.some(c=>c.wordId===v.canonical_word_id&&c.senseId===v.sense_id&&['verb_form','present_form'].includes(c.kind)))add({wordId:v.canonical_word_id,senseId:v.sense_id,componentPartId:'',targetFamilyKey:v.family_key,verbFormId:v.id},v.grammatical_form.startsWith('present_')?'present_form':'verb_form');
  const history:FamilyDispositionReview["history"]=versions.data!.map(v=>({version:v.version,reviewedAt:v.reviewed_at,reason:v.reason,contexts:[],mappings:(v.mappings as FamilyDispositionMapping[]).map(m=>({wordId:m.wordId,senseId:m.senseId,componentPartId:m.componentPartId,targetFamilyKey:m.targetFamilyKey,...(m.verbFormId?{verbFormId:m.verbFormId}:{})}))}));
  for(let i=0;i<history.length;i++) Object.assign(history[i], {contexts:(versions.data![i].mappings as (FamilyDispositionMapping & {facts?:{sourceSense?:{definition?:string};targetSense?:{definition?:string}}})[]).map(m=>({wordId:m.wordId,senseId:m.senseId,word:words.data!.find(w=>w.id===m.wordId)?.display_word??"Earlier word",meaning:m.facts?.sourceSense?.definition??"Earlier reviewed meaning",targetMeaning:m.facts?.targetSense?.definition??"Earlier reviewed family",targetKey:m.targetFamilyKey}))});
  const original=retirement.data?.source_family?.reviewedRetainedRelationship;
  const selected=history[0]?.mappings??(original?[{wordId:original.sourceWordId,senseId:original.sourceSenseId,componentPartId:original.componentPartId,targetFamilyKey:original.targetFamilyKey}]:[]);
  return {familyKey,base:family.data.base_lemma,originalMeaning:family.data.base_meaning,version:history[0]?.version??0,choices,selected,history};
}
