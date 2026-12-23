import {reviewedEdDoublingPattern} from '@/lib/adle/ing/doubling';
import {discoverLessonWordIds} from "./lesson-word-scope";
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {ED_REGULAR_SKILL,ED_DROP_E_SKILL,ED_Y_TO_I_SKILL,ED_DOUBLING_SKILL,isEdEndingSkill,ingWordBlockers,type IngDictionaryWordV1} from '@/lib/adle/ing/contracts';
import {managerAssignedPairs} from './bulk-review';
import {loadTeachingDictionaryEvidenceAuthorityForWords} from './evidence-authority';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {edCanonicalFacts} from './ed-overview-recipe';
import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
/** Bounded selected-sense compilation. Complete teaching bases may contain approved roots. */
export async function loadRegularEdWords(db:SupabaseClient,requestedIds?:readonly string[],selectedSenses?:ReadonlyMap<string,string>,skill:typeof ED_REGULAR_SKILL|typeof ED_DROP_E_SKILL|typeof ED_DOUBLING_SKILL|typeof ED_Y_TO_I_SKILL=ED_REGULAR_SKILL):Promise<{words:IngDictionaryWordV1[];blocked:{wordId:string;word:string;reason:string}[]}>{
 if(!isEdEndingSkill(skill))throw Error('Unsupported canonical -ed spelling lesson.');
 const environment=resolveAdleRouteActivationEnvironment();if(!environment)throw Error('Choose a lesson environment.');
 const scopeIds=requestedIds??await discoverLessonWordIds(db,skill);
 if(!scopeIds.length)return{words:[],blocked:[]};
 const authority=await loadTeachingDictionaryEvidenceAuthorityForWords(db,environment,scopeIds,skill);
 const pairs=managerAssignedPairs(authority.relationships.filter(row=>row.microSkillKey===skill));
 const ids=[...new Set(pairs.map(p=>p.wordId).filter(id=>!requestedIds||requestedIds.includes(id)))];
 const words:IngDictionaryWordV1[]=[],blocked:{wordId:string;word:string;reason:string}[]=[];
 if(!ids.length)return{words,blocked};
 const [bundles,bindings,choices]=await Promise.all([loadReviewedMeaningBundles(db,ids),db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,sense_id,reviewed_by').eq('environment_key',environment).eq('micro_skill_key',skill).in('canonical_word_id',ids),db.from('teaching_dictionary_ed_lesson_choices').select('*').eq('environment_key',environment).eq('micro_skill_key',skill).in('canonical_word_id',ids).order('reviewed_at',{ascending:false})]);
 if(bindings.error||choices.error)throw Error('Could not read Regular -ed choices.');
 const releaseChoices=await db.from('teaching_dictionary_staging_ing_meaning_choices').select('canonical_word_id,sense_id').eq('micro_skill_key',skill).in('canonical_word_id',ids);if(releaseChoices.error)throw Error('Could not read the selected Regular -ed lesson meanings.');
 const baseIds=[...new Set(choices.data.flatMap(c=>c.base_word_id?[c.base_word_id]:[]))];
 const allIds=[...new Set([...ids,...baseIds])],bases=await loadReviewedMeaningBundles(db,baseIds);
 const dictionary=await db.from('canonical_teaching_dictionary_words').select('id,dialect_code,review_status,row_status').in('id',allIds);if(dictionary.error)throw Error('Could not verify the current Dictionary word approvals.');
 const metadata=await db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',allIds).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false});
 const keys=[...new Set(bundles.flatMap(b=>b.analyses.flatMap(a=>a.familyLinks?.map(l=>l.familyKey)??[a.familyKey])).filter(Boolean))];
 const families=keys.length?await db.from('teaching_dictionary_families_with_current_meaning').select('family_key').in('family_key',keys).eq('is_current_family',true).eq('review_status','approved'):{data:[],error:null};
 if(metadata.error||families.error)throw Error('Could not read approved Regular -ed facts.');
 const divisions=(id:string)=>metadata.data.find(m=>m.canonical_word_id===id)?.written_syllable_breakdown??'';
 for(const id of ids){const b=bundles.find(b=>b.wordId===id),reject=(reason:string)=>blocked.push({wordId:id,word:b?.displayWord??id,reason});
  const preferred=selectedSenses?.get(id)??releaseChoices.data.find(c=>c.canonical_word_id===id)?.sense_id;const bound=bindings.data.filter(x=>x.canonical_word_id===id&&(!preferred||x.sense_id===preferred));if(!b||bound.length!==1){reject('Choose one approved target meaning.');continue;}
  const sense=b.senseSet.senses.find(s=>s.id===bound[0].sense_id),choice=choices.data.find(c=>c.canonical_word_id===id&&c.sense_id===sense?.id);
  const base=bases.find(b=>b.wordId===choice?.base_word_id),analysis=b.analyses.find(a=>a.senseId===sense?.id);
  if(!sense||!choice||choice.sense_fingerprint!==fingerprintSnapshotValue(sense)||!base||!analysis){reject('Review the selected meaning and complete teaching base.');continue;}
  if(![id,base.wordId].every(wordId=>dictionary.data.some(w=>w.id===wordId&&w.dialect_code==='en-GB'&&w.row_status==='active'&&w.review_status==='approved_for_first_exposure'))){reject('Approve the target and complete base in the British Dictionary.');continue;}
  if(!families.data.some(f=>(analysis.familyLinks?.length?analysis.familyLinks:[{familyKey:analysis.familyKey,componentPartId:analysis.componentPartId}]).some(l=>l.familyKey===f.family_key&&analysis.parts.some(p=>p.id===l.componentPartId&&['base','root'].includes(p.kind))))){reject('Resolve the approved selected family.');continue;}
  const facts=edCanonicalFacts(b,sense.id,divisions(id)),baseFacts=edCanonicalFacts(base,choice.base_sense_id,divisions(base.wordId));
  if(!facts||!baseFacts||b.displayWord!==(skill===ED_Y_TO_I_SKILL?base.displayWord.slice(0,-1)+"i":skill===ED_DROP_E_SKILL?base.displayWord.slice(0,-1):skill===ED_DOUBLING_SKILL?base.displayWord+base.displayWord.at(-1):base.displayWord)+'ed'||skill===ED_DROP_E_SKILL&&(!base.displayWord.endsWith('e')||!analysis.transformations.some(t=>t.type==='drop_final_e'))){reject('Review canonical facts and unchanged base + ed.');continue;}
  if(skill===ED_Y_TO_I_SKILL&&(!/[^aeiou]y$/.test(base.displayWord)||!analysis.transformations.some(t=>t.type==='change_final_y_to_i'))){reject('Review consonant + y and its approved y-to-i change.');continue;}
  const doublingPattern=skill===ED_DOUBLING_SKILL?reviewedEdDoublingPattern(base.displayWord,baseFacts.pronunciation):undefined;
  if(skill===ED_DOUBLING_SKILL&&(!doublingPattern||!analysis.transformations.some(t=>t.type==='double_final_consonant'))){reject('Review the complete base stress and doubled consonant.');continue;}
  const word:IngDictionaryWordV1={canonicalWordId:id,microSkillKey:skill,...(doublingPattern?{doublingPattern}:{}),senseId:sense.id,pronunciationId:facts.pronunciation.id,pronunciationIpa:facts.pronunciation.ipa,base:base.displayWord,word:b.displayWord,meaning:sense.definition,dictationSentence:facts.dictationSentence,audioText:facts.dictationSentence,rowStatus:'active',reviewStatus:'approved_for_first_exposure',reviewerRef:bound[0].reviewed_by,approvalRef:`dictionary:${id}:${sense.id}:${b.sourceSenseReviewedAt}`,sourceRefs:[`dictionary:${id}:${b.sourceSenseReviewedAt}`],facts,baseFacts,completeBaseChoice:{canonicalWordId:base.wordId,senseId:baseFacts.senseId},grammaticalFunction:choice.grammatical_function};
  if(ingWordBlockers(word).length){reject('The published word/base contract needs review.');continue;}words.push(word);
 }
 return{words,blocked};
}
