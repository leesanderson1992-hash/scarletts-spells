import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {ED_SOUND_SKILLS,ED_SKILL_FOR_SOUND,type EdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import type {EdLessonWord,EdContrastWord} from '@/lib/adle/ed-sounds/lesson';
import {loadTeachingDictionaryEvidenceAuthorityForSkill} from './evidence-authority';
import {managerAssignedPairs} from './bulk-review';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {generateEdWord,edCanonicalFacts,edCanonicalFactIssues,edSoundFromIpa} from './ed-overview-recipe';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';

export async function loadEdReviewedPool(db:SupabaseClient){
 const environment=resolveAdleRouteActivationEnvironment();if(!environment)throw Error('Choose a configured lesson environment.');
 const relationships=(await Promise.all(ED_SOUND_SKILLS.map(s=>loadTeachingDictionaryEvidenceAuthorityForSkill(db,environment,s)))).flat();
 const pairs=managerAssignedPairs(relationships);const ids=[...new Set(pairs.map(p=>p.wordId))];
 if(!ids.length)return {words:[] as EdLessonWord[],blocked:[] as {wordId:string;word:string;skill:string;reason:string}[],contrasts:[] as EdContrastWord[]};
 const [bundles,bindings,metadata]=await Promise.all([loadReviewedMeaningBundles(db,ids),db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,micro_skill_key,sense_id,reviewed_by').eq('environment_key',environment).in('micro_skill_key',[...ED_SOUND_SKILLS]).in('canonical_word_id',ids),db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',ids).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false})]);
 if(bindings.error||metadata.error)throw Error('Could not read selected -ed meanings and spoken divisions.');
 const choices=await db.from('teaching_dictionary_ed_lesson_choices').select('*').eq('environment_key',environment).in('canonical_word_id',ids).in('micro_skill_key',[...ED_SOUND_SKILLS]).order('reviewed_at',{ascending:false});if(choices.error)throw Error('Could not read reviewed -ed lesson choices.');
 const familyKeys=[...new Set(bundles.flatMap(b=>b.analyses.flatMap(a=>[a.familyKey,...a.familyLinks?.map(l=>l.familyKey)??[]])).filter(Boolean))];
 const families=familyKeys.length?await db.from('teaching_dictionary_families_with_current_meaning').select('family_key,canonical_base_word_id,canonical_base_sense_id,base_meaning').in('family_key',familyKeys).eq('is_current_family',true).eq('review_status','approved'):{data:[],error:null};
 if(families.error)throw Error('Could not read approved -ed families.');
 const baseIds=[...new Set([...families.data.flatMap(f=>f.canonical_base_word_id?[f.canonical_base_word_id]:[]),...choices.data.flatMap(c=>c.base_word_id?[c.base_word_id]:[])])];
 const [bases,baseMetadata]=await Promise.all([loadReviewedMeaningBundles(db,baseIds),baseIds.length?db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',baseIds).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false}):{data:[],error:null}]);
 if(baseMetadata.error)throw Error('Could not read approved base pronunciations.');
 const words:EdLessonWord[]=[],blocked:{wordId:string;word:string;skill:string;reason:string}[]=[];
 for(const pair of pairs){const bundle=bundles.find(b=>b.wordId===pair.wordId);const reject=(reason:string)=>blocked.push({wordId:pair.wordId,word:bundle?.displayWord??pair.wordId,skill:pair.microSkillKey,reason});
  if(!bundle){reject('Review this spelling in the canonical Dictionary.');continue;}
  const selected=bindings.data.filter(b=>b.canonical_word_id===pair.wordId&&b.micro_skill_key===pair.microSkillKey);
  const senseIds=[...new Set(selected.map(b=>b.sense_id))];if(!senseIds.length){reject('Connect an existing approved meaning to this sound micro-skill using the prefilled review workbook. Choose the meaning only if more than one applies.');continue;}
  const variants:EdLessonWord[]=[],reasons:string[]=[];
  for(const senseId of senseIds){const analysis=bundle.analyses.find(a=>a.senseId===senseId),sense=bundle.senseSet.senses.find(s=>s.id===senseId),pron=bundle.senseSet.pronunciations.find(p=>p.id===sense?.pronunciationId),sound=pron?edSoundFromIpa(pron.ipa,analysis?.parts.filter(p=>p.kind==='base').at(-1)?.sourceText):null;
   if(!sound||ED_SKILL_FOR_SOUND[sound]!==pair.microSkillKey){reasons.push('The selected pronunciation does not match this ending-sound skill.');continue;}
   const choice=choices.data.find(c=>c.canonical_word_id===pair.wordId&&c.micro_skill_key===pair.microSkillKey&&c.sense_id===senseId);if(!choice||choice.sense_fingerprint!==fingerprintSnapshotValue(sense)){reasons.push('Review the grammatical function and complete teaching base for the current selected meaning in the workbook.');continue;}
   const links=analysis?.familyLinks?.length?analysis.familyLinks:[{familyKey:analysis?.familyKey??'',componentPartId:analysis?.componentPartId??''}];
   const matching=families.data.filter(f=>links.some(link=>link.familyKey===f.family_key&&analysis?.parts.some(p=>p.id===link.componentPartId&&p.kind==='base')));
   const distinct=[...new Map(matching.map(f=>[`${f.canonical_base_word_id}:${f.canonical_base_sense_id}`,f])).values()];if(distinct.length!==1){reasons.push(distinct.length?'Choose one exact approved base-family meaning.':'Resolve the selected meaning’s approved base-family binding.');continue;}
   const family=distinct[0],base=bases.find(b=>b.wordId===(choice.base_word_id??family.canonical_base_word_id));const baseSenseId=choice.base_sense_id??family.canonical_base_sense_id;if(!base||!baseSenseId){reasons.push('Approve the selected complete teaching base and its exact meaning.');continue;}
   const targetDivisions=metadata.data.find(m=>m.canonical_word_id===bundle.wordId)?.written_syllable_breakdown??'',baseDivisions=baseMetadata.data.find(m=>m.canonical_word_id===base.wordId)?.written_syllable_breakdown??'';
   const issues=[...edCanonicalFactIssues(bundle,senseId,targetDivisions),...edCanonicalFactIssues(base,baseSenseId,baseDivisions).map(i=>'Complete base: '+i)];if(issues.length){reasons.push(...issues);continue;}
   const word=generateEdWord({bundle,senseId,divisions:metadata.data.find(m=>m.canonical_word_id===bundle.wordId)?.written_syllable_breakdown??'',baseBundle:base,baseSenseId,grammaticalFunction:choice.grammatical_function,baseDivisions:baseMetadata.data.find(m=>m.canonical_word_id===base.wordId)?.written_syllable_breakdown??'',skill:pair.microSkillKey as EdSoundSkill,approvalRef:`dictionary:${bundle.wordId}:${senseId}:${bundle.sourceSenseReviewedAt}`});if(word)variants.push(word);else reasons.push('Review the canonical -ed suffix boundary and selected grammatical role.');
  }
  if(variants.length!==senseIds.length){reject([...new Set(reasons)].join(' ')||'Review the selected meaning’s canonical facts.');continue;}
  variants.sort((a,b)=>a.senseId.localeCompare(b.senseId));words.push({...variants[0],...(variants.length>1?{meaningVariants:variants.slice(1)}:{})});
 }
 // Contrasts are ordinary published Dictionary entries, never lesson targets.
 const contrastRows=await db.from('canonical_teaching_dictionary_words').select('id,display_word').in('normalised_word',['mist','guest','band','solid']).eq('dialect_code','en-GB').eq('row_status','active').eq('review_status','approved_for_first_exposure');if(contrastRows.error)throw Error('Could not read the sound contrasts.');
 const contrastIds=contrastRows.data.map(w=>w.id),contrastBundles=await loadReviewedMeaningBundles(db,contrastIds);
 const cm=contrastIds.length?await db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',contrastIds).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false}):{data:[],error:null};if(cm.error)throw Error('Could not read contrast pronunciations.');
 const contrasts:EdContrastWord[]=contrastBundles.flatMap(b=>{const senses=b.senseSet.senses.filter(s=>['noun','adjective'].includes(s.partOfSpeech));if(senses.length!==1)return [];const facts=edCanonicalFacts(b,senses[0].id,cm.data.find(m=>m.canonical_word_id===b.wordId)?.written_syllable_breakdown??'');return facts?[{canonicalWordId:b.wordId,word:b.displayWord,facts,approvalRef:`dictionary:${b.wordId}:${b.sourceSenseReviewedAt}`}]:[];});
 return {words,blocked,contrasts};
}
