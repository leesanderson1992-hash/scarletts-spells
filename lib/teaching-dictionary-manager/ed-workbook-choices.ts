import {isEdWorkbookSkill,type EdWorkbookSkill} from "./ed-workbook-contract";
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {edFunctionFromContext} from './ed-overview-recipe';
import {type EdFunction} from '@/lib/adle/ed-sounds/contracts';
import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {ED_FUNCTION_LABELS,type EdWorkbookChoice} from './ed-workbook-contract';
import {prefillEdWorkbook} from './ed-workbook-prefill';
export async function saveEdWorkbookChoice(db:SupabaseClient,actor:string,bundle:MultiSenseCsvBundle,skill:EdWorkbookSkill,senseId:string,choice:EdWorkbookChoice){
 if(!isEdWorkbookSkill(skill))throw Error('Choose an -ed lesson skill.');
 const sense=bundle.senseSet.senses.find(s=>s.id===senseId);if(!sense)throw Error('The selected meaning is unavailable.');
 const prefilled=(await prefillEdWorkbook(db,[bundle],skill,new Map([[bundle.wordId,senseId]]))).edFacts.get(`${bundle.wordId}:${senseId}`);
 choice={ed_teaching_base:choice.ed_teaching_base.trim()||prefilled?.ed_teaching_base||'',ed_base_sense:choice.ed_base_sense.trim()||(!choice.ed_teaching_base.trim()||choice.ed_teaching_base.trim().toLowerCase()===prefilled?.ed_teaching_base.toLowerCase()?prefilled?.ed_base_sense??'':''),ed_grammatical_function:choice.ed_grammatical_function.trim()||prefilled?.ed_grammatical_function||'Use canonical context'};
 const entered=Object.entries(ED_FUNCTION_LABELS).find(([,label])=>label===choice.ed_grammatical_function)?.[0]??choice.ed_grammatical_function;
 const fn=entered&&entered!=='Use canonical context'?entered:edFunctionFromContext(sense.partOfSpeech,sense.dictationSentence??'',sense.dictationTargetTokenIndex??-1);
 if(!fn||!['past_tense','past_participle','adjective'].includes(fn))throw Error('Review what -ed does in this sentence.');
 if((sense.partOfSpeech==='adjective')!==(fn==='adjective'))throw Error('The grammar decision conflicts with the selected word type.');
 let baseWordId:string|null=null,baseSenseId:string|null=null;
 if(!choice.ed_teaching_base.trim())throw Error('Choose the complete teaching base and its approved meaning; the existing facts could not resolve it unambiguously.');
 if(choice.ed_teaching_base.trim()){
  const r=await db.from('canonical_teaching_dictionary_words').select('id').eq('normalised_word',choice.ed_teaching_base.trim().toLowerCase()).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure').maybeSingle();if(r.error||!r.data)throw Error('Approve the complete teaching base in this upload first.');
  const [base]=await loadReviewedMeaningBundles(db,[r.data.id]);const senses=base?.senseSet.senses.filter(s=>choice.ed_base_sense?s.id===choice.ed_base_sense:['verb','adjective'].includes(s.partOfSpeech))??[];if(senses.length!==1)throw Error('Choose the complete base’s exact approved meaning.');
  baseWordId=r.data.id;baseSenseId=senses[0].id;
 }
 const value={environment_key:resolveAdleRouteActivationEnvironment(),canonical_word_id:bundle.wordId,micro_skill_key:skill,sense_id:senseId,sense_fingerprint:fingerprintSnapshotValue(sense),base_word_id:baseWordId,base_sense_id:baseSenseId,grammatical_function:fn as EdFunction,reviewed_by:actor};
 const result=await db.from('teaching_dictionary_ed_lesson_choices').upsert({...value,source_fingerprint:fingerprintSnapshotValue(value)},{onConflict:'source_fingerprint',ignoreDuplicates:true});if(result.error)throw Error('Could not save the -ed lesson choices: '+result.error.message);
}
