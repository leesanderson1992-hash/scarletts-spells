import {pluralDefinition,type PluralSkill} from '@/lib/adle/plurals/definition';
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import type {PluralWorkbookChoice} from './plural-workbook-contract';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {loadStagingIrregularPluralLinks} from './staging-irregular-plural-links';
import {edCanonicalFacts} from './ed-overview-recipe';
import {pluralNativeWorkbookEnabled,requirePluralReviewEnvironment} from './plural-staging-scope';

export async function savePluralChoice(db:SupabaseClient,actor:string,bundle:MultiSenseCsvBundle,senseId:string,choice:PluralWorkbookChoice|undefined,skill:PluralSkill='D4_INF_PLURALS_S'){
 if(!pluralNativeWorkbookEnabled(skill))throw Error('Plural native choices are not enabled in this environment.');
 const config=pluralDefinition(skill);
 const environment=requirePluralReviewEnvironment();
 if(!choice||!['Yes','No'].includes(choice.plural_singular_sort??''))throw Error('Review the complete singular base and whether it can be used as a counting example.');
 if(skill==='D4_INF_PLURALS_VES'&&!['Yes','No'].includes(choice.plural_accept_s_variant??''))throw Error('Review whether the singular-plus-s alternative is accepted.');
 if(choice.plural_meaning_activity!=='match_only')throw Error('This plural lesson uses singular-to-plural Match. Choose Meaning Match for this activity plan.');
 const sense=bundle.senseSet.senses.find(s=>s.id===senseId);
 if(sense?.partOfSpeech!=='noun')throw Error('Choose the reviewed plural noun meaning.');
 const lookup=await db.from('canonical_teaching_dictionary_words').select('id').eq('normalised_word',choice.plural_teaching_base.toLocaleLowerCase('en-GB')).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure').maybeSingle();
 if(lookup.error||!lookup.data)throw Error('Save the complete singular base in the Dictionary first.');
 const [base]=await loadReviewedMeaningBundles(db,[lookup.data.id]);
 const senses=base?.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&(!choice.plural_base_sense||s.id===choice.plural_base_sense))??[];
 if(!base||senses.length!==1)throw Error('Choose the exact approved singular noun meaning.');
 const analysis=bundle.analyses.find(a=>a.senseId===senseId),baseAnalysis=base.analyses.find(a=>a.senseId===senses[0].id);
 const links=(a:typeof analysis)=>a?.familyLinks?.length?a.familyLinks.map(l=>l.familyKey):a?.familyKey?[a.familyKey]:[];
 const anchors=await db.from('teaching_dictionary_families_with_current_meaning').select('family_key').eq('canonical_base_word_id',base.wordId).eq('canonical_base_sense_id',senses[0].id).eq('is_current_family',true).eq('review_status','approved');
 if(anchors.error)throw Error('Could not read the complete noun family anchors.');
 const baseFamilies=new Set([...links(baseAnalysis),...anchors.data.map(a=>a.family_key)]);
 let families=[...new Set(links(analysis).filter(key=>baseFamilies.has(key)))];
 if((skill==='D4_INF_PLURALS_IES'||skill==='D4_INF_PLURALS_VES')&&families.length>1){const part=[...(analysis?.parts??[])].reverse().find(p=>['base','root'].includes(p.kind)&&(analysis?.familyLinks??[]).some(l=>l.componentPartId===p.id&&families.includes(l.familyKey)));const anchors=(analysis?.familyLinks??[]).filter(l=>l.componentPartId===part?.id&&families.includes(l.familyKey));if(anchors.length===1)families=[anchors[0].familyKey];}
 if(families.length===0&&config.ending==='irregular'){
  const saved=await loadStagingIrregularPluralLinks(db,[bundle.wordId],skill);
  families=[...new Set(saved.filter(link=>link.sense_id===senseId&&link.base_id===base.wordId&&link.base_sense_id===senses[0].id).map(link=>link.family_key))];
 }
 if(families.length!==1)throw Error('Resolve the shared selected-sense family memberships without changing the complete teaching base.');
 const metadata=await db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',[bundle.wordId,base.wordId]).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false});
 if(metadata.error)throw Error('Could not read the approved spoken divisions.');
 const facts=edCanonicalFacts(bundle,senseId,metadata.data.find(m=>m.canonical_word_id===bundle.wordId)?.written_syllable_breakdown??''),baseFacts=edCanonicalFacts(base,senses[0].id,metadata.data.find(m=>m.canonical_word_id===base.wordId)?.written_syllable_breakdown??'');
 if(!facts||!baseFacts)throw Error('Complete the selected meaning, pronunciation, parts, spoken divisions and sentence for the plural and its complete singular base.');
 if(config.ending==='irregular'){
  const sentence=choice.plural_context_sentence??'',index=Number(choice.plural_context_target_position)-1;
  const result=await db.rpc('save_reviewed_plural_irregular_choice',{p_word:bundle.wordId,p_sense:senseId,p_word_revision:bundle.sourceSenseReviewedAt,p_base:base.wordId,p_base_sense:senses[0].id,p_base_revision:base.sourceSenseReviewedAt,p_family:families[0],p_word_facts:facts,p_base_facts:baseFacts,p_meaning_activity:choice.plural_meaning_activity,p_singular_sort:choice.plural_singular_sort==='Yes',p_environment:environment,p_actor:actor,p_source:'Owner-approved irregular-plural native workbook',p_number_use:choice.plural_number_use,p_context_sentence:sentence,p_context_position:index,p_regular_variant:choice.plural_regular_variant,p_accept_regular_variant:choice.plural_accept_regular_variant==='Yes'});
  if(result.error)throw Error('Could not save reviewed irregular noun grammar: '+result.error.message);return result.data as string;
 }
 const result=await db.rpc(`save_reviewed_plural_${config.ending}_choice`,{p_word:bundle.wordId,p_sense:senseId,p_word_revision:bundle.sourceSenseReviewedAt,p_base:base.wordId,p_base_sense:senses[0].id,p_base_revision:base.sourceSenseReviewedAt,p_family:families[0],p_word_facts:facts,p_base_facts:baseFacts,p_meaning_activity:choice.plural_meaning_activity,p_singular_sort:choice.plural_singular_sort==='Yes',p_environment:environment,p_actor:actor,p_source:'Owner-approved plural native workbook',...(skill==='D4_INF_PLURALS_VES'?{p_accept_s_variant:choice.plural_accept_s_variant==='Yes'}:{})});
 if(result.error)throw Error('Could not save the reviewed singular/plural connection: '+result.error.message);
 return result.data as string;
}
