import {analyseDictationSentence} from '../morphology/dictation-context';
import {lessonReflectionSentenceComparison,type NormalizedLessonReflectionMistake,type NormalizedLessonReflectionSentenceComparison} from '../lesson-reflection';
import type {EdLessonV1} from './lesson';
import type {EdProgressV1} from './progress';
/** Sentence presentation is separate from the existing target-only spelling score. */
export function edReflectionModel(lesson:EdLessonV1,progress:EdProgressV1){
 const mistakes:NormalizedLessonReflectionMistake[]=[],sentenceComparisons:NormalizedLessonReflectionSentenceComparison[]=[];
 for(const word of lesson.words){
  const id=word.canonicalWordId,cover=progress.coverAttempts[id];
  if(cover&&cover.trim().toLocaleLowerCase('en-GB')!==word.word)mistakes.push({id:`cover:${id}`,attempt:cover,correctSpelling:word.word,activityLabel:'Cover Check'});
  if(!progress.dictationChecked.includes(id))continue;
  const attempt=progress.dictationValues[id],result=analyseDictationSentence(word.dictationSentence,attempt,word.dictationTargetTokenIndex);
  if(!result.targetCorrect)mistakes.push({id:`dictation:${id}`,attempt:result.targetAttemptedToken??'',correctSpelling:word.word,activityLabel:'Dictation',...(result.targetEdit?.kind==='omission'?{kind:'omission' as const}:{}),sentenceComparison:{attempt,correct:word.dictationSentence}});
  const comparison=lessonReflectionSentenceComparison({id,attempt,correct:word.dictationSentence});if(comparison)sentenceComparisons.push(comparison);
 }
 return {mistakes,sentenceComparisons};
}
