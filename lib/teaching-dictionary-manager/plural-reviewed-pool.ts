import {pluralDefinition,type PluralSkill} from '@/lib/adle/plurals/definition';
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {PLURAL_S_SKILL,pluralWordIssues,type PluralWord} from '@/lib/adle/plurals/contracts';
import {loadPluralRoster} from './plural-roster';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {loadStagingIrregularPluralLinks} from './staging-irregular-plural-links';
import {edCanonicalFacts} from './ed-overview-recipe';
import {semanticJson} from '@/lib/adle/inflection/semantic-json';
import {requirePluralReviewEnvironment} from './plural-staging-scope';

export async function loadPluralPool(db:SupabaseClient,skill:PluralSkill=PLURAL_S_SKILL){
 const config=pluralDefinition(skill);
 const environment=requirePluralReviewEnvironment();
 const {ids,assigned}=await loadPluralRoster(db,skill);
 const words:PluralWord[]=[],blocked:{wordId:string;word:string;reason:string}[]=[];
 if(!ids.length)return {words,blocked};
 const relations=await db.from('teaching_dictionary_plural_form_versions').select('*').in('canonical_word_id',ids).order('reviewed_at',{ascending:false});
 if(relations.error)throw Error('Could not read the approved singular/plural relationships.');
 const choices=relations.data.length?await db.from(config.choices).select('*').eq('environment_key',environment).in('relationship_id',relations.data.map(r=>r.id)).order('reviewed_at',{ascending:false}):{data:[],error:null};
 if(choices.error)throw Error('Could not read the regular plural lesson decisions.');
 const allIds=[...new Set([...ids,...relations.data.map(r=>r.base_word_id)])];
 const [bundles,savedIrregularLinks,metadata,bindings,anchors]=await Promise.all([
  loadReviewedMeaningBundles(db,allIds),
  loadStagingIrregularPluralLinks(db,ids,skill),
  db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',allIds).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false}),
  db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,sense_id').eq('environment_key',environment).eq('micro_skill_key',skill).in('canonical_word_id',ids),
  db.from('teaching_dictionary_families_with_current_meaning').select('family_key,canonical_base_word_id,canonical_base_sense_id').in('canonical_base_word_id',allIds).eq('is_current_family',true).eq('review_status','approved'),
 ]);
 if(metadata.error||bindings.error||anchors.error)throw Error('Could not read the selected plural meanings and spoken divisions.');
 for(const id of ids){
  const bundle=bundles.find(b=>b.wordId===id),reject=(reason:string)=>blocked.push({wordId:id,word:bundle?.displayWord??id,reason});
  if(!bundle){reject('Review the canonical Dictionary facts.');continue;}
  const selected=[...new Set(bindings.data.filter(b=>b.canonical_word_id===id).map(b=>b.sense_id))];
  if(selected.length!==1){reject('Choose one approved plural noun meaning in the native workbook.');continue;}
  const choice=choices.data.find(c=>relations.data.some(r=>r.id===c.relationship_id&&r.canonical_word_id===id&&r.sense_id===selected[0]));
  const relation=relations.data.find(r=>r.id===choice?.relationship_id),base=bundles.find(b=>b.wordId===relation?.base_word_id);
  if(!choice||!relation||!base){reject('Review the complete singular base, its noun meaning, family connection and lesson decisions.');continue;}
  if(bundle.senseSet.senses.find(s=>s.id===relation.sense_id)?.partOfSpeech!=='noun'||base.senseSet.senses.find(s=>s.id===relation.base_sense_id)?.partOfSpeech!=='noun'){
   reject('Select the reviewed noun meanings for both singular and plural.');continue;
  }
  const facts=edCanonicalFacts(bundle,relation.sense_id,metadata.data.find(m=>m.canonical_word_id===id)?.written_syllable_breakdown??'');
  const baseFacts=edCanonicalFacts(base,relation.base_sense_id,metadata.data.find(m=>m.canonical_word_id===base.wordId)?.written_syllable_breakdown??'');
  if(!facts||!baseFacts){reject('Complete meaning, British pronunciation/stress, spoken divisions, canonical parts and exact sentence context for the plural and complete singular base.');continue;}
  const originalWordFacts=relation.word_facts;
  if(semanticJson(facts)!==semanticJson(originalWordFacts)||semanticJson(baseFacts)!==semanticJson(relation.base_facts)){
   reject('The approved selected facts changed. Confirm the current singular/plural connection in the native workbook.');continue;
  }
  const membership=(b:typeof bundle,sense:string)=>b.analyses.find(a=>a.senseId===sense)?.familyLinks?.some(l=>l.familyKey===relation.family_key);
  const savedIrregular=savedIrregularLinks.some(link=>link.word_id===id&&link.sense_id===relation.sense_id
   &&link.base_id===base.wordId&&link.base_sense_id===relation.base_sense_id&&link.family_key===relation.family_key);
  if(!(membership(bundle,relation.sense_id)||savedIrregular)||!(membership(base,relation.base_sense_id)||anchors.data.some(a=>a.family_key===relation.family_key&&a.canonical_base_word_id===base.wordId&&a.canonical_base_sense_id===relation.base_sense_id))){
   reject('Review the current selected-sense family connections while preserving the complete noun base.');continue;
  }
  if(skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'){const context=relation.noun_number_forms?.context;if(!context||context.senseId!==relation.sense_id){reject('Review the canonical plural sentence context.');continue;}facts.dictationSentence=context.sentence;facts.dictationTargetTokenIndex=context.targetTokenIndex;}
  const word:PluralWord={canonicalWordId:id,word:bundle.displayWord.toLocaleLowerCase('en-GB'),senseId:relation.sense_id,partOfSpeech:'noun',facts,
   baseCanonicalWordId:base.wordId,base:base.displayWord.toLocaleLowerCase('en-GB'),baseSenseId:relation.base_sense_id,basePartOfSpeech:'noun',baseFacts,
   relationshipId:relation.id,familyKey:relation.family_key,meaningActivity:choice.meaning_activity,singularSortEligible:choice.singular_sort_eligible,...((skill==='D4_INF_PLURALS_VES'||skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS')?{acceptedSpellings:choice.accepted_spellings}:{}),...(skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'?{numberForms:relation.noun_number_forms}:{}),
   approvalRef:'plural-choice:'+choice.id,learningItemId:null};
  if(!assigned.has(id)){reject('Reviewed facts are saved. Complete the pending family or assignment review before publication.');continue;}
  const issues=pluralWordIssues(word,skill);if(issues.length)reject(issues.join(', '));else words.push(word);
 }
 return {words:words.sort((a,b)=>a.word.localeCompare(b.word,'en-GB')),blocked};
}
