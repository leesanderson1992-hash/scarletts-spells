import {expect,test} from '@playwright/test';
import {compileCanonicalPluralLesson,pluralWordIssues,type PluralFacts,type PluralWord} from '../../lib/adle/plurals/contracts';
import {initialPluralProgress,pluralArcheryResults,type Fact,type Progress} from '../../lib/adle/plurals/lesson';
import {pluralProgressValid,pluralProgressTransitionValid} from '../../lib/adle/plurals/progress';
import {WORDS} from '../../app/dev/adle/plurals-s/model';

// Unit fixtures carry no publication authority. Real workbook/DB closure is a separate proof.
function facts(f:Fact):PluralFacts{return {senseId:f.senseId,meaning:f.definition,
 pronunciation:{id:'fixture-pronunciation',ipa:f.ipa,spokenSyllableCount:f.syllables,stressPattern:f.stress},
 spokenDivisions:f.divisions,parts:f.parts,joins:f.parts.slice(1).map((p,i)=>({afterPartId:f.parts[i].id,beforePartId:p.id,joinType:'none'})),
 transformations:[],wordSum:f.parts.map(p=>p.sourceText).join(' + ')+' → '+f.word,
 dictationSentence:f.sentence,dictationTargetTokenIndex:f.targetPosition};}
function word(spelling:string):PluralWord{const w=WORDS.find(w=>w.word===spelling)!;return {canonicalWordId:w.wordId,word:w.word,senseId:w.senseId,
 partOfSpeech:'noun',facts:facts(w),baseCanonicalWordId:w.base.wordId,base:w.base.word,baseSenseId:w.base.senseId,basePartOfSpeech:'noun',baseFacts:facts(w.base),
 singularSortEligible:w.singularSortEligible,relationshipId:'fixture-only',familyKey:'fixture-family',meaningActivity:'match_only',approvalRef:'fixture-only',learningItemId:null};}
function fixture(){const l=compileCanonicalPluralLesson([word('books')],'fixture:plural');
 const context={lesson:l,source:'fixture-source',date:'2026-12-27'};
 const p=initialPluralProgress(l.words,l.words.map(w=>w.id),l.runId,context.source,context.date);
 return {l,context,p};}
function complete(p:Progress,l:ReturnType<typeof compileCanonicalPluralLesson>):Progress{return {...p,stage:'reflection',reflection:'Keep the whole base and add s.',
 sort:{firstChoices:Object.fromEntries(l.items.map(i=>[i.id,i.destination])),placements:Object.fromEntries(l.items.map(i=>[i.id,i.destination])),misses:{}},
 match:{connected:l.words.map(w=>w.id),misses:{}},
 archery:[{phase:'complete',roundOrder:l.choices.map(q=>q.id),roundIndex:l.choices.length,
 answers:Object.fromEntries(l.choices.map(q=>[q.id,{selectedChoiceId:q.choiceIds[q.choices.indexOf(q.answer)],correct:true}]))}],
 coverAttempts:Object.fromEntries(l.words.map(w=>[w.id,w.base.word])),dictationAttempts:Object.fromEntries(l.words.map(w=>[w.id,w.sentence]))};}

test('canonical plural compiler preserves deeper bases and selected noun identities',()=>{
 for(const name of ['books','descendants','immigrants','keys']){
  const w=word(name);expect(pluralWordIssues(w)).toEqual([]);
  const l=compileCanonicalPluralLesson([w],'fixture:'+name);
  expect(l.words[0].base.parts).toEqual(w.baseFacts.parts);
  expect(l.words[0].base.senseId).toBe(w.baseSenseId);
  expect(l.choices[0].choices).toEqual(expect.arrayContaining([w.word,w.base+"'s",w.base+'es']));
 }
 const stock=word('stocks'),l=compileCanonicalPluralLesson([stock],'fixture:equity',[word('books')]);
 expect(l.words).toHaveLength(1);expect(l.bases.map(b=>b.word)).toEqual(['book']);
 expect(l.words[0].definition).toBe('Shares in companies that people can buy and sell.');
 expect(()=>compileCanonicalPluralLesson([stock],'fixture:no-support')).toThrow('approved_countable');
 expect(()=>compileCanonicalPluralLesson([word('books'),word('books')],'fixture:duplicate')).toThrow('distinct');
});

test('canonical plural compiler blocks missing morphology, pronunciation, selected senses and context',()=>{
 const w=word('books');
 for(const changed of [{baseSenseId:'different-noun'},{partOfSpeech:'verb'},
  {facts:{...w.facts,joins:[]}},{baseFacts:{...w.baseFacts,pronunciation:{...w.baseFacts.pronunciation,stressPattern:'primary-unstressed'}}},
  {facts:{...w.facts,dictationTargetTokenIndex:999}},{word:'bookes'},
  {facts:{...w.facts,spokenDivisions:'different'}}]){
  expect(pluralWordIssues({...w,...changed} as PluralWord).length).toBeGreaterThan(0);
 }
});

test('plural checkpoints reject forged correctness, skipped activities and overwritten first attempts',()=>{
 const {l,context,p}=fixture();expect(pluralProgressValid(p,context)).toBe(true);
 expect(pluralProgressValid({...p,stage:'reflection'},context)).toBe(false);
 const completed=complete(p,l);expect(pluralProgressValid(completed,context)).toBe(true);
 const first=l.words[0].id,changed=structuredClone(completed);changed.coverAttempts[first]=l.words[0].word;
 expect(pluralProgressTransitionValid(completed,changed,context)).toBe(false);
 const wrong=structuredClone(completed),q=l.choices[0];wrong.archery[0].answers[q.id].selectedChoiceId=q.choiceIds[q.choices.indexOf(q.answer)===0?1:0];
 expect(pluralProgressValid(wrong,context)).toBe(false);
 expect(pluralProgressValid({...completed,source:'stale'},context)).toBe(false);
 expect(pluralProgressValid({...completed,date:'2999-01-01'},context)).toBe(false);
 expect(pluralProgressTransitionValid({...p,page:2},{...p,page:1},context)).toBe(true);
 const finished={...completed,finished:true,finishCount:1};expect(pluralProgressValid(finished,context)).toBe(true);
 expect(pluralProgressTransitionValid(finished,structuredClone(finished),context)).toBe(true);
 expect(pluralProgressTransitionValid(finished,{...finished,reflection:'replaced'},context)).toBe(false);
});

test('one Archery round permits wrong answers, preserves their corrections and cannot be skipped',()=>{
 const {l,context,p}=fixture(),done=complete(p,l),q=l.choices[0];
 const wrong=structuredClone(done),choice=q.choices.findIndex(c=>c!==q.answer);
 wrong.archery[0].answers[q.id]={selectedChoiceId:q.choiceIds[choice],correct:false};
 expect(pluralProgressValid({...wrong,stage:'cover'},context)).toBe(true);
 expect(pluralProgressValid({...wrong,finished:true,finishCount:1},context)).toBe(true);
 const summary=pluralArcheryResults(wrong,l);
 expect(summary).toEqual([{id:q.id,base:l.words[0].base.word,selected:q.choices[choice],correct:false,plural:q.answer}]);
 expect(pluralProgressTransitionValid(wrong,done,context)).toBe(false);
 const incomplete=structuredClone(wrong);incomplete.archery[0].phase='active';incomplete.archery[0].roundIndex=0;incomplete.archery[0].answers={};
 expect(pluralProgressValid({...incomplete,stage:'cover'},context)).toBe(false);
 // Old interrupted correction rounds remain readable, but are not required.
 const legacy={...wrong,archeryPass:1,archery:[...wrong.archery,{phase:'ready' as const,roundOrder:[],roundIndex:0,answers:{}}]};
 expect(pluralProgressValid(legacy,context)).toBe(true);
 expect(pluralArcheryResults(legacy,l)).toEqual(summary);
 expect(pluralArcheryResults(done,l)[0]).toEqual(expect.objectContaining({correct:true,selected:q.answer,plural:q.answer}));
});
