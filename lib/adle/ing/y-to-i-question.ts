import type {DegreeQuestion} from '../inflection/contracts';
import {ED_Y_TO_I_SKILL} from './contracts';

/** The complete approved base and reviewed transformation supply the answer.
 * No per-word question or answer is stored in a workbook or Dictionary sense. */
export function yToIReasonQuestion(word:{canonicalWordId:string;microSkillKey:string;base:string;word:string;
 facts?:{transformations:readonly unknown[]}}):DegreeQuestion|null {
 if(word.microSkillKey!==ED_Y_TO_I_SKILL || !/[^aeiou]y$/i.test(word.base)
   || word.word!==word.base.slice(0,-1)+'ied'
   || !word.facts?.transformations.some(t=>t!==null && typeof t==='object' && 'type' in t && t.type==='change_final_y_to_i'))return null;
 return {id:`ed:${word.canonicalWordId}:y-to-i-reason:v1`,kind:'why',
  prompt:`Why did we change the y to i in ${word.base} before adding -ed?`,
  options:[
   {id:'1',text:'Because every base word ending in y must change y to i.'},
   {id:'0',text:'Because the letter before the y is a consonant.'},
   {id:'2',text:'Because every past-tense word must change its final letter to i.'},
  ],correctOptionId:'0',
  explanation:`In ${word.base}, ${word.base.at(-2)} is a consonant before the final y. Change y to i, then add -ed: ${word.word}.`};
}
