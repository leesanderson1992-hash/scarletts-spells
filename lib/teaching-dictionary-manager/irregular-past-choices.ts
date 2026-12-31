import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import {matchingPastFamilyKeys,parsedPastChoice,type IrregularPastChoice} from './irregular-past-workbook';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {approvedWorkbookFamily} from './workbook-family-resolution';
export async function saveIrregularPastChoice(db:SupabaseClient,actor:string,bundle:MultiSenseCsvBundle,senseId:string,entered:IrregularPastChoice|undefined){
 if(!entered)throw Error('Review the irregular past lesson choices.');
 const c=parsedPastChoice(entered);
 const lookup=await db.from('canonical_teaching_dictionary_words').select('id').eq('normalised_word',c.base).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure').maybeSingle();
 if(lookup.error||!lookup.data)throw Error('Save the reviewed complete verb base first.');
 const [base]=await loadReviewedMeaningBundles(db,[lookup.data.id]);
 const senses=base?.senseSet.senses.filter(s=>s.partOfSpeech==='verb'&&(!c.baseSenseId||s.id===c.baseSenseId))??[];
 if(!base||senses.length!==1)throw Error('Choose the exact approved base meaning.');
 const families=await db.from('teaching_dictionary_families_with_current_meaning').select('family_key,revision,canonical_base_sense_id').eq('is_current_family',true).eq('review_status','approved').eq('canonical_base_word_id',base.wordId).eq('base_part_of_speech','verb');
 if(families.error)throw Error('Could not read the reviewed verb base family.');
 // A family can already contain another explicitly reviewed base usage.
 // Reuse that exact selected-sense membership, never a same-spelling guess.
 const analysis=base.analyses.find(a=>a.senseId===senses[0].id);
 const approvedMemberships=(analysis?.familyLinks??[]).filter(link=>link.relationshipKind==='free_base'&&analysis!.parts.some(p=>p.id===link.componentPartId&&p.kind==='base'&&p.sourceText===c.base&&p.surfaceText===c.base)).map(link=>link.familyKey);
 const retained=entered.past_base_family?await approvedWorkbookFamily(db,entered.past_base_family):null;
 if(entered.past_base_family&&!retained)throw Error('Review the retained family for this older workbook key.');
 const matching=matchingPastFamilyKeys(families.data,senses[0].id,retained?.key??'',approvedMemberships);
 if(matching.length!==1)throw Error('Resolve the approved verb base family before saving this lesson connection.');
 const saved=await db.rpc('save_reviewed_irregular_past_choice',{p_word:bundle.wordId,p_sense:senseId,p_word_revision:bundle.sourceSenseReviewedAt,p_base:base.wordId,p_base_sense:senses[0].id,p_base_revision:base.sourceSenseReviewedAt,p_family:matching[0],p_pattern:c.pattern,p_subject:c.subject,p_build:c.buildMode,p_environment:resolveAdleRouteActivationEnvironment(),p_actor:actor,p_source:'Owner-approved irregular past native workbook'});
 if(saved.error)throw Error('Could not save the reviewed past-form connection: '+saved.error.message);
 return saved.data as string;
}
