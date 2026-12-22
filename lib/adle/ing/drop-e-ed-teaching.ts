import type {TeachingPageConfig} from '@/components/adle/first-impression/teaching-pages';
import {sharedEdIntroduction} from '../ed-sounds/lesson';

/** Shared -ed introduction, followed by this spelling rule's reading pages. */
export function dropEEdTeachingPages():TeachingPageConfig[]{return [sharedEdIntroduction(),{
 id:'ing-rule',type:'teaching',centered:true,morphologyLayout:'rules',title:'Drop the final e before -ed',
 paragraphs:['When a base word ends in e, remove that final e before adding the suffix -ed.','The suffix is still -ed. We do not need two letters e together.'],
 sections:[{heading:'Keep the complete base in mind',paragraphs:[],comparison:{columns:['Complete base','Drop final e','Add -ed'],rows:[['bake','bak','baked'],['hope','hop','hoped'],['name','nam','named']]}}],
 callout:'bake + ed → baked. You may notice that the spelling looks like adding d, but the suffix is -ed.'
 },{id:'ed-drop-e-steps',type:'teaching',centered:true,morphologyLayout:'rules',title:'Apply the spelling rule',
 paragraphs:['Find the complete base. Check its final letter. Then build the new word.'],
 sections:[{heading:'Three simple steps',paragraphs:['1. Find the final e.','2. Remove that e.','3. Add -ed.'],comparison:{columns:['Base word','Without final e','New word'],rows:[['like','lik','liked'],['smile','smil','smiled'],['use','us','used']]}},
 {heading:'What about a base ending in ie?',paragraphs:['For -ed, remove only the final e. Keep the i.'],comparison:{columns:['Base word','Without final e','New word'],rows:[['lie','li','lied'],['tie','ti','tied']]}}],
 callout:'Keep the meaning of the complete base. The ending can sound like /t/, /d/ or /ɪd/, but we still write -ed.'
 }];}
