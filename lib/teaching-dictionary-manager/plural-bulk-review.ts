import {pluralDefinition,type PluralSkill} from '@/lib/adle/plurals/definition';
import {requirePluralReviewEnvironment} from './plural-staging-scope';
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadSavedIrregularPluralLinks,savedPluralLinkLabel} from './saved-irregular-plural-links';
import {loadPluralPool} from './plural-reviewed-pool';
import {loadPluralRelease} from '@/lib/adle/plurals/readiness-loader';
import {PLURAL_S_SKILL,type PluralWord} from '@/lib/adle/plurals/contracts';
import {semanticJson} from '@/lib/adle/inflection/semantic-json';
import {loadReviewedMeaningBundles,prefillReviewWorkbookMeanings} from './multi-sense-export';
import {prefillReviewWorkbookFacts} from './review-workbook-facts';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import type {PluralWorkbookChoice} from './plural-workbook-contract';

export async function loadPluralBulkReview(db:SupabaseClient,includeBundles=false,skill:PluralSkill=PLURAL_S_SKILL){
 const config=pluralDefinition(skill);
 const environment=requirePluralReviewEnvironment();
 const [review,active]=await Promise.all([loadPluralPool(db,skill),loadPluralRelease({client:db,environmentKey:environment,microSkillKey:skill})]);
 const eligible=new Set([...review.words.map(w=>w.canonicalWordId),...review.blocked.map(w=>w.wordId)]);
 const published=(active?.words??[]).filter(w=>eligible.has(w.canonicalWordId));
 const current=published.map(w=>({canonicalWordId:w.canonicalWordId,word:w.word,base:w.base,meaning:w.facts.meaning,dictationSentence:w.facts.dictationSentence,senseId:w.senseId,pronunciationIpa:w.facts.pronunciation.ipa}));
 const rows=[...review.blocked.map(w=>({id:w.wordId,word:w.word,note:w.reason,href:`/admin/teaching-dictionary/${w.wordId}#td-overview`})),
  ...review.words.filter(w=>!published.some(p=>p.canonicalWordId===w.canonicalWordId&&semanticJson(p)===semanticJson(w))).map(w=>({id:w.canonicalWordId,word:w.word,note:'Reviewed facts and choices are ready to publish.',href:`/admin/teaching-dictionary/${w.canonicalWordId}#td-overview`}))].sort((a,b)=>a.word.localeCompare(b.word,'en-GB'));
 return {skill,routeId:config.route,title:config.label,current,rows,bundles:includeBundles?await loadReviewedMeaningBundles(db,rows.map(r=>r.id)):[]};
}
export async function pluralWorkbookData(db:SupabaseClient,ids:string[],published?:readonly PluralWord[],skill:PluralSkill=PLURAL_S_SKILL){
 const config=pluralDefinition(skill);
 const environment=requirePluralReviewEnvironment();
 const reviewed=await loadReviewedMeaningBundles(db,ids),missing=ids.filter(id=>!reviewed.some(b=>b.wordId===id));
 const legacy=missing.length?await db.from('canonical_teaching_dictionary_words').select('id,display_word').in('id',missing).eq('dialect_code','en-GB').eq('row_status','active'):{data:[],error:null};
 if(legacy.error)throw Error('Could not read the existing plural spellings.');
 const shells:MultiSenseCsvBundle[]=legacy.data.map(w=>({wordId:w.id,displayWord:w.display_word,sourceSenseReviewedAt:'',analyses:[],senseSet:{pronunciations:[],senses:[{id:'review',definition:'',partOfSpeech:'',pronunciationId:null}]}}));
 const notes=new Map<string,string>(),prepared=await prefillReviewWorkbookMeanings(db,[...reviewed,...shells],notes),facts=await prefillReviewWorkbookFacts(db,prepared,skill);
 const relations=ids.length?await db.from('teaching_dictionary_plural_form_versions').select('*').in('canonical_word_id',ids).order('reviewed_at',{ascending:false}):{data:[],error:null};
 if(relations.error)throw Error('Could not read the reviewed complete singular bases.');
 const [savedIrregularLinks,choices,bindings,bases]=await Promise.all([
  loadSavedIrregularPluralLinks(db,ids,skill),
  relations.data.length?db.from(config.choices).select('*').eq('environment_key',environment).in('relationship_id',relations.data.map(r=>r.id)).order('reviewed_at',{ascending:false}):{data:[],error:null},
  ids.length?db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,sense_id').eq('environment_key',environment).eq('micro_skill_key',skill).in('canonical_word_id',ids):{data:[],error:null},
  relations.data.length?db.from('canonical_teaching_dictionary_words').select('id,display_word').in('id',[...new Set(relations.data.map(r=>r.base_word_id))]):{data:[],error:null},
 ]);
 if(choices.error||bindings.error||bases.error)throw Error('Could not prefill the reviewed plural lesson decisions.');
 const savedPluralRelationships=new Map<string,string>();
 const pluralFacts=new Map<string,PluralWorkbookChoice>(),selectedSenseIds=new Map<string,readonly string[]>(),preservedSenseKeys=new Set<string>();
 for(const b of facts.bundles){
  const active=published?.find(w=>w.canonicalWordId===b.wordId),bound=bindings.data.filter(r=>r.canonical_word_id===b.wordId).map(r=>r.sense_id);
  const noun=b.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&b.analyses.some(a=>a.senseId===s.id));
  selectedSenseIds.set(b.wordId,active?[active.senseId]:bound.length?bound:noun.length===1?[noun[0].id]:[]);
  for(const s of b.senseSet.senses){
   const choice=choices.data.find(c=>relations.data.some(r=>r.id===c.relationship_id&&r.canonical_word_id===b.wordId&&r.sense_id===s.id));
   const relation=relations.data.find(r=>r.id===choice?.relationship_id);
   const available=savedIrregularLinks.filter(link=>link.word_id===b.wordId&&link.sense_id===s.id
    &&(!relation||(link.base_id===relation.base_word_id&&link.base_sense_id===relation.base_sense_id&&link.family_key===relation.family_key)));
   const saved=available.length===1?available[0]:undefined;
   if(saved)savedPluralRelationships.set(b.wordId+':'+s.id,savedPluralLinkLabel(saved.base,b.displayWord,saved.relationship));
   pluralFacts.set(b.wordId+':'+s.id,{plural_teaching_base:active?.senseId===s.id?active.base:bases.data.find(w=>w.id===relation?.base_word_id)?.display_word??saved?.base??'',
    plural_base_sense:active?.senseId===s.id?active.baseSenseId:relation?.base_sense_id??saved?.base_sense_id??'',
    plural_meaning_activity:active?.senseId===s.id?active.meaningActivity:choice?.meaning_activity??'match_only',
    ...(skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'?{plural_accept_regular_variant:choice?.accepted_spellings?.length?'Yes' as const:'No' as const,plural_number_use:relation?.noun_number_forms?.singular?.includes(b.displayWord)?'Singular and plural' as const:'Plural only' as const,plural_context_sentence:relation?.noun_number_forms?.context?.sentence??s.dictationSentence??'',plural_context_target_position:String((relation?.noun_number_forms?.context?.targetTokenIndex??s.dictationTargetTokenIndex??0)+1),plural_regular_variant:choice?.regular_variant??'None'}:{}),
    ...(skill==='D4_INF_PLURALS_VES'?{plural_accept_s_variant:(active?.senseId===s.id?active.acceptedSpellings?.length:choice?.accepted_spellings?.length)?'Yes' as const:'No' as const}:{}),
    ...(active?.senseId===s.id?{plural_singular_sort:active.singularSortEligible?'Yes' as const:'No' as const}:choice?{plural_singular_sort:choice.singular_sort_eligible?'Yes' as const:'No' as const}:{})});
   if(!b.analyses.some(a=>a.senseId===s.id)&&!selectedSenseIds.get(b.wordId)?.includes(s.id))preservedSenseKeys.add(b.wordId+':'+s.id);
  }
 }
 return {...facts,pluralFacts,selectedSenseIds,preservedSenseKeys,notes,savedPluralRelationships};
}
