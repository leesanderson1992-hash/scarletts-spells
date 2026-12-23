import type {TeachingPageConfig} from '@/components/adle/first-impression/teaching-pages';
import {sharedEdIntroduction} from '../ed-sounds/lesson';

/** Owner-approved reading copy; practice and audio still use published Dictionary facts. */
export function doublingEdTeachingPages():TeachingPageConfig[]{return [sharedEdIntroduction(),{
 id:'ing-rule',type:'teaching',centered:true,morphologyLayout:'worked-rule',title:'Double the consonant and add -ed',
 paragraphs:['Sometimes, before adding -ed, we need to double the final consonant of the base word.'],
 sections:[{heading:'Check these three clues',paragraphs:['There is one vowel letter before the final consonant.','The word ends in one consonant letter.','The final syllable is stressed. In a one-syllable word, this is automatic.']},
 {heading:'Double it, then add -ed',paragraphs:[],comparison:{columns:['Base word','Double the consonant','Add -ed','Ending sound'],rows:[['hop','hopp','hopped','/t/'],['grab','grabb','grabbed','/d/'],['nod','nodd','nodded','/id/'],['admit','admitt','admitted','/id/']]}},
 {heading:'Three sounds, one spelling',paragraphs:['Notice that -ed can still make the /d/, /t/ or /id/ sound, even when we double the consonant.'],afterParagraphs:['One vowel, one consonant, stress at the end — double your friend!']}]
 },{id:'ed-no-double',type:'teaching',centered:true,morphologyLayout:'rules',calloutOpen:true,title:'When should we NOT double?',paragraphs:['Before doubling the final consonant, check for these clues.'],sections:[
 {heading:'Two vowel letters before the final consonant',paragraphs:[],comparison:{columns:['Base word','New word'],rows:[['need','needed'],['look','looked'],['clean','cleaned']]}},
 {heading:'Two consonant letters at the end',paragraphs:[],comparison:{columns:['Base word','New word'],rows:[['jump','jumped'],['pull','pulled'],['end','ended']]}},
 {heading:'The final syllable is not stressed',paragraphs:[],comparison:{columns:['Base word and stress','New word'],rows:[['OP·en','opened'],['VIS·it','visited'],['HAP·pen','happened']]}},
 {heading:'The word ends in w, x or y',paragraphs:['These letters are not doubled.'],comparison:{columns:['Base word','New word'],rows:[['allow','allowed'],['mix','mixed'],['play','played']]}},
 {heading:'Rule breaker – The letter l',paragraphs:['In British English, we can double the final l even when the final syllable is not stressed.'],comparison:{columns:['Base word','New word'],rows:[['travel','travelled'],['cancel','cancelled'],['label','labelled']]}},
 {heading:'Teacher note',paragraphs:['Words ending in c follow a separate spelling pattern.']}],callout:'Check the letters, listen for the stress, then decide whether to double!'
 }];}
