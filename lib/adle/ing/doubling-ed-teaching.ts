import type {TeachingPageConfig} from '@/components/adle/first-impression/teaching-pages';
import {sharedEdIntroduction} from '../ed-sounds/lesson';

/** Owner-approved reading copy; practice and audio still use published Dictionary facts. */
export function doublingEdTeachingPages():TeachingPageConfig[]{return [sharedEdIntroduction(),{
 id:'ing-rule',type:'teaching',centered:true,morphologyLayout:'worked-rule',title:'Double the consonant and add -ed',
 paragraphs:['Sometimes, before adding -ed, we need to double the final consonant of the base word.'],
 sections:[{heading:'Double it, then add -ed',paragraphs:['We usually double the final consonant after one vowel letter when the final syllable is stressed. In a one-syllable word, this stress check is automatic.'],comparison:{columns:['Base word','Double it','Add -ed','Sound'],rows:[['hop','hopp','hopped','/t/'],['grab','grabb','grabbed','/d/'],['nod','nodd','nodded','/id/'],['admit','admitt','admitted','/id/']]}},
 {heading:'Rule breaker – The letter l',paragraphs:['In British English, we can double the final l even when the final syllable is not stressed.'],comparison:{columns:['Base word','New word'],rows:[['travel','travelled'],['cancel','cancelled'],['label','labelled']]}},
 {heading:'Three sounds, one spelling',paragraphs:['The -ed ending can still sound like /d/, /t/ or /id/, even after doubling.'],afterParagraphs:['One vowel, one consonant, stress at the end — double your friend!']}]
 },{id:'ed-no-double',type:'teaching',centered:true,morphologyLayout:'rules',calloutOpen:true,title:'When should we NOT double?',paragraphs:['Before doubling the final consonant, check for these clues.'],sections:[
 {heading:'Two vowel letters before the final consonant',paragraphs:[],ruleExample:{before:{text:'look',focus:'oo'},after:{text:'looked',focus:'oo'},note:'Two vowels together — keep one k.'}},
 {heading:'Two consonant letters at the end',paragraphs:[],ruleExample:{before:{text:'jump',focus:'mp'},after:{text:'jumped',focus:'mp'},note:'Keep the two consonants. Do not add another p.'}},
 {heading:'The final syllable is not stressed',paragraphs:[],ruleExample:{before:{text:'OP·en',focus:'en'},after:{text:'opened',focus:'n'},note:'The final beat is weak — keep one n.'}},
 {heading:'The word ends in w, x or y',paragraphs:[],ruleExample:{before:{text:'play',focus:'y'},after:{text:'played',focus:'y'},note:'Keep one y. W, x and y are not doubled.'}},
 {heading:'Final c: a separate spelling pattern',paragraphs:[],ruleExample:{before:{text:'c',focus:'c'},after:{text:'ck',focus:'k'},note:'Some words add k before -ed. Do not double c.'}}],callout:'Check the letters, listen for the stress, then decide whether to double!'
 }];}
