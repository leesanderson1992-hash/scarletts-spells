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

// Browser workbook approval must not invoke a target-only -ing stress recipe.
import {usesIngOverviewRecipe} from '../lib/teaching-dictionary-manager/ing-overview-recipe';
assert.equal(usesIngOverviewRecipe(ED_DOUBLING_SKILL),false);
assert.equal(usesIngOverviewRecipe('D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT'),true);
import {evaluateLessonCandidate,type CandidateInput} from '../lib/teaching-dictionary-manager/lesson-candidate';
import {generateIngWordFromOverview} from '../lib/teaching-dictionary-manager/ing-overview-recipe';
const candidate:CandidateInput={wordId:'00000000-0000-4000-8000-000000000001',displayWord:'hopped',skillKey:ED_DOUBLING_SKILL,senseId:'verb',senseSet:{senses:[{id:'verb',definition:'Made a short jump.',partOfSpeech:'verb',pronunciationId:'uk',dictationSentence:'We hopped home.',dictationTargetTokenIndex:1}],pronunciations:[{id:'uk',ipa:'ˈhɒpt',spokenSyllableCount:1,stressPattern:'primary'}]},morphology:{analysisStatus:'approved',reviewStatus:'approved_for_first_exposure',wordSum:'hop + ed → hopped',parts:[{id:'base',kind:'base',sourceText:'hop',surfaceText:'hopp',gloss:'To make a short jump.',displayRange:{start:0,end:4}},{id:'ending',kind:'suffix',sourceText:'ed',surfaceText:'ed',gloss:'this action happened in the past',displayRange:{start:4,end:6}}],joins:[{afterPartId:'base',beforePartId:'ending',joinType:'none'}],transformations:[{type:'double_final_consonant',sourcePartId:'base',sourceText:'hop',surfaceText:'hopp',explanation:'Double final p.'}]},familyLinks:[{sense_id:'verb',family_key:'hop',component_part_id:'base',relationship_kind:'regular_inflection'}]};
assert.equal(evaluateLessonCandidate(candidate).status,'ready');
assert.equal(generateIngWordFromOverview({...candidate,provenance:{sourceName:'Synthetic regression',sourceUrl:null}}).status,'needs_facts');
// Approval uses canonical eligibility above; publication separately verifies base stress.
