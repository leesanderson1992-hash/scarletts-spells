import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CanonicalPart } from "./canonical-morphology";
import type { WordDraftPayload } from "./contracts";
import { loadPublishedPrefixPayloads } from "./lesson-revalidation-source";
import { sameNestedSuffixBaseFacts, suffixLessonMorphology, type NestedSuffixBase } from "./nested-suffix-base-facts";

export type NestedSuffixInput = { wordId: string; displayWord: string; senseId: string; parts: CanonicalPart[]; joins?: unknown[]; familyKey: string; componentPartId: string };
export const nestedSuffixKey = (input: Pick<NestedSuffixInput,"wordId"|"senseId">) => input.wordId + ":" + input.senseId;
function eligible(input: NestedSuffixInput) {
 const last=input.parts.at(-1);
 return input.parts.length>1 && input.parts.slice(0,-1).every(p=>p.kind==="prefix") && last?.kind==="base"
  && last.id===input.componentPartId && last.sourceText===last.surfaceText && /(?:able|ible)$/.test(last.sourceText);
}
function snapshot(input: NestedSuffixInput, source: { canonical_word_id: string; content_version_id: string; payload: WordDraftPayload }, baseSenseId: string): NestedSuffixBase | undefined {
 const payload=source.payload, skill="D4_MOR_SUFFIXES_ABLE_IBLE";
 if(payload.suffixNestedBase || source.canonical_word_id===input.wordId || payload.displayWord!==input.parts.at(-1)?.sourceText
  || payload.skillSenseIds?.[skill]!==baseSenseId) return;
 const sense=payload.senseSet?.senses.find(s=>s.id===baseSenseId);
 const route=payload.routeContents.find(r=>r.microSkillKey===skill && r.routeId==="dynamic_affix_word_lab");
 const parts=payload.canonicalMorphology.parts as CanonicalPart[], anchors=parts.filter(p=>p.kind==="base"||p.kind==="root");
 const chosen=typeof route?.content.teachingFamilyPartId==="string" ? anchors.find(p=>p.id===route.content.teachingFamilyPartId) : anchors.length===1 ? anchors[0] : undefined;
 if(!sense || !chosen || payload.canonicalMorphology.analysisStatus!=="approved") return;
 const base:NestedSuffixBase={version:1,parentPartId:input.componentPartId,parentFamilyKey:input.familyKey,
  baseWordId:source.canonical_word_id,baseSenseId,displayWord:payload.displayWord,meaning:sense.definition,
  contentVersionId:source.content_version_id,parts,joins:payload.canonicalMorphology.joins as NestedSuffixBase["joins"],
  transformations:payload.canonicalMorphology.transformations??[],teachingPartId:chosen.id};
 try{suffixLessonMorphology(input.displayWord,{parts:input.parts,joins:input.joins??input.parts.slice(1).map((p,i)=>({afterPartId:input.parts[i].id,beforePartId:p.id,joinType:"none"}))},base,skill);}catch{return;}
 return base;
}
/** One family batch and one indexed publication batch; never search the full Dictionary. */
export async function loadNestedSuffixBases(db: SupabaseClient,skill:string,inputs:readonly NestedSuffixInput[]) {
 const result=new Map<string,NestedSuffixBase>();
 const candidates=skill==="D4_MOR_SUFFIXES_ABLE_IBLE" ? inputs.filter(eligible) : [];
 if(!candidates.length) return result;
 const families=await db.from("teaching_dictionary_families_with_current_meaning")
  .select("family_key,revision,base_kind,review_status,canonical_base_word_id,canonical_base_sense_id")
  .in("family_key",[...new Set(candidates.map(c=>c.familyKey))]).eq("is_current_family",true).order("revision",{ascending:false});
 if(families.error) throw new Error("Could not check the approved complete-base families.");
 const latest=new Map<string,typeof families.data[number]>();
 for(const f of families.data) if(!latest.has(f.family_key)) latest.set(f.family_key,f);
 const ids=[...new Set([...latest.values()].filter(f=>f.review_status==="approved"&&f.base_kind==="free_base"&&f.canonical_base_sense_id).map(f=>f.canonical_base_word_id).filter(Boolean))];
 const sources=new Map<string,{canonical_word_id:string;content_version_id:string;payload:WordDraftPayload}>();
 for(let i=0;i<ids.length;i+=100){const rows=await db.rpc("teaching_dictionary_published_suffix_base_sources",{p_skill:skill,p_words:ids.slice(i,i+100)});
  if(rows.error) throw new Error("Could not load the published complete-base analysis.");
  for(const row of rows.data??[]) sources.set(row.canonical_word_id,row);
 }
 for(const c of candidates){const family=latest.get(c.familyKey), source=family&&sources.get(family.canonical_base_word_id);
  if(!source||family?.review_status!=="approved"||family.base_kind!=="free_base"||!family.canonical_base_sense_id) continue;
  const base=snapshot(c,source,family.canonical_base_sense_id); if(base)result.set(nestedSuffixKey(c),base);
 }
 return result;
}
/** A nested payload cannot invent component facts: compare its captured snapshot
 * with the real immutable, published and non-rolled-back supporting version. */
export async function validNestedSuffixPayloads(db:SupabaseClient,skill:string,payloads:readonly WordDraftPayload[]) {
 const nested=payloads.filter(p=>p.suffixNestedBase);
 const result=new Set(payloads.filter(p=>!p.suffixNestedBase));
 if(!nested.length)return result;
 const members=nested.map(p=>({wordId:p.suffixNestedBase!.baseWordId,contentVersionId:p.suffixNestedBase!.contentVersionId}));
 // Different parents may capture different versions of the same complete base.
 const pending=[...new Map(members.map(m=>[m.contentVersionId,m])).values()];
 const sources=new Map<string,WordDraftPayload>();
 while(pending.length){const seen=new Set<string>();const batch=pending.filter(m=>{if(seen.has(m.wordId))return false;seen.add(m.wordId);return true;});
  const loaded=await loadPublishedPrefixPayloads(db,skill,batch,"dynamic_affix_word_lab");
  for(const m of batch){const p=loaded.get(m.wordId);if(p)sources.set(m.contentVersionId,p);pending.splice(pending.indexOf(m),1);}
 }
 const latest=new Map<string,{canonical_word_id:string;content_version_id:string;payload:WordDraftPayload}>();
 const ids=[...new Set(members.map(m=>m.wordId))];
 for(let i=0;i<ids.length;i+=100){const rows=await db.rpc("teaching_dictionary_published_suffix_base_sources",{p_skill:skill,p_words:ids.slice(i,i+100)});
  if(rows.error)throw new Error("Could not verify the published complete-base snapshot.");for(const row of rows.data??[])latest.set(row.canonical_word_id,row);
 }
 for(const p of nested){const b=p.suffixNestedBase!,source=sources.get(b.contentVersionId);
  if(!source||skill!=="D4_MOR_SUFFIXES_ABLE_IBLE")continue;
  const expected=snapshot({wordId:"parent",displayWord:p.displayWord,senseId:p.skillSenseIds?.[skill]??"",
   parts:p.canonicalMorphology.parts as CanonicalPart[],joins:p.canonicalMorphology.joins,familyKey:b.parentFamilyKey,componentPartId:b.parentPartId},
   {canonical_word_id:b.baseWordId,content_version_id:b.contentVersionId,payload:source},b.baseSenseId);
  const current=latest.get(b.baseWordId);
  const currentSnapshot=current&&snapshot({wordId:"parent",displayWord:p.displayWord,senseId:p.skillSenseIds?.[skill]??"",parts:p.canonicalMorphology.parts as CanonicalPart[],joins:p.canonicalMorphology.joins,familyKey:b.parentFamilyKey,componentPartId:b.parentPartId},current,b.baseSenseId);
  if(expected&&currentSnapshot&&sameNestedSuffixBaseFacts(b,expected)&&sameNestedSuffixBaseFacts(b,currentSnapshot))result.add(p);
 }
 return result;
}
