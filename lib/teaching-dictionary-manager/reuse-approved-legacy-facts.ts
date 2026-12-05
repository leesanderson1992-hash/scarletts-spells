import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { generatedWordSum } from "./authoring";
import { auditCanonicalMorphology, type CanonicalPart } from "./canonical-morphology";
import { senseSetErrors, type DictionarySenseSet } from "./senses";
import { standardiseTransformations, type Transformation } from "./transformations";

const sameMeaning = (s: string) => s.toLowerCase().replace(/[\s.!]+/gu," ").trim();
/** Representation migration only. An incomplete or ambiguous old approval is
 * held for review; no meaning, sound, spelling change or family is invented. */
export async function reuseApprovedLegacyDictionaryFacts(db: SupabaseClient, actor: string, wordId: string, persist = true) {
  const [current] = await loadReviewedMeaningBundles(db, [wordId]);
  if (current?.analyses.length && current.analyses.every(a => a.familyLinks?.length || a.familyKey)) return current;
  const [word, metadata, morphology, definitions, sentences, members, anchors] = await Promise.all([
    db.from("canonical_teaching_dictionary_words").select("id,display_word").eq("id", wordId)
      .eq("row_status","active").eq("review_status","approved_for_first_exposure").single(),
    db.from("canonical_teaching_dictionary_word_metadata").select("id,phoneme_hint,syllables,stress_pattern,reviewed_by,reviewed_at")
      .eq("canonical_word_id",wordId).eq("row_status","active").eq("review_status","approved_for_first_exposure").single(),
    db.from("canonical_teaching_dictionary_word_morphology").select("id,morphology_parts,morphology_joins,morphology_transformations,word_sum,analysis_status,reviewed_by,reviewed_at")
      .eq("canonical_word_id",wordId).eq("row_status","active").eq("review_status","approved_for_first_exposure").eq("analysis_status","approved").single(),
    db.from("teaching_dictionary_definition_versions").select("id,definition").eq("canonical_word_id",wordId)
      .is("route_id",null).eq("is_withdrawn",false).order("published_at",{ascending:false}).order("id",{ascending:false}).limit(1).single(),
    db.from("canonical_teaching_dictionary_dictation_sentences").select("id,dictation_sentence,dictation_target_token_index")
      .eq("canonical_word_id",wordId).eq("row_status","active").eq("review_status","approved_for_first_exposure")
      .order("created_at",{ascending:false}).limit(1).single(),
    db.from("canonical_teaching_dictionary_lexical_base_family_members").select("family_key,revision,word_part_of_speech,relationship_kind,intended_meaning,canonical_morphology_id")
      .eq("canonical_word_id",wordId),
    db.from("teaching_dictionary_families_with_current_meaning").select("family_key,revision,base_lemma,base_meaning,base_part_of_speech,review_status")
      .eq("canonical_base_word_id",wordId).eq("is_current_family",true).eq("review_status","approved"),
  ]);
  if ([word,metadata,morphology,definitions,sentences,members,anchors].some(r=>r.error) ||
      !metadata.data?.reviewed_by || !morphology.data?.reviewed_by)
    throw new Error("Existing Dictionary approvals are incomplete; review the missing fact on its word page.");
  if(!word.data||!metadata.data||!morphology.data||!definitions.data||!sentences.data||!members.data||!anchors.data)
    throw new Error("Existing approved records are incomplete.");
  const keys=[...new Set(members.data.map(m=>m.family_key))];
  const familyRows=keys.length?await db.from("teaching_dictionary_families_with_current_meaning")
    .select("family_key,revision,base_lemma,base_meaning,base_part_of_speech,review_status")
    .in("family_key",keys).eq("is_current_family",true).eq("review_status","approved"):{data:[],error:null};
  if(familyRows.error)throw new Error("Could not verify the existing approved family.");
  const families=[...new Map([...(familyRows.data??[]),...anchors.data].sort((a,b)=>b.revision-a.revision)
    .map(f=>[f.family_key,f] as const).reverse()).values()];
  const historical=keys.length?await db.from("canonical_teaching_dictionary_lexical_base_families")
    .select("family_key,revision,semantic_fingerprint").in("family_key",keys):{data:[],error:null};
  if(historical.error)throw new Error("Could not verify the approved family meaning history.");
  const meanings=new Map((historical.data??[]).map(f=>[f.family_key+":"+f.revision,f.semantic_fingerprint] as const));
  const definition=definitions.data.definition;
  const candidates=members.data.filter(m=>families.some(f=>f.family_key===m.family_key&&(f.revision===m.revision||
      Boolean(meanings.get(m.family_key+":"+m.revision)&&meanings.get(m.family_key+":"+m.revision)===meanings.get(f.family_key+":"+f.revision))))
    && sameMeaning(m.intended_meaning)===sameMeaning(definition));
  const wholeBase=Array.isArray(morphology.data.morphology_parts)&&morphology.data.morphology_parts.length===1;
  const baseFamilies=wholeBase?families.filter(f=>f.base_lemma===word.data.display_word.toLowerCase()&&sameMeaning(f.base_meaning)===sameMeaning(definition)):[];
  const choices=[...new Map([...candidates.map(m=>({family:families.find(f=>f.family_key===m.family_key)!,pos:m.word_part_of_speech,relationship:m.relationship_kind})),
    ...baseFamilies.map(f=>({family:f,pos:f.base_part_of_speech,relationship:"free_base"}))].map(c=>[c.family.family_key,c] as const)).values()];
  if(choices.length!==1)throw new Error("Choose the teaching family; existing approvals have multiple or missing meanings.");
  const choice=choices[0];
  if(!["noun","verb","adjective","adverb"].includes(choice.pos))throw new Error("Choose the existing teaching part of speech.");
  const set: DictionarySenseSet=current?.senseSet??{senses:[{id:"legacy-sense:"+wordId,definition,partOfSpeech:choice.pos,
    pronunciationId:"legacy-pronunciation:"+wordId,dictationSentence:sentences.data.dictation_sentence,
    dictationTargetTokenIndex:sentences.data.dictation_target_token_index}],pronunciations:[{id:"legacy-pronunciation:"+wordId,
      ipa:metadata.data.phoneme_hint??"",spokenSyllableCount:Number(metadata.data.syllables),stressPattern:metadata.data.stress_pattern??""}]};
  if(set.senses.length!==1||sameMeaning(set.senses[0].definition)!==sameMeaning(definition)||senseSetErrors(set).length)
    throw new Error("Existing meaning or pronunciation needs an explicit review; no legacy approval was substituted.");
  let offset=0;
  const parts=(morphology.data.morphology_parts as Partial<CanonicalPart>[]).map((raw,i):CanonicalPart=>{
    const sourceText=raw.sourceText??"",surfaceText=raw.surfaceText??sourceText;
    const part={...raw,id:raw.id??"part_"+(i+1),kind:raw.kind!,sourceText,surfaceText,
      gloss:raw.gloss||(wholeBase?choice.family.base_meaning:""),displayRange:raw.displayRange??{start:word.data!.display_word.indexOf(surfaceText,offset),end:word.data!.display_word.indexOf(surfaceText,offset)+surfaceText.length}};
    offset=part.displayRange.end;return part;
  });
  const defaultJoins=parts.slice(1).map((p,i)=>({afterPartId:parts[i].id,beforePartId:p.id,joinType:"none" as const}));
  const oldJoins=morphology.data.morphology_joins as typeof defaultJoins;
  const joins=oldJoins.length?oldJoins:defaultJoins;
  if(auditCanonicalMorphology({parts,joins,displayWord:word.data.display_word,linkedToFamily:true}).status!=="canonical")
    throw new Error("Existing approved parts cannot reproduce the spelling.");
  const transformations=standardiseTransformations(parts,morphology.data.morphology_transformations as Transformation[]);
  const base=parts.filter(p=>["base","root"].includes(p.kind)&&p.sourceText===choice.family.base_lemma);
  if(base.length!==1)throw new Error("The approved family does not identify one teaching component.");
  const source=JSON.stringify({operation:"Reuse existing approvals; no new editorial sign-off",metadata:metadata.data,morphology:{id:morphology.data.id,reviewed_by:morphology.data.reviewed_by,reviewed_at:morphology.data.reviewed_at},definitionId:definitions.data.id,dictationId:sentences.data.id,familyKey:choice.family.family_key,familyRevision:choice.family.revision});
  const analysis={senseId:set.senses[0].id,parts,joins,transformations,wordSum:generatedWordSum(parts,word.data.display_word),
    familyKey:choice.family.family_key,componentPartId:base[0].id,relationshipKind:choice.relationship,
    familyLinks:[{familyKey:choice.family.family_key,componentPartId:base[0].id,relationshipKind:choice.relationship}],requestedSkillKeys:[]};
  if(!persist)return {wordId,displayWord:word.data.display_word,sourceSenseReviewedAt:metadata.data.reviewed_at??"",
    senseSet:set,analyses:[analysis],legacyDictationId:sentences.data.id};
  const saved=await db.rpc("import_reviewed_teaching_dictionary_word",{p_request_id:randomUUID(),p_word_id:wordId,
    p_display_word:word.data.display_word,p_expected_reviewed_at:current?.sourceSenseReviewedAt??"",p_sense_set:set,
    p_analyses:[{senseId:set.senses[0].id,parts,joins,transformations,wordSum:generatedWordSum(parts,word.data.display_word),
      familyKey:choice.family.family_key,componentPartId:base[0].id,relationshipKind:choice.relationship,requestedSkillKeys:[]}],
    p_actor:actor,p_source_reference:source});
  if(saved.error)throw new Error("Could not carry forward the existing approved facts: "+saved.error.message);
  return (await loadReviewedMeaningBundles(db,[wordId]))[0];
}
