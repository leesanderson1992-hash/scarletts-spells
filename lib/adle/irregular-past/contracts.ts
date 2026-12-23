import type {DegreeWord} from '../inflection/contracts';
import type {TeachingPagesConfig} from '@/components/adle/first-impression/teaching-pages';
import {auditCanonicalMorphology} from '@/lib/teaching-dictionary-manager/canonical-morphology';
export const IRREGULAR_PAST_SKILL='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST' as const;
export const IRREGULAR_PAST_ROUTE='irregular_past_word_lab' as const;
export const IRREGULAR_PAST_ROUTE_KEY='irregular_past_word_lab:v1' as const;
export const isIrregularPastSkill=(value:unknown):value is typeof IRREGULAR_PAST_SKILL=>value===IRREGULAR_PAST_SKILL;
export const PAST_PATTERNS=['unchanged','i_to_a','ew','shorter_vowel_t','ought_aught','learned_pair'] as const;
export type PastPattern=typeof PAST_PATTERNS[number];
export const PAST_PATTERN_LABELS:Record<PastPattern,string>={unchanged:'Same spelling',i_to_a:'Change i to a',ew:'Past forms with ew',shorter_vowel_t:'Shorter vowel and final t',ought_aught:'Past forms with ought or aught',learned_pair:'Other learned pairs'};
export type PastFacts=NonNullable<DegreeWord['facts']>;
export interface IrregularPastWord {
 canonicalWordId:string;word:string;senseId:string;baseCanonicalWordId:string;base:string;baseSenseId:string;
 facts:PastFacts;baseFacts:PastFacts;relationshipId:string;familyKey:string;pattern:PastPattern;
 subject:'any'|'singular'|'plural_or_you';buildMode:'whole_change'|'whole_assembly'|'unchanged';
 approvalRef:string;learningItemId:string|null;
}
export interface PastContrast {canonicalWordId:string;word:string;base:string;facts:PastFacts;approvalRef:string}
export interface IrregularPastLessonV1 {
 schemaVersion:1;routeId:typeof IRREGULAR_PAST_ROUTE;routeKey:typeof IRREGULAR_PAST_ROUTE_KEY;
 microSkillKey:typeof IRREGULAR_PAST_SKILL;assignmentKey:string;authority:'reviewed_content'|'dev_fixture';
 words:readonly IrregularPastWord[];targets:readonly {canonicalWordId:string;learningItemId:string;senseId:string}[];
 deferredLearningItemIds:readonly string[];contrast:PastContrast;teaching:TeachingPagesConfig;reflectionPrompt:string;
}
export function pastWordIssues(w:IrregularPastWord):string[]{
 const errors:string[]=[];
 if(!w.canonicalWordId||!w.baseCanonicalWordId||!w.senseId||!w.baseSenseId||!w.relationshipId||!w.familyKey||!w.approvalRef||!w.word||!w.base)errors.push('approved_verb_form_relationship_required');
 if(!PAST_PATTERNS.includes(w.pattern)||!['any','singular','plural_or_you'].includes(w.subject)||!['whole_change','whole_assembly','unchanged'].includes(w.buildMode))errors.push('reviewed_lesson_choices_required');
 if((w.word===w.base)!==(w.pattern==='unchanged')||(w.word===w.base)!==(w.buildMode==='unchanged'))errors.push('unchanged_usage_choice_mismatch');
 if(w.word==='was'&&(w.base!=='be'||w.subject!=='singular')||w.word==='were'&&(w.base!=='be'||w.subject!=='plural_or_you'))errors.push('reviewed_subject_context_required');
 for(const [word,facts,sense] of [[w.word,w.facts,w.senseId],[w.base,w.baseFacts,w.baseSenseId]] as const){
  if(!facts||facts.senseId!==sense||!facts.meaning?.trim()||!facts.pronunciation?.ipa||!facts.spokenDivisions||facts.spokenDivisions.replaceAll('·','').replaceAll(' ','')!==word) {errors.push('selected_canonical_facts_required');continue;}
  if(auditCanonicalMorphology({displayWord:word,parts:facts.parts,joins:facts.joins,linkedToFamily:true}).status!=='canonical')errors.push('canonical_parts_required');
  const tokens=facts.dictationSentence?.split(/\s+/)??[];
  if(tokens[facts.dictationTargetTokenIndex]?.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,'').toLowerCase()!==word.toLowerCase())errors.push('exact_sentence_target_required');
 }
 return [...new Set(errors)];
}
