import {edSoundForSkill,isEdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import type {EdLessonWord} from '@/lib/adle/ed-sounds/lesson';

/** Editorial selection does not change the shared learner lesson pool. */
export function scopeEdBulkReview(
  skill:string,
  review:{words:readonly EdLessonWord[];blocked:readonly {wordId:string;word:string;skill:string;reason:string}[]},
  published:readonly EdLessonWord[]=[],
){
  if(!isEdSoundSkill(skill))throw Error('Choose an -ed ending sound micro-skill.');
  const sound=edSoundForSkill(skill);
  return {
    title:`The three sounds of -ed: /${sound==='id'?'ɪd':sound}/ words`,
    words:review.words.filter(word=>word.microSkillKey===skill),
    blocked:review.blocked.filter(word=>word.skill===skill),
    current:published.filter(word=>word.microSkillKey===skill),
  };
}
