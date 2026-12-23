import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import {parsedPastChoice,type IrregularPastChoice} from './irregular-past-workbook';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
export async function saveIrregularPastChoice(db:SupabaseClient,actor:string,bundle:MultiSenseCsvBundle,senseId:string,entered:IrregularPastChoice|undefined){
 if(!entered)throw Error('Review the irregular past lesson choices.');
 const c=parsedPastChoice(entered);
 const lookup=await db.from('canonical_teaching_dictionary_words').select('id').eq('normalised_word',c.base).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure').maybeSingle();
 if(lookup.error||!lookup.data)throw Error('Save the reviewed complete verb base first.');
 const [base]=await loadReviewedMeaningBundles(db,[lookup.data.id]);
 const senses=base?.senseSet.senses.filter(s=>s.partOfSpeech==='verb'&&(!c.baseSenseId||s.id===c.baseSenseId))??[];
 if(!base||senses.length!==1)throw Error('Choose the exact approved base meaning.');
 const families=await db.from('teaching_dictionary_families_with_current_meaning').select('family_key,canonical_base_sense_id').eq('is_current_family',true).eq('review_status','approved').eq('canonical_base_word_id',base.wordId);
 if(families.error)throw Error('Could not read the reviewed verb base family.');
 const suitable=families.data.filter(f=>!f.canonical_base_sense_id||f.canonical_base_sense_id===senses[0].id);
 const matching=entered.past_base_family?suitable.filter(f=>f.family_key===entered.past_base_family):suitable;
 if(matching.length!==1)throw Error('Resolve the approved verb base family before saving this lesson connection.');
 const saved=await db.rpc('save_reviewed_irregular_past_choice',{p_word:bundle.wordId,p_sense:senseId,p_word_revision:bundle.sourceSenseReviewedAt,p_base:base.wordId,p_base_sense:senses[0].id,p_base_revision:base.sourceSenseReviewedAt,p_family:matching[0].family_key,p_pattern:c.pattern,p_subject:c.subject,p_build:c.buildMode,p_environment:resolveAdleRouteActivationEnvironment(),p_actor:actor,p_source:'Owner-approved irregular past native workbook'});
 if(saved.error)throw Error('Could not save the reviewed past-form connection: '+saved.error.message);
 return saved.data as string;
}
