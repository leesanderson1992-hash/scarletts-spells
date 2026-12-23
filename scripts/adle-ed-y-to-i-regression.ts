import assert from 'node:assert/strict';
import {ED_Y_TO_I_SKILL,ingStem,ingWordBlockers} from '../lib/adle/ing/contracts';
import {ingPreviewPool} from '../lib/adle/ing/preview-fixture';
import {selectIngWords,compileIngLesson,validateIngLesson} from '../lib/adle/ing/lesson';
import {ingMeaningWords,ingCleaverWords,ingBuildWords,ingTargetLimit} from '../lib/adle/ing/activity-words';
import {initialIngProgress,ingProgressValid} from '../lib/adle/ing/progress';
import {usesIngOverviewRecipe} from '../lib/teaching-dictionary-manager/ing-overview-recipe';
assert.equal(ingStem('copy','y_to_i'),'copi');
assert.equal(ingStem('dissatisfy','y_to_i'),'dissatisfi');
assert.equal(usesIngOverviewRecipe(ED_Y_TO_I_SKILL),false);
const pool=ingPreviewPool(ED_Y_TO_I_SKILL);
const queue=pool.map((w,i)=>({learningItemId:`test:${i}`,childId:'test',canonicalWordId:w.canonicalWordId,microSkillKey:ED_Y_TO_I_SKILL,itemStatus:'pending' as const,sourceKind:'verified_misspelling' as const,sourceRef:'synthetic',sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:'2026-12-23',rowStatus:'active' as const}));
for(let n=1;n<=6;n++){
 const selection=selectIngWords('test',ED_Y_TO_I_SKILL,pool,queue.slice(0,n),true,ingTargetLimit({sixWordPracticeVersion:2}));assert(selection.ok);
 const lesson=compileIngLesson(selection,`test:${n}`,'dev_fixture',undefined,3,undefined,undefined,2);assert(validateIngLesson(lesson,true));
 assert.equal(lesson.queuedTargets.length,n);assert.equal(ingMeaningWords(lesson).length,6);assert.equal(ingCleaverWords(lesson).length,6);assert.equal(ingBuildWords(lesson).length,Math.max(4,n));
 assert(lesson.queuedTargets.every(t=>ingBuildWords(lesson).some(w=>w.canonicalWordId===t.canonicalWordId)));
 assert(ingProgressValid(initialIngProgress(lesson),lesson));
 assert.equal(lesson.teaching.pages[0].id,'why-ed');assert.equal(lesson.teaching.pages.length,3);
}
assert.equal(ingTargetLimit({sixWordPracticeVersion:1}),4);

assert(ingWordBlockers({...pool[0],base:'play',word:'plaied'},true).includes('y_to_i_condition_invalid'));
console.log('Y-to-I six-word selection, all targets, Build coverage, canonical rule and historical target limit passed.');
