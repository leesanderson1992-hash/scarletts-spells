import {isEdEndingSkill} from "@/lib/adle/ing/contracts";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { IngDictionaryWordV1 } from "@/lib/adle/ing/contracts";
import type { DegreeWord } from "@/lib/adle/inflection/contracts";
import { auditCanonicalMorphology } from "./canonical-morphology";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import { parseSyllableBreakdown } from "./authoring";
import { ingPredecessorMatches } from "@/lib/adle/ing/complete-base";

type Facts = NonNullable<DegreeWord["facts"]>;
/** No fallback to a copied lesson definition or inferred lexical analysis. */
export function ingCanonicalFacts(bundle: MultiSenseCsvBundle | undefined, senseId: string | undefined, divisions: string): Facts | null {
  const sense=bundle?.senseSet.senses.find(s=>s.id===senseId), analysis=bundle?.analyses.find(a=>a.senseId===senseId);
  const pronunciation=bundle?.senseSet.pronunciations.find(p=>p.id===sense?.pronunciationId);
  if(!bundle || !sense || !analysis || sense.partOfSpeech!=="verb" || !pronunciation?.ipa || !pronunciation.stressPattern
    || parseSyllableBreakdown(bundle.displayWord,divisions)?.length!==pronunciation.spokenSyllableCount
    || pronunciation.stressPattern.split("-").length!==pronunciation.spokenSyllableCount
    || auditCanonicalMorphology({displayWord:bundle.displayWord,parts:analysis.parts,joins:analysis.joins,linkedToFamily:true}).status!=="canonical")return null;
  return {senseId:sense.id,meaning:sense.definition,pronunciation,spokenDivisions:divisions,parts:analysis.parts,joins:analysis.joins,
    transformations:analysis.transformations,wordSum:analysis.wordSum,dictationSentence:sense.dictationSentence??"",dictationTargetTokenIndex:sense.dictationTargetTokenIndex??0};
}

/** Bounded by the requested lesson words and their complete bases. */
export async function attachIngCanonicalFacts(db: SupabaseClient, words: readonly IngDictionaryWordV1[]) {
  if(words.length&&words.every(w=>isEdEndingSkill(w.microSkillKey)&&w.facts&&w.baseFacts))return {words:[...words],blocked:[]};
  if(!words.length)return {words:[] as IngDictionaryWordV1[],blocked:[] as {wordId:string;reason:string}[]};
  const bases=await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .in("normalised_word",[...new Set(words.map(w=>w.base))]).eq("dialect_code","en-GB").eq("row_status","active").eq("review_status","approved_for_first_exposure");
  if(bases.error)throw Error("Could not read approved -ing bases.");
  const ids=[...new Set([...words.map(w=>w.canonicalWordId),...bases.data.map(b=>b.id)])];
  const [bundles,meta,families]=await Promise.all([loadReviewedMeaningBundles(db,ids),db.from("canonical_teaching_dictionary_word_metadata")
    .select("canonical_word_id,written_syllable_breakdown").in("canonical_word_id",ids).eq("row_status","active")
    .eq("review_status","approved_for_first_exposure").order("created_at",{ascending:false}),
    db.from("teaching_dictionary_families_with_current_meaning").select("canonical_base_word_id,canonical_base_sense_id,base_meaning")
      .eq("is_current_family",true).eq("review_status","approved").in("base_lemma",[...new Set(words.map(w=>w.base))])]);
  if(meta.error||families.error)throw Error("Could not read approved -ing spoken divisions or base families.");
  const divisions=(id:string)=>meta.data.find(m=>m.canonical_word_id===id)?.written_syllable_breakdown??"";
  const ready:IngDictionaryWordV1[]=[],blocked:{wordId:string;reason:string}[]=[];
  for(const word of words){const bundle=bundles.find(b=>b.wordId===word.canonicalWordId),analysis=bundle?.analyses.find(a=>a.senseId===word.senseId);
    const basePart=analysis?.parts.find(p=>p.kind==="base"&&p.sourceText===word.base);
    const base=bundles.find(b=>b.displayWord===word.base),matching=base?.senseSet.senses.filter(s=>s.partOfSpeech==="verb"&&(basePart ? s.definition===basePart.gloss : analysis && base.analyses.some(a=>a.senseId===s.id&&ingPredecessorMatches(analysis.parts,{meaning:s.definition,parts:a.parts}))))??[];
    const facts=ingCanonicalFacts(bundle,word.senseId,divisions(word.canonicalWordId));
    const baseFacts=matching.length===1?ingCanonicalFacts(base,matching[0].id,divisions(base!.wordId)):null;
    if(["D4_INF_ING_ENDINGS_IE_TO_Y","D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT"].includes(word.microSkillKey) && baseFacts && !families.data.some(f=>f.canonical_base_word_id===base!.wordId&&f.canonical_base_sense_id===baseFacts.senseId&&f.base_meaning===baseFacts.meaning)){
      blocked.push({wordId:word.canonicalWordId,reason:"Resolve the approved complete verb base's exact sense-linked family."});continue;
    }
    if(!facts||!baseFacts){blocked.push({wordId:word.canonicalWordId,reason:!facts?"Review the selected word's canonical pronunciation, parts and spoken divisions.":"Review the complete verb base's exact approved meaning, pronunciation, parts and spoken divisions."});continue;}
    ready.push({...word,facts,baseFacts});
  }
  return {words:ready,blocked};
}
