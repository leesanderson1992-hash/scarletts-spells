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

// Eligibility must preserve spelling changes already present inside the base.
import {evaluateLessonCandidate,type CandidateInput} from '../lib/teaching-dictionary-manager/lesson-candidate';
import {canonicalWordSum,type CanonicalPart} from '../lib/teaching-dictionary-manager/canonical-morphology';
const deepParts:CanonicalPart[]=[
 {id:'simple',kind:'base',sourceText:'simple',surfaceText:'simpl',gloss:'Easy to understand.',displayRange:{start:0,end:5}},
 {id:'ify',kind:'suffix',sourceText:'ify',surfaceText:'ifi',gloss:'make or cause to become',displayRange:{start:5,end:8}},
 {id:'ed',kind:'suffix',sourceText:'ed',surfaceText:'ed',gloss:'this action happened in the past',displayRange:{start:8,end:10}},
];
const deep:CandidateInput={wordId:'synthetic:simplified',displayWord:'simplified',skillKey:ED_Y_TO_I_SKILL,senseId:'verb',
 senseSet:{senses:[{id:'verb',definition:'Made something easier to understand.',partOfSpeech:'verb',pronunciationId:'gb',dictationSentence:'We simplified it.',dictationTargetTokenIndex:1}],pronunciations:[{id:'gb',ipa:'/ˈsɪmplɪfaɪd/',spokenSyllableCount:3,stressPattern:'primary-unstressed-unstressed'}]},
 morphology:{analysisStatus:'approved',reviewStatus:'approved_for_first_exposure',parts:deepParts,joins:[{afterPartId:'simple',beforePartId:'ify',joinType:'none'},{afterPartId:'ify',beforePartId:'ed',joinType:'none'}],wordSum:canonicalWordSum(deepParts,'simplified'),transformations:[{type:'drop_final_e',sourcePartId:'simple',sourceText:'simple',surfaceText:'simpl',explanation:'Remove final e before ify.'},{type:'change_final_y_to_i',sourcePartId:'ify',sourceText:'ify',surfaceText:'ifi',explanation:'Change final y to i before ed.'}]},
 familyLinks:[{sense_id:'verb',family_key:'simple',component_part_id:'simple',relationship_kind:'derived'}]};
assert.equal(evaluateLessonCandidate(deep).status,'ready');
assert.equal(evaluateLessonCandidate({...deep,familyLinks:[]}).status,'needs_facts');
assert.notEqual(evaluateLessonCandidate({...deep,displayWord:'simpleified'}).status,'ready');
console.log('Derived Y-to-I eligibility preserves earlier canonical spelling changes.');
