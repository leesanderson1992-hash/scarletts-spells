import type {TeachingPageConfig} from '@/components/adle/first-impression/teaching-pages';
import type {IngSelectionResult} from './contracts';
import type {RegularIngTeachingV2} from './regular-teaching';
import type {DoublingIngTeachingV1} from './doubling-teaching';
import {compileIngLesson,validateIngLesson} from './lesson';

export type ReleasedEndingTeaching = {
 sharedPage?:TeachingPageConfig;rulePage?:TeachingPageConfig;additionalRulePage?:TeachingPageConfig;
 additionalRulePages?:TeachingPageConfig[];reflectionPrompt?:string;
 sixWordPracticeVersion?:1|2;yToIQuestionVersion?:1;teachingPagesVersion?:3;regularTeaching?:RegularIngTeachingV2;ieToYTeachingVersion?:1;doublingTeaching?:DoublingIngTeachingV1;
};

/** Runtime and preflight must hydrate the same immutable teaching projection. */
export function compileReleasedIngLesson(selection:Extract<IngSelectionResult,{ok:true}>,assignmentKey:string,teaching:ReleasedEndingTeaching){
 if(!teaching.sharedPage||!teaching.rulePage||!teaching.reflectionPrompt)return null;
 if(teaching.regularTeaching&&(!teaching.additionalRulePage||teaching.regularTeaching.version!==2))return null;
 const lesson=compileIngLesson(selection,assignmentKey,'reviewed_content',teaching.regularTeaching,teaching.teachingPagesVersion,teaching.ieToYTeachingVersion,teaching.doublingTeaching,teaching.sixWordPracticeVersion,teaching.yToIQuestionVersion);
 lesson.teaching.pages=[teaching.sharedPage,teaching.rulePage,...(teaching.teachingPagesVersion===3?teaching.additionalRulePages??[]:teaching.regularTeaching?[teaching.additionalRulePage!]:[])];
 lesson.reflectionPrompt=teaching.reflectionPrompt;
 return validateIngLesson(lesson)?lesson:null;
}
