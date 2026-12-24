import {isEdWorkbookSkill} from "./ed-workbook-contract";
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import {loadReviewedMeaningBundles} from './multi-sense-export';

import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {approvedEdChoice,ED_APPROVAL_SKILLS} from './ed-approved-choice';
import {edCompleteBaseSpelling,edEligibleSenseIds,edCompatibleBaseSenseIds,edContextFunction,selectEdApprovedMeanings} from './ed-choice-inference';
import type {EdWorkbookChoice} from './ed-workbook-contract';

/** Read-only, bounded prefill. GET never creates an approval, binding or lesson choice. */
export async function prefillEdWorkbook(db:SupabaseClient,bundles:MultiSenseCsvBundle[],skill:string,requestedSenses:ReadonlyMap<string,string|null>=new Map()){
 if(!isEdWorkbookSkill(skill))throw Error('Choose an -ed lesson skill.');
 const environment=resolveAdleRouteActivationEnvironment(),ids=bundles.map(b=>b.wordId).filter(Boolean);
 const read=async<T>(query:PromiseLike<{data:T|null;error:{message:string}|null}>):Promise<T>=>{const r=await query;if(r.error||r.data===null)throw Error('Could not prefill approved -ed facts: '+(r.error?.message??'missing records'));return r.data;};
 const [bindings,choices,metadata]=ids.length?await Promise.all([
  read(db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,sense_id').eq('environment_key',environment).eq('micro_skill_key',skill).in('canonical_word_id',ids)),
  read(db.from('teaching_dictionary_ed_lesson_choices').select('*').eq('environment_key',environment).in('micro_skill_key',ED_APPROVAL_SKILLS).in('canonical_word_id',ids).order('reviewed_at',{ascending:false})),
  read(db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',ids).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false})),
 ]):[[],[],[]];
 const names=[...new Set(bundles.flatMap(b=>b.senseSet.senses.map(s=>edCompleteBaseSpelling(b,s.id)).filter((name):name is string=>!!name).map(name=>name.trim().toLowerCase())))];
 const savedBaseIds=[...new Set(choices.flatMap(c=>c.base_word_id?[c.base_word_id as string]:[]))];
 const baseRows=[];
 for(let offset=0;offset<names.length;offset+=75)baseRows.push(...await read(db.from('canonical_teaching_dictionary_words').select('id,display_word').in('normalised_word',names.slice(offset,offset+75)).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure')));
 if(savedBaseIds.length)baseRows.push(...await read(db.from('canonical_teaching_dictionary_words').select('id,display_word').in('id',savedBaseIds).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure')));
 const baseIds=[...new Set(baseRows.map(b=>b.id))],bases=await loadReviewedMeaningBundles(db,baseIds);
 const baseMetadata=baseIds.length?await read(db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',baseIds).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false})):[];
 const edFacts=new Map<string,EdWorkbookChoice>(),selectedSenseIds=new Map<string,readonly string[]>(),supportingWordKeys=new Set<string>(),supportSenses=new Map<string,Set<string>>(),reviewNotes=new Map<string,string>();
 for(const bundle of bundles){
  const divisions=metadata.find(m=>m.canonical_word_id===bundle.wordId)?.written_syllable_breakdown??'';
  const eligible=edEligibleSenseIds(bundle,skill,divisions),bound=bindings.filter(b=>b.canonical_word_id===bundle.wordId).map(b=>b.sense_id);
  const requested=requestedSenses.get(bundle.wordId);
  const selected=[...new Set(selectEdApprovedMeanings(eligible,bound,requested).map(id=>approvedEdChoice(bundle,skill,id,choices,true)?.senseId??id))];
  selectedSenseIds.set(bundle.wordId,selected);
  for(const sense of bundle.senseSet.senses){
   const saved=choices.find(c=>c.canonical_word_id===bundle.wordId&&c.micro_skill_key===skill&&c.sense_id===sense.id);
   const approved=approvedEdChoice(bundle,skill,sense.id,choices,true);
   const validSaved=approved?.senseId===sense.id?approved.choice:null;
   const fn=validSaved?.grammatical_function??edContextFunction(bundle,sense.id);
   const name=edCompleteBaseSpelling(bundle,sense.id);
   const base=validSaved?.base_word_id?bases.find(b=>b.wordId===validSaved.base_word_id):bases.find(b=>b.displayWord.toLowerCase()===name?.toLowerCase());
   const possible=base?edCompatibleBaseSenseIds(bundle,sense.id,base,baseMetadata.find(m=>m.canonical_word_id===base.wordId)?.written_syllable_breakdown??'',fn):[];
   const baseSense=validSaved?.base_word_id&&validSaved.base_sense_id&&base?.senseSet.senses.some(s=>s.id===validSaved.base_sense_id)?validSaved.base_sense_id:possible.length===1?possible[0]:null;
   // A stale explicit choice needs review, rather than silently replacing it with an inference.
   const needsDecision=!!saved&&!validSaved;
   if(selected.includes(sense.id)&&(needsDecision||!baseSense||!fn))reviewNotes.set(bundle.wordId,[needsDecision?'The meaning changed; review its saved lesson choices.':'',!baseSense?'Choose the complete teaching base and its exact approved meaning.':'',!fn?'Choose what -ed does in this sentence.':''].filter(Boolean).join(' '));
   edFacts.set(`${bundle.wordId}:${sense.id}`,{ed_teaching_base:!needsDecision&&base&&baseSense?base.displayWord:'',ed_base_sense:!needsDecision&&baseSense?baseSense:'',ed_grammatical_function:!needsDecision&&fn?fn:''});
   if(!needsDecision&&base&&baseSense&&selected.includes(sense.id)&&!ids.includes(base.wordId)){supportingWordKeys.add(base.wordId);const used=supportSenses.get(base.wordId)??new Set<string>();used.add(baseSense);supportSenses.set(base.wordId,used);}
  }
 }
 const supporting=bases.filter(b=>supportingWordKeys.has(b.wordId)).map(b=>{const senses=b.senseSet.senses.filter(s=>supportSenses.get(b.wordId)?.has(s.id));return{...b,senseSet:{senses,pronunciations:b.senseSet.pronunciations.filter(p=>senses.some(s=>s.pronunciationId===p.id))},analyses:b.analyses.filter(a=>senses.some(s=>s.id===a.senseId))};});
 return {edFacts,selectedSenseIds,supportingWordKeys,reviewNotes,bundles:[...bundles,...supporting]};
}
