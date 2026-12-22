import assert from 'node:assert/strict';
import {ED_DROP_E_SKILL, ED_REGULAR_SKILL,wordEnding,ingWordBlockers,type IngDictionaryWordV1} from '../lib/adle/ing/contracts';
import {compileIngLesson,validateIngLesson} from '../lib/adle/ing/lesson';
import {buildIngReleasePackage} from '../lib/adle/ing/release';

const bases=['bake','care','hope','smile','lie','tie'];
const words:IngDictionaryWordV1[]=bases.map((base,i)=>({canonicalWordId:`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,microSkillKey:ED_DROP_E_SKILL,base,word:base.slice(0,-1)+'ed',meaning:'A past action.',dictationSentence:`We ${base.slice(0,-1)}ed yesterday.`,audioText:`We ${base.slice(0,-1)}ed yesterday.`,rowStatus:'active',reviewStatus:'approved_for_first_exposure',reviewerRef:'synthetic regression',approvalRef:'synthetic regression',sourceRefs:['synthetic regression']}));
assert.equal(wordEnding(ED_DROP_E_SKILL),'ed');assert.equal(wordEnding(ED_REGULAR_SKILL),'ed');assert.equal(wordEnding('D4_INF_ING_ENDINGS_DROP_E'),'ing');
for(const w of words){assert.deepEqual(ingWordBlockers(w,true),[]);assert(ingWordBlockers(w).includes('ed_canonical_function_required'));assert(ingWordBlockers({...w,word:w.base+'ed'},true).includes('transformation_invalid'));}
assert(ingWordBlockers({...words[0],microSkillKey:'D4_INF_ING_ENDINGS_DROP_E',base:'lie',word:'ling'},true).includes('drop_e_condition_invalid'));
const selected=words.map((w,i)=>({...w,learningItemId:i===0?'synthetic-queue':null}));const lesson=compileIngLesson({ok:true,words:selected,queuedTargets:[{canonicalWordId:words[0].canonicalWordId,learningItemId:'synthetic-queue'}],deferredLearningItemIds:[]},'synthetic-drop-e','dev_fixture');assert(validateIngLesson(lesson,true));assert.equal(lesson.teaching.pages.length,3);assert.equal(lesson.teaching.pages[0].id,'why-ed');assert(!lesson.teaching.pages.slice(1).some(p=>JSON.stringify(p).includes('-ing')));assert.throws(()=>buildIngReleasePackage(words,'synthetic',['synthetic']));
console.log('Drop-e -ed engine: correct ending, lie/tie retained, wrong spelling rejected, canonical facts required, three -ed pages, no unreviewed publication.');
