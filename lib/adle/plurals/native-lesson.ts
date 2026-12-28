import {pluralDefinition,isPluralSkill,type PluralDefinition,type PluralSkill} from './definition';
import type {TeachingPagesConfig} from '@/components/adle/first-impression/teaching-pages';
import {semanticJson} from '../inflection/semantic-json';
import {compileCanonicalPluralLesson,pluralWordIssues,type PluralWord} from './contracts';

export const PLURAL_REFLECTION_PROMPT='What will help you remember how to make these nouns plural?';
export interface NativePluralLessonV1 {
 schemaVersion:1;routeId:PluralDefinition['route'];routeKey:PluralDefinition['routeKey'];microSkillKey:PluralSkill;
 assignmentKey:string;practiceDate:string;authority:'reviewed_content';contentFingerprint:string;
 words:readonly PluralWord[];
 targets:readonly {canonicalWordId:string;learningItemId:string;senseId:string}[];
 deferredLearningItemIds:readonly string[];
 teachingContentVersion:PluralDefinition['reading'];
 teaching:TeachingPagesConfig;
 reflectionPrompt:typeof PLURAL_REFLECTION_PROMPT;
}
/** Client-safe structural read. The server snapshot validator also verifies its content hash. */
export function validateNativePluralLesson(value:unknown):value is NativePluralLessonV1 {
 try{
  const l=value as NativePluralLessonV1;if(!isPluralSkill(l.microSkillKey))return false;const config=pluralDefinition(l.microSkillKey);
  if(l.schemaVersion!==1||l.routeId!==config.route||l.routeKey!==config.routeKey||
   l.authority!=='reviewed_content'||!l.assignmentKey||!/^\d{4}-\d{2}-\d{2}$/.test(l.practiceDate)||
   l.words.length!==6||l.words.some(w=>pluralWordIssues(w,l.microSkillKey).length)||
   new Set(l.words.map(w=>w.canonicalWordId)).size!==6||new Set(l.words.map(w=>w.word)).size!==6||
   l.teachingContentVersion!==config.reading||!/^[a-f0-9]{64}$/.test(l.contentFingerprint)||
   l.targets.length<1||l.targets.length>6||new Set(l.targets.map(t=>t.learningItemId)).size!==l.targets.length||
   new Set(l.targets.map(t=>t.canonicalWordId)).size!==l.targets.length||l.words.filter(w=>w.learningItemId).length!==l.targets.length||
   l.targets.some(t=>!l.words.some(w=>w.canonicalWordId===t.canonicalWordId&&w.senseId===t.senseId&&w.learningItemId===t.learningItemId))||
   !Array.isArray(l.deferredLearningItemIds)||new Set(l.deferredLearningItemIds).size!==l.deferredLearningItemIds.length||
   l.deferredLearningItemIds.some(id=>typeof id!=='string'||l.targets.some(t=>t.learningItemId===id))||
   l.reflectionPrompt!==PLURAL_REFLECTION_PROMPT)return false;
  return semanticJson(l.teaching)===semanticJson(compileCanonicalPluralLesson(l.words,l.assignmentKey,[],l.microSkillKey).teaching);
 }catch{return false;}
}

export function nativePluralActivityLesson(lesson:NativePluralLessonV1){
 if(!validateNativePluralLesson(lesson))throw Error('plural_issued_lesson_invalid');
 return compileCanonicalPluralLesson(lesson.words,lesson.assignmentKey,[],lesson.microSkillKey,lesson.targets.map(w=>w.canonicalWordId+':'+w.senseId));
}
