import type {MultiSenseCsvBundle} from './multi-sense-csv';
import type {EdWordFacts,EdLessonWord} from '@/lib/adle/ed-sounds/lesson';
import {edLessonWordIssues} from '@/lib/adle/ed-sounds/lesson';
import {ED_SKILL_FOR_SOUND,edSoundFromIpa,type EdFunction,type EdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import {auditCanonicalMorphology} from './canonical-morphology';
import {parseSyllableBreakdown} from './authoring';
export {edSoundFromIpa};
export const edVerbPartOfSpeech=(pos:string)=>['verb','verb past tense','verb past participle'].includes(pos);
/** This is grammatical context, not an additional Dictionary definition. */
export function edFunctionFromContext(pos:string,sentence:string,targetIndex:number):EdFunction|null{
 if(pos==='adjective')return 'adjective';if(!edVerbPartOfSpeech(pos))return null;
 if(pos==='verb past tense')return 'past_tense';if(pos==='verb past participle')return 'past_participle';
 if(!sentence.trim()||targetIndex<0)return null;
 const before=sentence.toLowerCase().trim().split(/\s+/).slice(0,targetIndex).map(w=>w.replace(/^[^a-z]+|[^a-z]+$/g,''));
 const auxiliary=['have','has','had','been','is','am','are','was','were','be','being'];
 const tail=[...before];while(['just','already','never','not','recently'].includes(tail.at(-1)??''))tail.pop();
 if(auxiliary.includes(tail.at(-1)??''))return 'past_participle';
 return before.some(w=>auxiliary.includes(w))?null:'past_tense';
}
export function edCanonicalFactIssues(bundle:MultiSenseCsvBundle,senseId:string,divisions:string):string[]{
 const s=bundle.senseSet.senses.find(s=>s.id===senseId),a=bundle.analyses.find(a=>a.senseId===senseId),p=bundle.senseSet.pronunciations.find(p=>p.id===s?.pronunciationId);const issues:string[]=[];
 if(!s)return ['The selected meaning is missing.'];
 if(!p?.ipa)issues.push('Review the selected British pronunciation.');
 if(!s.dictationSentence||!Number.isInteger(s.dictationTargetTokenIndex))issues.push('Add the selected meaning’s sentence and target position.');
 if(p&&p.stressPattern.split('-').length!==p.spokenSyllableCount)issues.push('Stress must have one value for each spoken syllable.');
 if(!p||parseSyllableBreakdown(bundle.displayWord,divisions)?.length!==p.spokenSyllableCount)issues.push('Review the spoken divisions and syllable count.');
 if(!a)issues.push('Review canonical word parts.');else{const audit=auditCanonicalMorphology({displayWord:bundle.displayWord,parts:a.parts,joins:a.joins,linkedToFamily:!!a.familyKey||!!a.familyLinks?.length});if(audit.status!=='canonical')issues.push(audit.reason);}
 return issues;
}
export function edCanonicalFacts(bundle:MultiSenseCsvBundle,senseId:string,divisions:string):EdWordFacts|null{
 const s=bundle.senseSet.senses.find(s=>s.id===senseId),a=bundle.analyses.find(a=>a.senseId===senseId),p=bundle.senseSet.pronunciations.find(p=>p.id===s?.pronunciationId);
 if(!s||!a||!p?.ipa||!s.dictationSentence||!Number.isInteger(s.dictationTargetTokenIndex)||p.stressPattern.split('-').length!==p.spokenSyllableCount||parseSyllableBreakdown(bundle.displayWord,divisions)?.length!==p.spokenSyllableCount||auditCanonicalMorphology({displayWord:bundle.displayWord,parts:a.parts,joins:a.joins,linkedToFamily:!!a.familyKey||!!a.familyLinks?.length}).status!=='canonical')return null;
 return {senseId:s.id,meaning:s.definition,pronunciation:p,spokenDivisions:divisions,parts:a.parts,joins:a.joins,transformations:a.transformations,wordSum:a.wordSum,dictationSentence:s.dictationSentence,dictationTargetTokenIndex:s.dictationTargetTokenIndex!};
}
export function generateEdWord(input:{bundle:MultiSenseCsvBundle;senseId:string;divisions:string;baseBundle:MultiSenseCsvBundle;baseSenseId:string;baseDivisions:string;skill:EdSoundSkill;approvalRef:string;grammaticalFunction?:EdFunction}):EdLessonWord|null{
 const facts=edCanonicalFacts(input.bundle,input.senseId,input.divisions),baseFacts=edCanonicalFacts(input.baseBundle,input.baseSenseId,input.baseDivisions);
 const baseSource=facts?.parts.filter(p=>p.kind==='base').at(-1)?.sourceText;
 const sense=input.bundle.senseSet.senses.find(s=>s.id===input.senseId),sound=facts?edSoundFromIpa(facts.pronunciation.ipa,baseSource):null;
 if(!facts||!baseFacts||!sense||!sound||ED_SKILL_FOR_SOUND[sound]!==input.skill||!facts.parts.some(p=>p.kind==='suffix'&&p.sourceText==='ed')||facts.parts.at(-1)?.sourceText!=='ed')return null;
 const grammaticalFunction=input.grammaticalFunction??edFunctionFromContext(sense.partOfSpeech,facts.dictationSentence,facts.dictationTargetTokenIndex);if(!grammaticalFunction)return null;
 const word:EdLessonWord={canonicalWordId:input.bundle.wordId,baseSource,senseId:facts.senseId,pronunciationId:facts.pronunciation.id,pronunciationIpa:facts.pronunciation.ipa,spokenSyllableCount:facts.pronunciation.spokenSyllableCount!,baseSpokenSyllableCount:baseFacts.pronunciation.spokenSyllableCount!,
 endingSyllableCount:sound==='id'?1:0,word:input.bundle.displayWord.toLowerCase(),meaning:facts.meaning,sound,microSkillKey:input.skill,dictationSentence:facts.dictationSentence,dictationTargetTokenIndex:facts.dictationTargetTokenIndex,approvalRef:input.approvalRef,facts,baseFacts,baseCanonicalWordId:input.baseBundle.wordId,base:input.baseBundle.displayWord.toLowerCase(),stem:input.bundle.displayWord.toLowerCase().slice(0,-2),grammaticalFunction,learningItemId:null};
 return edLessonWordIssues(word).length?null:word;
}
