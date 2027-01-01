import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadIrregularPastPool} from './irregular-past-reviewed-pool';
import {loadIrregularPastRelease} from '@/lib/adle/irregular-past/readiness-loader';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {IRREGULAR_PAST_ROUTE,IRREGULAR_PAST_SKILL} from '@/lib/adle/irregular-past/contracts';
import {semanticJson} from '@/lib/adle/inflection/semantic-json';
import {loadReviewedMeaningBundles,prefillReviewWorkbookMeanings} from './multi-sense-export';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import {prefillReviewWorkbookFacts} from './review-workbook-facts';
import type {IrregularPastChoice} from './irregular-past-workbook';
export async function loadIrregularPastBulkReview(db:SupabaseClient,includeBundles=false){
 const environment=resolveAdleRouteActivationEnvironment();if(!environment)throw Error('Choose a configured lesson environment.');
 const [review,active]=await Promise.all([loadIrregularPastPool(db),loadIrregularPastRelease({client:db,environmentKey:environment})]);
 const eligible=new Set([...review.words.map(w=>w.canonicalWordId),...review.blocked.map(w=>w.wordId)]),published=(active?.words??[]).filter(w=>eligible.has(w.canonicalWordId));
 const current=published.map(w=>({canonicalWordId:w.canonicalWordId,word:w.word,base:w.base,meaning:w.facts.meaning,dictationSentence:w.facts.dictationSentence,senseId:w.senseId,pronunciationIpa:w.facts.pronunciation.ipa}));
 const rows=[...review.blocked.map(w=>({id:w.wordId,word:w.word,note:w.reason,href:`/admin/teaching-dictionary/${w.wordId}#td-overview`})),...review.words.filter(w=>!published.some(p=>p.canonicalWordId===w.canonicalWordId&&semanticJson(p)===semanticJson(w))).map(w=>({id:w.canonicalWordId,word:w.word,note:'Reviewed facts and choices are ready to publish.',href:`/admin/teaching-dictionary/${w.canonicalWordId}#td-overview`}))].sort((a,b)=>a.word.localeCompare(b.word,'en-GB'));
 return {skill:IRREGULAR_PAST_SKILL,routeId:IRREGULAR_PAST_ROUTE,title:'Irregular past partners',current,rows,bundles:includeBundles?await loadReviewedMeaningBundles(db,rows.map(r=>r.id)):[]};
}
/** GET is read-only. Reuse reviewed grammatical relations and choices; a
 * spelling alone cannot invent the correct irregular partner or memory group. */
export async function irregularPastWorkbookData(db:SupabaseClient,ids:string[]){
 const environment=resolveAdleRouteActivationEnvironment();
 const reviewed=await loadReviewedMeaningBundles(db,ids),missing=ids.filter(id=>!reviewed.some(b=>b.wordId===id));
 const legacy=missing.length?await db.from('canonical_teaching_dictionary_words').select('id,display_word').in('id',missing).eq('dialect_code','en-GB').eq('row_status','active'):{data:[],error:null};if(legacy.error)throw Error('Could not load existing Dictionary spellings for the workbook.');
 const notes=new Map<string,string>();
 const shells:MultiSenseCsvBundle[]=legacy.data.map(w=>({wordId:w.id,displayWord:w.display_word,sourceSenseReviewedAt:'',analyses:[],senseSet:{pronunciations:[],senses:[{id:'review',definition:'',partOfSpeech:'',pronunciationId:null}]}}));
 // A legacy approval date is not a structured sense-set revision. Preserve the
 // old approval in its source storage; hydrate only recoverable visible facts.
 const prepared=await prefillReviewWorkbookMeanings(db,[...reviewed,...shells],notes),facts=await prefillReviewWorkbookFacts(db,prepared,IRREGULAR_PAST_SKILL),bundles=facts.bundles;
 const relations=ids.length?await db.from('teaching_dictionary_verb_form_versions').select('*').eq('grammatical_form','simple_past').in('canonical_word_id',ids).order('reviewed_at',{ascending:false}):{data:[],error:null};if(relations.error)throw Error('Could not prefill approved verb-form relationships.');
 const choices=relations.data.length?await db.from('teaching_dictionary_irregular_past_choices').select('*').eq('environment_key',environment).in('relationship_id',relations.data.map(r=>r.id)).order('reviewed_at',{ascending:false}):{data:[],error:null};if(choices.error)throw Error('Could not prefill reviewed past choices.');
 const bindings=ids.length?await db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,sense_id').eq('environment_key',environment).eq('micro_skill_key',IRREGULAR_PAST_SKILL).in('canonical_word_id',ids):{data:[],error:null};if(bindings.error)throw Error('Could not prefill selected past meanings.');
 const pastFacts=new Map<string,IrregularPastChoice>(),selectedSenseIds=new Map<string,readonly string[]>(),preservedSenseKeys=new Set<string>();
 for(const b of bundles){const bound=bindings.data.filter(r=>r.canonical_word_id===b.wordId).map(r=>r.sense_id),eligible=b.senseSet.senses.filter(s=>s.partOfSpeech==='verb'&&b.analyses.some(a=>a.senseId===s.id));selectedSenseIds.set(b.wordId,bound.length?bound:eligible.length===1?[eligible[0].id]:[]);
  for(const sense of b.senseSet.senses){const choice=choices.data.find(c=>relations.data.some(r=>r.id===c.relationship_id&&r.canonical_word_id===b.wordId&&r.sense_id===sense.id)),relation=relations.data.find(r=>r.id===choice?.relationship_id);
   pastFacts.set(`${b.wordId}:${sense.id}`,{past_base:relation?.base_facts?.parts?.length?facts.bundles.find(x=>x.wordId===relation.base_word_id)?.displayWord??'':'',past_base_sense:relation?.base_sense_id??'',past_base_family:relation?.family_key??'',past_pattern:choice?.pattern??'',past_subject:choice?.subject_context??'',past_build_mode:choice?.build_mode??'',past_family_action:'Reuse approved family'});
   if(!b.analyses.some(a=>a.senseId===sense.id)&&!selectedSenseIds.get(b.wordId)?.includes(sense.id))preservedSenseKeys.add(`${b.wordId}:${sense.id}`);
  }
 }
 const baseIds=[...new Set(relations.data.map(r=>r.base_word_id))],bases=baseIds.length?await db.from('canonical_teaching_dictionary_words').select('id,display_word').in('id',baseIds):{data:[],error:null};if(bases.error)throw Error('Could not prefill complete verb bases.');
 for(const b of bundles)for(const s of b.senseSet.senses){const c=pastFacts.get(`${b.wordId}:${s.id}`)!,relation=relations.data.find(r=>r.canonical_word_id===b.wordId&&r.sense_id===s.id&&r.base_sense_id===c.past_base_sense);if(relation)c.past_base=bases.data.find(r=>r.id===relation.base_word_id)?.display_word??'';}
 return {...facts,pastFacts,selectedSenseIds,preservedSenseKeys,notes,families:facts.families};
}
