import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import type {PluralWorkbookChoice} from './plural-workbook-contract';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {edCanonicalFacts} from './ed-overview-recipe';
import {ingReviewEnvironment} from './ing-staging-scope';

export async function savePluralChoice(db:SupabaseClient,actor:string,bundle:MultiSenseCsvBundle,senseId:string,choice:PluralWorkbookChoice|undefined){
 if(ingReviewEnvironment()!=='staging')throw Error('Regular plural review is available only on staging.');
 if(!choice||!['Yes','No'].includes(choice.plural_singular_sort??''))throw Error('Review the complete singular base and whether it can be used as a counting example.');
 if(choice.plural_meaning_activity!=='match_only')throw Error('This regular -s lesson uses singular-to-plural Match. Choose Meaning Match for this activity plan.');
 const sense=bundle.senseSet.senses.find(s=>s.id===senseId);
 if(sense?.partOfSpeech!=='noun')throw Error('Choose the reviewed plural noun meaning.');
 const lookup=await db.from('canonical_teaching_dictionary_words').select('id').eq('normalised_word',choice.plural_teaching_base.toLocaleLowerCase('en-GB')).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure').maybeSingle();
 if(lookup.error||!lookup.data)throw Error('Save the complete singular base in the Dictionary first.');
 const [base]=await loadReviewedMeaningBundles(db,[lookup.data.id]);
 const senses=base?.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&(!choice.plural_base_sense||s.id===choice.plural_base_sense))??[];
 if(!base||senses.length!==1)throw Error('Choose the exact approved singular noun meaning.');
 const analysis=bundle.analyses.find(a=>a.senseId===senseId),baseAnalysis=base.analyses.find(a=>a.senseId===senses[0].id);
 const links=(a:typeof analysis)=>a?.familyLinks?.length?a.familyLinks.map(l=>l.familyKey):a?.familyKey?[a.familyKey]:[];
 const families=[...new Set(links(analysis).filter(key=>links(baseAnalysis).includes(key)))];
 if(families.length!==1)throw Error('Resolve the shared selected-sense family memberships without changing the complete teaching base.');
 const metadata=await db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',[bundle.wordId,base.wordId]).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false});
 if(metadata.error)throw Error('Could not read the approved spoken divisions.');
 const facts=edCanonicalFacts(bundle,senseId,metadata.data.find(m=>m.canonical_word_id===bundle.wordId)?.written_syllable_breakdown??''),baseFacts=edCanonicalFacts(base,senses[0].id,metadata.data.find(m=>m.canonical_word_id===base.wordId)?.written_syllable_breakdown??'');
 if(!facts||!baseFacts)throw Error('Complete the selected meaning, pronunciation, parts, spoken divisions and sentence for the plural and its complete singular base.');
 const result=await db.rpc('save_reviewed_plural_s_choice',{p_word:bundle.wordId,p_sense:senseId,p_word_revision:bundle.sourceSenseReviewedAt,p_base:base.wordId,p_base_sense:senses[0].id,p_base_revision:base.sourceSenseReviewedAt,p_family:families[0],p_word_facts:facts,p_base_facts:baseFacts,p_meaning_activity:choice.plural_meaning_activity,p_singular_sort:choice.plural_singular_sort==='Yes',p_environment:'staging',p_actor:actor,p_source:'Owner-approved regular plural native workbook'});
 if(result.error)throw Error('Could not save the reviewed singular/plural connection: '+result.error.message);
 return result.data as string;
}
