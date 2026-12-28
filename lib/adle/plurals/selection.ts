import {pluralDefinition,type PluralSkill} from './definition';
import 'server-only';
import type {LearningItemFact} from '../learning-items';
import {selectableLearningItems} from '../learning-items';
import {fingerprintSnapshotValue} from '../composable-lesson/canonical-fingerprint';
import {compileCanonicalPluralLesson,pluralWordIssues,type PluralWord} from './contracts';
import {ordered} from './lesson';
import {PLURAL_REFLECTION_PROMPT,validateNativePluralLesson,type NativePluralLessonV1} from './native-lesson';

export const pluralContentFingerprint=(l:Pick<NativePluralLessonV1,'assignmentKey'|'practiceDate'|'words'|'teachingContentVersion'>)=>
 fingerprintSnapshotValue({assignmentKey:l.assignmentKey,practiceDate:l.practiceDate,words:l.words,teachingContentVersion:l.teachingContentVersion});

export function selectPluralLesson(input:{pool:readonly PluralWord[];learningItems:readonly LearningItemFact[];childId:string;assignmentKey:string;date:string;allowOneWordBackup:boolean;microSkillKey?:PluralSkill}):NativePluralLessonV1 {
 const config=pluralDefinition(input.microSkillKey);
 if(input.pool.length<6||input.pool.some(w=>pluralWordIssues(w,config.skill).length)||
  new Set(input.pool.map(w=>w.canonicalWordId)).size!==input.pool.length||new Set(input.pool.map(w=>w.word)).size!==input.pool.length)throw Error('plural_reviewed_pool_required');
 const queue=selectableLearningItems(input.learningItems).filter(i=>i.childId===input.childId&&i.microSkillKey===config.skill&&i.sourceKind!=='stretch_selection');
 const chosen:LearningItemFact[]=[],seen=new Set<string>(),deferred:string[]=[];
 for(const item of queue){
  if(chosen.length===6||seen.has(item.canonicalWordId)||!input.pool.some(w=>w.canonicalWordId===item.canonicalWordId)){
   deferred.push(item.learningItemId);continue;
  }
  chosen.push(item);seen.add(item.canonicalWordId);
 }
 if(chosen.length<(input.allowOneWordBackup?1:2))throw Error('plural_insufficient_published_targets');
 const targets=chosen.map(i=>({...input.pool.find(w=>w.canonicalWordId===i.canonicalWordId)!,learningItemId:i.learningItemId}));
 const practice=ordered(input.pool.filter(w=>!seen.has(w.canonicalWordId)).sort((a,b)=>a.word.localeCompare(b.word,'en-GB')),input.assignmentKey+':practice').slice(0,6-targets.length).map(w=>({...w,learningItemId:null}));
 const words=[...targets,...practice],activity=compileCanonicalPluralLesson(words,input.assignmentKey,[],config.skill,targets.map(w=>w.canonicalWordId+':'+w.senseId));
 const body={schemaVersion:1 as const,routeId:config.route,routeKey:config.routeKey,microSkillKey:config.skill,
  assignmentKey:input.assignmentKey,practiceDate:input.date,authority:'reviewed_content' as const,words,
  targets:targets.map(w=>({canonicalWordId:w.canonicalWordId,senseId:w.senseId,learningItemId:w.learningItemId})),
  deferredLearningItemIds:deferred,teachingContentVersion:config.reading,teaching:activity.teaching,reflectionPrompt:PLURAL_REFLECTION_PROMPT as typeof PLURAL_REFLECTION_PROMPT};
 const lesson:NativePluralLessonV1={...body,contentFingerprint:pluralContentFingerprint(body)};
 if(!validateNativePluralLesson(lesson))throw Error('plural_compiled_lesson_invalid');return lesson;
}

