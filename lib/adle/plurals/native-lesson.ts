import type {TeachingPagesConfig} from '@/components/adle/first-impression/teaching-pages';
import {semanticJson} from '../inflection/semantic-json';
import {PLURAL_S_ROUTE,PLURAL_S_ROUTE_KEY,PLURAL_S_SKILL,compileCanonicalPluralLesson,pluralWordIssues,type PluralWord} from './contracts';

export const PLURAL_REFLECTION_PROMPT='What will help you remember how to make these nouns plural?';
export interface NativePluralLessonV1 {
 schemaVersion:1;routeId:typeof PLURAL_S_ROUTE;routeKey:typeof PLURAL_S_ROUTE_KEY;microSkillKey:typeof PLURAL_S_SKILL;
 assignmentKey:string;practiceDate:string;authority:'reviewed_content';contentFingerprint:string;
 words:readonly PluralWord[];
 targets:readonly {canonicalWordId:string;learningItemId:string;senseId:string}[];
 deferredLearningItemIds:readonly string[];
 teachingContentVersion:'plural_s_reading_v1';
 teaching:TeachingPagesConfig;
 reflectionPrompt:typeof PLURAL_REFLECTION_PROMPT;
}
/** Client-safe structural read. The server snapshot validator also verifies its content hash. */
export function validateNativePluralLesson(value:unknown):value is NativePluralLessonV1 {
 try{
  const l=value as NativePluralLessonV1;
  if(l.schemaVersion!==1||l.routeId!==PLURAL_S_ROUTE||l.routeKey!==PLURAL_S_ROUTE_KEY||l.microSkillKey!==PLURAL_S_SKILL||
   l.authority!=='reviewed_content'||!l.assignmentKey||!/^\d{4}-\d{2}-\d{2}$/.test(l.practiceDate)||
   l.words.length!==6||l.words.some(w=>pluralWordIssues(w).length)||
   new Set(l.words.map(w=>w.canonicalWordId)).size!==6||new Set(l.words.map(w=>w.word)).size!==6||
   l.teachingContentVersion!=='plural_s_reading_v1'||!/^[a-f0-9]{64}$/.test(l.contentFingerprint)||
   l.targets.length<1||l.targets.length>6||new Set(l.targets.map(t=>t.learningItemId)).size!==l.targets.length||
   new Set(l.targets.map(t=>t.canonicalWordId)).size!==l.targets.length||l.words.filter(w=>w.learningItemId).length!==l.targets.length||
   l.targets.some(t=>!l.words.some(w=>w.canonicalWordId===t.canonicalWordId&&w.senseId===t.senseId&&w.learningItemId===t.learningItemId))||
   !Array.isArray(l.deferredLearningItemIds)||new Set(l.deferredLearningItemIds).size!==l.deferredLearningItemIds.length||
   l.deferredLearningItemIds.some(id=>typeof id!=='string'||l.targets.some(t=>t.learningItemId===id))||
   l.reflectionPrompt!==PLURAL_REFLECTION_PROMPT)return false;
  return semanticJson(l.teaching)===semanticJson(compileCanonicalPluralLesson(l.words,l.assignmentKey).teaching);
 }catch{return false;}
}

export function nativePluralActivityLesson(lesson:NativePluralLessonV1){
 if(!validateNativePluralLesson(lesson))throw Error('plural_issued_lesson_invalid');
 return compileCanonicalPluralLesson(lesson.words,lesson.assignmentKey);
}
