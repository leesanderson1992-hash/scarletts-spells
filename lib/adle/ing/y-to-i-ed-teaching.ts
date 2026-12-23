import type {TeachingPageConfig} from '@/components/adle/first-impression/teaching-pages';
import {sharedEdIntroduction} from '../ed-sounds/lesson';

/** Static rule copy; playable examples are resolved from published Dictionary facts. */
export function yToIEdTeachingPages():TeachingPageConfig[]{return [sharedEdIntroduction(),{
 id:'ing-rule',type:'teaching',centered:true,morphologyLayout:'rules',title:'Change y to i and add -ed',
 paragraphs:['When a base word ends in a consonant followed by y, change the y to i before adding -ed.','Keep the rest of the complete base word. The ending is still the suffix -ed.'],
 sections:[{heading:'Find it. Change it. Add it.',paragraphs:[],comparison:{columns:['Base word','Change y to i','Add -ed'],rows:[['copy','copi','copied'],['cry','cri','cried'],['try','tri','tried'],['reply','repli','replied']]}}],
 callout:'The spelling changes, but we do not add another spoken syllable. Read the complete word naturally.'
},{id:'ed-y-to-i-clues',type:'teaching',centered:true,morphologyLayout:'rules',title:'Check the letter before y',paragraphs:['Look at the complete base before choosing the spelling rule.'],sections:[
 {heading:'Consonant + y: change y to i',paragraphs:['Copy ends in p + y. Change y to i, then add -ed.'],comparison:{columns:['Base word','New word'],rows:[['copy','copied'],['carry','carried']] }},
 {heading:'Vowel + y: keep the y',paragraphs:['Play ends in a + y. Keep every base letter and add -ed.'],comparison:{columns:['Base word','New word'],rows:[['play','played'],['stay','stayed']] }},
 {heading:'Adding -ing? Keep the y',paragraphs:['This is a different ending. We keep y before -ing.'],comparison:{columns:['Base word','With -ed','With -ing'],rows:[['copy','copied','copying'],['cry','cried','crying']]}}
 ],callout:'Find the base, check the letter before y, then choose the ending.'}];}
