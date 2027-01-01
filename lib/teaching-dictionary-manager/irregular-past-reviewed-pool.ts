import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {IRREGULAR_PAST_SKILL,pastWordIssues,type IrregularPastWord,type PastContrast} from '@/lib/adle/irregular-past/contracts';
import {loadTeachingDictionaryEvidenceAuthorityForSkill} from './evidence-authority';
import {managerAssignedPairs} from './bulk-review';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {edCanonicalFacts} from './ed-overview-recipe';
import {semanticJson} from '@/lib/adle/inflection/semantic-json';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
export async function loadIrregularPastPool(db:SupabaseClient){
 const environment=resolveAdleRouteActivationEnvironment();if(!environment)throw Error('Choose a configured lesson environment.');
 const pairs=managerAssignedPairs(await loadTeachingDictionaryEvidenceAuthorityForSkill(db,environment,IRREGULAR_PAST_SKILL)),ids=[...new Set(pairs.map(p=>p.wordId))];
 const words:IrregularPastWord[]=[],blocked:{wordId:string;word:string;reason:string}[]=[];
 if(!ids.length)return {words,blocked,contrasts:[] as PastContrast[]};
 const relations=await db.from('teaching_dictionary_verb_form_versions').select('*').eq('grammatical_form','simple_past').in('canonical_word_id',ids).order('reviewed_at',{ascending:false});if(relations.error)throw Error('Could not read approved past relationships.');
 const choices=relations.data.length?await db.from('teaching_dictionary_irregular_past_choices').select('*').eq('environment_key',environment).in('relationship_id',relations.data.map(r=>r.id)).order('reviewed_at',{ascending:false}):{data:[],error:null};if(choices.error)throw Error('Could not read the past lesson decisions.');
 const allIds=[...new Set([...ids,...relations.data.map(r=>r.base_word_id)])];
 const [bundles,metadata,bindings]=await Promise.all([loadReviewedMeaningBundles(db,allIds),db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',allIds).eq('row_status','active').eq('review_status','approved_for_first_exposure').order('created_at',{ascending:false}),db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,sense_id').eq('environment_key',environment).eq('micro_skill_key',IRREGULAR_PAST_SKILL).in('canonical_word_id',ids)]);
 if(metadata.error||bindings.error)throw Error('Could not read canonical selected past facts.');
 for(const id of ids){const bundle=bundles.find(b=>b.wordId===id),reject=(reason:string)=>blocked.push({wordId:id,word:bundle?.displayWord??id,reason});if(!bundle){reject('Review the canonical Dictionary facts.');continue;}
  const selected=[...new Set(bindings.data.filter(b=>b.canonical_word_id===id).map(b=>b.sense_id))];if(selected.length!==1){reject('Choose one approved simple-past teaching meaning in the workbook.');continue;}
  const choice=choices.data.find(c=>relations.data.some(r=>r.id===c.relationship_id&&r.canonical_word_id===id&&r.sense_id===selected[0])),r=relations.data.find(r=>r.id===choice?.relationship_id),base=bundles.find(b=>b.wordId===r?.base_word_id);
  if(!choice||!r||!base){reject('Review the complete verb base, family, memory group, subject and Build choice.');continue;}
  const facts=edCanonicalFacts(bundle,r.sense_id,metadata.data.find(m=>m.canonical_word_id===id)?.written_syllable_breakdown??''),baseFacts=edCanonicalFacts(base,r.base_sense_id,metadata.data.find(m=>m.canonical_word_id===base.wordId)?.written_syllable_breakdown??'');
  if(!facts||!baseFacts){reject('Resolve canonical meaning, parts, British IPA/stress, spoken divisions and exact dictation context for the word and complete base.');continue;}
  const projection=(b:typeof bundle,senseId:string,f:typeof facts)=>({sense:b.senseSet.senses.find(s=>s.id===senseId),pronunciation:f.pronunciation,parts:f.parts,joins:f.joins,transformations:f.transformations,wordSum:f.wordSum});
  if(semanticJson(projection(bundle,r.sense_id,facts))!==semanticJson(r.word_facts)||semanticJson(projection(base,r.base_sense_id,baseFacts))!==semanticJson(r.base_facts)){reject('The selected facts changed. Reuse and confirm the current facts in the native workbook.');continue;}
  const word:IrregularPastWord={canonicalWordId:id,word:bundle.displayWord.toLowerCase(),senseId:r.sense_id,baseCanonicalWordId:base.wordId,base:base.displayWord.toLowerCase(),baseSenseId:r.base_sense_id,facts,baseFacts,relationshipId:r.id,familyKey:r.family_key,pattern:choice.pattern,subject:choice.subject_context,buildMode:choice.build_mode,approvalRef:`past-choice:${choice.id}`,learningItemId:null};
  const issues=pastWordIssues(word);if(issues.length)reject(issues.join(', '));else words.push(word);
 }
 // Use a published regular pool as contrast authority. No new assignments or
 // lexical approvals are created by this read.
 const heads=await db.from('adle_route_activation_heads').select('current_revision_id').eq('environment_key',environment).eq('route_id','ing_endings_word_lab').eq('route_version','v1').eq('micro_skill_key','D4_INF_PAST_TENSE_ED_REGULAR').maybeSingle();if(heads.error)throw Error('Could not read the regular contrast release.');
 const contrasts:PastContrast[]=[];
 if(heads.data){const revision=await db.from('adle_route_activation_revisions').select('release_manifest_id,activation_status').eq('id',heads.data.current_revision_id).single();if(revision.error)throw Error('Could not read the regular contrast revision.');
  if(revision.data.activation_status==='enabled'){const deps=await db.from('adle_curriculum_release_dependencies').select('authority_id').eq('release_manifest_id',revision.data.release_manifest_id).eq('micro_skill_key','D4_INF_PAST_TENSE_ED_REGULAR').eq('authority_type','ing_word_members').single();if(deps.error)throw Error('Could not read the regular contrast authority.');const a=await db.from('adle_curriculum_dependency_authorities').select('semantic_projection').eq('id',deps.data.authority_id).single();if(a.error)throw Error('Could not read the published regular contrast words.');
   for(const w of a.data.semantic_projection.words??[])if(w.facts&&w.base&&w.word===w.base+'ed')contrasts.push({canonicalWordId:w.canonicalWordId,word:w.word,base:w.base,facts:w.facts,approvalRef:w.approvalRef});
  }
 }
 return {words,blocked,contrasts};
}
