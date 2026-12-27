import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {loadWorkbookFamilyChoices,createWorkbookFamily,approvedWorkbookFamily,type WorkbookBaseChoice} from './workbook-family-resolution';
import {ingReviewEnvironment} from './ing-staging-scope';

export async function loadPluralFamilyChoices(db:SupabaseClient,base:string){
 const choices=await loadWorkbookFamilyChoices(db,base,true,null);
 if(ingReviewEnvironment()!=='staging')return choices;
 const [word]=choices.baseWordId?await loadReviewedMeaningBundles(db,[choices.baseWordId]):[];
 for(const sense of word?.senseSet.senses??[]){
  const analysis=word!.analyses.find(a=>a.senseId===sense.id);
  if(sense.partOfSpeech==='noun'&&analysis&&analysis.parts.length>1&&analysis.parts.map(p=>p.surfaceText).join('')===base&&!choices.bases.some(b=>b.senseId===sense.id))
   choices.bases.push({wordId:word!.wordId,senseId:sense.id,partId:'',meaning:sense.definition,partOfSpeech:'noun',completeDerived:true} satisfies WorkbookBaseChoice);
 }
 return choices;
}
export async function createPluralWorkbookFamily(db:SupabaseClient,actor:string,base:string,senseId:string){
 if(ingReviewEnvironment()!=='staging')throw Error('Plural family review is available only on staging.');
 const choices=await loadPluralFamilyChoices(db,base),choice=choices.bases.find(b=>b.senseId===senseId);
 if(!choice)throw Error('Choose the reviewed base meaning.');
 if(!(choice.partOfSpeech==='noun'&&choice.completeDerived))return createWorkbookFamily(db,actor,base,senseId,null);
 const existing=await db.from('teaching_dictionary_families_with_current_meaning').select('family_key').eq('canonical_base_word_id',choice.wordId).eq('canonical_base_sense_id',senseId).eq('is_current_family',true).eq('review_status','approved');
 if(existing.error||existing.data.length>1)throw Error('Choose the exact reviewed complete noun family.');
 const saved=await db.rpc('review_plural_complete_noun_base_family',{p_word:choice.wordId,p_sense:senseId,p_existing_family:existing.data[0]?.family_key??null,p_actor:actor,p_source:'Owner-approved complete noun base for regular plurals; preserve deeper canonical morphology',p_environment:'staging'});
 if(saved.error)throw Error('Could not save the reviewed complete noun family: '+saved.error.message);
 const family=await approvedWorkbookFamily(db,saved.data);if(!family)throw Error('Could not read the saved complete noun family.');return family;
}
