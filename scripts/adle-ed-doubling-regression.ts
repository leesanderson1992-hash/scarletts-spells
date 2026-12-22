import assert from 'node:assert/strict';
import {reviewedEdDoublingPattern} from '../lib/adle/ing/doubling';
import {ED_DOUBLING_SKILL} from '../lib/adle/ing/contracts';
import {ingPreviewPool} from '../lib/adle/ing/preview-fixture';
import {selectIngWords,compileIngLesson,validateIngLesson} from '../lib/adle/ing/lesson';
import {ingMeaningWords,ingCleaverWords,ingBuildWords,ingTargetLimit} from '../lib/adle/ing/activity-words';
import {initialIngProgress,ingProgressValid} from '../lib/adle/ing/progress';
const pronunciation=(n:number,stressPattern:string)=>({spokenSyllableCount:n,stressPattern});
for(const word of ['hop','grab','nod','wrap'])assert.equal(reviewedEdDoublingPattern(word,pronunciation(1,'primary')),'short_cvc');
assert.equal(reviewedEdDoublingPattern('equip',pronunciation(2,'unstressed-primary')),'stressed_final_syllable');
assert.equal(reviewedEdDoublingPattern('permit',pronunciation(2,'unstressed-primary')),'stressed_final_syllable');
for(const word of ['travel','cancel','label','model'])assert.equal(reviewedEdDoublingPattern(word,pronunciation(2,'primary-unstressed')),'british_final_l');
for(const [word,n,stress]of [['look',1,'primary'],['rain',1,'primary'],['visit',2,'primary-unstressed'],['open',2,'primary-unstressed'],['fix',1,'primary'],['play',1,'primary']] as const)assert.equal(reviewedEdDoublingPattern(word,pronunciation(n,stress)),undefined);
const pool=ingPreviewPool(ED_DOUBLING_SKILL);
const queue=pool.map((w,i)=>({learningItemId:`test:${i}`,childId:'test',canonicalWordId:w.canonicalWordId,microSkillKey:ED_DOUBLING_SKILL,itemStatus:'pending' as const,sourceKind:'verified_misspelling' as const,sourceRef:'synthetic',sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:'2026-12-23',rowStatus:'active' as const}));
for(let n=1;n<=6;n++){
 const selection=selectIngWords('test',ED_DOUBLING_SKILL,pool,queue.slice(0,n),true,ingTargetLimit({sixWordPracticeVersion:2}));assert(selection.ok);
 const lesson=compileIngLesson(selection,`test:${n}`,'dev_fixture',undefined,3,undefined,undefined,2);assert(validateIngLesson(lesson,true));
 assert.equal(lesson.queuedTargets.length,n);assert.equal(ingMeaningWords(lesson).length,6);assert.equal(ingCleaverWords(lesson).length,6);assert.equal(ingBuildWords(lesson).length,Math.max(4,n));
 assert(lesson.queuedTargets.every(t=>ingBuildWords(lesson).some(w=>w.canonicalWordId===t.canonicalWordId)));
 assert(ingProgressValid(initialIngProgress(lesson),lesson));
 assert.equal(lesson.teaching.pages[0].id,'why-ed');assert.equal(lesson.teaching.pages.length,3);
}
assert.equal(ingTargetLimit({sixWordPracticeVersion:1}),4);
console.log('Doubling -ed base stress, British L, six targets, Build coverage and historical target limit passed.');
