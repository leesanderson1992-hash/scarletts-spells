import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {loadWorkbookFamilyChoices,createWorkbookFamily,approvedWorkbookFamily,type WorkbookBaseChoice} from './workbook-family-resolution';
import {requirePluralReviewEnvironment} from './plural-staging-scope';
import {familyIdentityFeedback} from './family-identity-feedback';

export async function loadPluralFamilyChoices(db:SupabaseClient,base:string){
 const choices=await loadWorkbookFamilyChoices(db,base,true,null);
 requirePluralReviewEnvironment();
 const [word]=choices.baseWordId?await loadReviewedMeaningBundles(db,[choices.baseWordId]):[];
 for(const sense of word?.senseSet.senses??[]){
  const analysis=word!.analyses.find(a=>a.senseId===sense.id);
  if(sense.partOfSpeech==='noun'&&analysis&&analysis.parts.length>1&&analysis.parts.map(p=>p.surfaceText).join('')===base&&!choices.bases.some(b=>b.senseId===sense.id))
   choices.bases.push({wordId:word!.wordId,senseId:sense.id,partId:'',meaning:sense.definition,partOfSpeech:'noun',completeDerived:true} satisfies WorkbookBaseChoice);
 }
 return choices;
}
export async function createPluralWorkbookFamily(db:SupabaseClient,actor:string,base:string,senseId:string){
 const environment=requirePluralReviewEnvironment();
 const choices=await loadPluralFamilyChoices(db,base),choice=choices.bases.find(b=>b.senseId===senseId);
 if(!choice)throw Error('Choose the reviewed base meaning.');
 if(!(choice.partOfSpeech==='noun'&&choice.completeDerived))return createWorkbookFamily(db,actor,base,senseId,null);
 const saved=await db.rpc('review_plural_complete_noun_base_family',{p_word:choice.wordId,p_sense:senseId,p_existing_family:null,p_actor:actor,p_source:'Owner-approved complete noun base for regular plurals; preserve deeper canonical morphology',p_environment:environment});
 if(saved.error)throw Error(familyIdentityFeedback(saved.error.message)??'Could not save the reviewed complete noun family: '+saved.error.message);
 const family=await approvedWorkbookFamily(db,saved.data);if(!family)throw Error('Could not read the saved complete noun family.');return family;
}
