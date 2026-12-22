import type {TeachingPageConfig} from '@/components/adle/first-impression/teaching-pages';
import {sharedEdIntroduction} from '../ed-sounds/lesson';
/** Owner-supplied Regular -ed copy; static examples are not lesson assignments. */
export function regularEdTeachingPages():TeachingPageConfig[]{return [sharedEdIntroduction(),{
 id:'ing-rule',type:'teaching',centered:true,morphologyLayout:'rules',title:'Keep the base word!',
 paragraphs:['When adding the suffix -ed, we can often keep the base word exactly as it is.',"We don't need to remove, change or double any letters. We simply add -ed to the end."],
 sections:[{heading:'Keep it. Add it. Done!',paragraphs:[],comparison:{columns:['Base word','Suffix','New word','Sound'],rows:[['jump','ed','jumped','/t/'],['clean','ed','cleaned','/d/'],['want','ed','wanted','/id/'],['play','ed','played','/d/']]}}],
 callout:'Did you notice? The suffix -ed can sound like /d/, /t/ or /id/. Even though the sound changes, the spelling stays the same!'
},{id:'ed-regular-clues',type:'teaching',centered:true,morphologyLayout:'rules',title:'When can we keep the base word?',paragraphs:['Look carefully at the letters at the end of the base word. There are some useful clues that tell us we can simply add -ed.'],sections:[
 {heading:'Two consonant letters at the end',paragraphs:[],comparison:{columns:['Base word','New word'],rows:[['jump','jumped'],['wash','washed'],['land','landed']]}},
 {heading:'Two vowel letters before the final consonant',paragraphs:[],comparison:{columns:['Base word','New word'],rows:[['rain','rained'],['need','needed'],['look','looked']]}},
 {heading:'A vowel letter followed by y',paragraphs:[],comparison:{columns:['Base word','New word'],rows:[['play','played'],['stay','stayed'],['enjoy','enjoyed']]}}
 ],callout:'Top tip: Before adding -ed, check whether you need to drop an e, change a y to an i or double a consonant. If no spelling change is needed, keep the base word exactly as it is and add -ed!'}];}
