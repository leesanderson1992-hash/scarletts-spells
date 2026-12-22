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

// A released practice version expands coverage while old snapshots keep their flow.
import { ingMeaningWords, ingCleaverWords } from '../lib/adle/ing/activity-words';
import { initialIngProgress, ingProgressValid } from '../lib/adle/ing/progress';
import { ingActivityDeclarations, ingAssignmentItems } from '../lib/adle/ing/snapshot';
import { initialIngScrabbleBoard, moveIngTile } from '../lib/adle/ing/scrabble';
import { ingCompletionFacts } from '../lib/adle/ing/completion';
const queue = words.map((w, i) => ({learningItemId:`pending:${i}`,childId:'child',canonicalWordId:w.canonicalWordId,microSkillKey:ED_DROP_E_SKILL,itemStatus:'pending' as const,sourceKind:'verified_misspelling' as const,sourceRef:'synthetic',sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:'2026-12-22',rowStatus:'active' as const}));
import { selectIngWords } from '../lib/adle/ing/lesson';
for (const count of [1,2,4,6]) {
  const selection=selectIngWords('child',ED_DROP_E_SKILL,words,queue.slice(0,count),true,4);
  assert(selection.ok);assert.equal(selection.words.length,6);assert.equal(selection.queuedTargets.length,Math.min(count,4));
  assert.deepEqual(selection.deferredLearningItemIds,queue.slice(4,count).map(i=>i.learningItemId));
  const expanded=compileIngLesson(selection,'six-word-practice','dev_fixture',undefined,undefined,undefined,undefined,1);
  assert(validateIngLesson(expanded,true));assert.equal(ingMeaningWords(expanded).length,6);assert.equal(ingCleaverWords(expanded).length,6);
  assert.equal(ingActivityDeclarations(expanded).find(a=>a.activityId==='meaning-match')!.wordSnapshotIds.length,6);
  assert.equal(ingActivityDeclarations(expanded).filter(a=>a.activityId.startsWith('cleaver:')).length,6);
  assert.equal(ingAssignmentItems(expanded,'child','parent','2026-12-22').length,25);
  const progress=initialIngProgress(expanded);progress.stageId='reflection';progress.reflection='I kept the complete base in mind.';progress.finished=true;
  progress.meaningConnected=expanded.words.map(w=>w.canonicalWordId);
  for(const index of [1,3,5]){const w=expanded.words[index];let board=initialIngScrabbleBoard(w),retained=0;while(w.base[retained]&&w.base[retained]===w.word[retained])retained++;for(let i=retained;i<w.base.length;i++)board=moveIngTile(board,`base:${i}`,{kind:'bank'});for(let i=retained;i<w.word.length;i++)board=moveIngTile(board,`required:${i-retained}`,{kind:'slot',index:i});progress.scrabbleBoards[w.canonicalWordId]=board;progress.scrabbleComplete.push(w.canonicalWordId);}
  for(const w of expanded.words){progress.cleaverProgress[w.canonicalWordId]={revealed:true,questionShown:true,selectedOptionId:'0'};progress.coverAttempts[w.canonicalWordId]=w.word;progress.dictationValues[w.canonicalWordId]=w.word;progress.dictationChecked.push(w.canonicalWordId);}
  assert(ingProgressValid(progress,expanded));
  assert(!ingProgressValid({...progress,meaningConnected:progress.meaningConnected.slice(0,3)},expanded),'Three matches must not Finish a six-word lesson');
  const partial=structuredClone(progress);delete partial.cleaverProgress[expanded.words[5].canonicalWordId];assert(!ingProgressValid(partial,expanded),'Practice-word Cleavers are required too');
  assert.equal(ingCompletionFacts(expanded,progress).wordPolicies.filter(p=>p.learningItemTransitionEligible).length,Math.min(count,4),'Practice words cannot resolve extra pending targets');
}
assert.equal(ingMeaningWords(lesson).length,3);assert.equal(ingCleaverWords(lesson).length,1);assert(validateIngLesson(lesson,true));
const historical=selectIngWords('child',ED_DROP_E_SKILL,words,queue,true);assert(historical.ok);assert.equal(historical.queuedTargets.length,6);
console.log('Six-word Meaning Match/Cleaver, four-target cap, deferred demand, Finish completeness, target-only credit and historical compatibility passed.');
