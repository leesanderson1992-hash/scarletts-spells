import {IRREGULAR_PLURAL_SKILL,validNounNumberForms,type NounNumberForms} from './number-forms';
import {pluralDefinition,pluralSpellingApplies,type PluralSkill} from './definition';
import type {DegreeWord} from '../inflection/contracts';
import {auditCanonicalMorphology} from '@/lib/teaching-dictionary-manager/canonical-morphology';
import {senseSetErrors} from '@/lib/teaching-dictionary-manager/senses';
import {parseSyllableBreakdown,targetOccurrences} from '@/lib/teaching-dictionary-manager/authoring';
import {compilePluralLesson,type Word} from './lesson';

export const PLURAL_S_SKILL = 'D4_INF_PLURALS_S' as const;
export const PLURAL_S_ROUTE = 'plural_s_word_lab' as const;
export const PLURAL_S_ROUTE_KEY = 'plural_s_word_lab:v1' as const;
export type PluralFacts = NonNullable<DegreeWord['facts']>;

/** A complete singular teaching base can retain a deeper canonical analysis. */
export interface PluralWord {
  canonicalWordId:string;
  word:string;
  senseId:string;
  partOfSpeech:'noun';
  facts:PluralFacts;
  baseCanonicalWordId:string;
  base:string;
  baseSenseId:string;
  basePartOfSpeech:'noun';
  baseFacts:PluralFacts;
  singularSortEligible:boolean;
  acceptedSpellings?:readonly string[];
  numberForms?:NounNumberForms;
  relationshipId:string;
  familyKey:string;
  meaningActivity:'match_only'|'transformation';
  approvalRef:string;
  learningItemId:string|null;
}

/** The route consumes selected noun facts, never a same-spelling verb sense. */
export function pluralWordIssues(word:PluralWord,skill:PluralSkill=PLURAL_S_SKILL):string[] {
  const issues:string[]=[];
  if(!word.canonicalWordId||!word.baseCanonicalWordId||!word.senseId||!word.baseSenseId||
    !word.relationshipId||!word.familyKey||!word.approvalRef) issues.push('approved_plural_relationship_required');
  if(word.partOfSpeech!=='noun'||word.basePartOfSpeech!=='noun') issues.push('selected_noun_meanings_required');
  if(skill===IRREGULAR_PLURAL_SKILL?(!validNounNumberForms(word.numberForms)||!word.numberForms.plural.includes(word.word)||!word.numberForms.singular.includes(word.base)||word.numberForms.context.senseId!==word.senseId||word.numberForms.context.number!=='plural'||word.numberForms.context.sentence!==word.facts.dictationSentence||word.numberForms.context.targetTokenIndex!==word.facts.dictationTargetTokenIndex):!pluralSpellingApplies(word.word,word.base,pluralDefinition(skill).ending as 's'|'es'|'ies'|'ves'))
    issues.push('regular_s_spelling_required');
  if(pluralDefinition(skill).ending==='es'&&!/[szʃʒ]$/.test((word.baseFacts?.pronunciation?.ipa??'').replace(/[\/ˈˌ.\s]/g,'')))issues.push('hissing_base_sound_required');
  if(pluralDefinition(skill).ending==='ves'&&(!Array.isArray(word.acceptedSpellings)||word.acceptedSpellings.length>1||word.acceptedSpellings.some(s=>!['scarf','hoof'].includes(word.base)||s!==word.base+'s')))issues.push('reviewed_plural_variants_required');
  if(typeof word.singularSortEligible!=='boolean'||word.meaningActivity!=='match_only')
    issues.push('reviewed_plural_lesson_decisions_required');
  for(const [spelling,senseId,facts] of [[word.word,word.senseId,word.facts],[word.base,word.baseSenseId,word.baseFacts]] as const) {
    if(!facts||facts.senseId!==senseId||!facts.meaning?.trim()||!facts.spokenDivisions||
      facts.spokenDivisions.replaceAll('·','').replaceAll(' ','')!==spelling||!facts.wordSum?.trim()||
      !Array.isArray(facts.transformations)) {issues.push('selected_canonical_facts_required');continue;}
    if(!facts.pronunciation||/\d|[A-Z]/.test(facts.pronunciation.ipa)||
      !facts.pronunciation.ipa.includes('ˈ')||
      parseSyllableBreakdown(spelling,facts.spokenDivisions)?.length!==facts.pronunciation.spokenSyllableCount||
      senseSetErrors({senses:[{id:senseId,partOfSpeech:'noun',definition:facts.meaning,
      pronunciationId:facts.pronunciation?.id}],pronunciations:facts.pronunciation?[facts.pronunciation]:[]}).length)
      issues.push('complete_british_pronunciation_required');
    if(auditCanonicalMorphology({displayWord:spelling,parts:facts.parts,joins:facts.joins,linkedToFamily:true}).status!=='canonical')
      issues.push('canonical_parts_required');
    const position=facts.dictationTargetTokenIndex;
    if(!Number.isInteger(position)||position<0||!facts.dictationSentence||
      !targetOccurrences(facts.dictationSentence,spelling).includes(position))
      issues.push('exact_sentence_target_required');
  }
  return [...new Set(issues)];
}

/** One projection for every activity; full facts remain in the issued authority. */
export function pluralActivityWord(word:PluralWord,skill:PluralSkill=PLURAL_S_SKILL):Word {
  const issues=pluralWordIssues(word,skill);
  if(issues.length) throw Error(issues.join(', '));
  const fact=(wordId:string,spelling:string,facts:PluralFacts)=>({wordId,word:spelling,senseId:facts.senseId,
    definition:facts.meaning,ipa:facts.pronunciation.ipa,syllables:facts.pronunciation.spokenSyllableCount!,
    stress:facts.pronunciation.stressPattern,divisions:facts.spokenDivisions,parts:facts.parts,
    sentence:facts.dictationSentence,targetPosition:facts.dictationTargetTokenIndex});
  return {...fact(word.canonicalWordId,word.word,word.facts),id:`${word.canonicalWordId}:${word.senseId}`,
    ...(word.numberForms?{numberForms:word.numberForms}:{}),base:fact(word.baseCanonicalWordId,word.base,word.baseFacts),singularSortEligible:word.singularSortEligible,...(word.acceptedSpellings?{acceptedSpellings:word.acceptedSpellings}:{})};
}

/** Distinct spelling credit is independent of family ancestry and meaning IDs. */
export function compileCanonicalPluralLesson(words:readonly PluralWord[],assignmentKey:string,supports:readonly PluralWord[]=[],skill:PluralSkill=PLURAL_S_SKILL,buildTargetIds?:readonly string[]) {
  if(!assignmentKey||!words.length||words.length>6||
    new Set(words.map(w=>w.canonicalWordId)).size!==words.length||
    new Set(words.map(w=>w.word)).size!==words.length)
    throw Error('one_to_six_distinct_plural_words_required');
  const targets=words.map(w=>pluralActivityWord(w,skill));
  const pool=[...targets,...supports.map(w=>pluralActivityWord(w,skill))].filter((w,i,a)=>a.findIndex(other=>other.id===w.id)===i);
  const lesson=compilePluralLesson(pool,targets.map(w=>w.id),assignmentKey,buildTargetIds);
  if(!lesson.bases.length)throw Error('approved_countable_singular_support_required');
  return lesson;
}
