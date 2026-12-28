import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pluralSpellingApplies} from '../lib/adle/plurals/definition';
import {compileCanonicalPluralLesson,type PluralFacts,type PluralWord} from '../lib/adle/plurals/contracts';
import {initialPluralProgress,pluralScore,reflectionModel} from '../lib/adle/plurals/lesson';
import {pluralProgressValid,pluralProgressTransitionValid} from '../lib/adle/plurals/progress';
import {initialIngScrabbleBoard,modelIngScrabbleBoard,ingScrabbleSpelling} from '../lib/adle/ing/scrabble';
import {acceptedDictationSentence,analyseDictationSentence} from '../lib/adle/morphology/dictation-context';

const skill='D4_INF_PLURALS_VES';
const pairs=[['scarf','scarves','skɑːf','skɑːvz'],['hoof','hooves','huːf','huːvz'],['knife','knives','naɪf','naɪvz'],['leaf','leaves','liːf','liːvz'],['wife','wives','waɪf','waɪvz'],['life','lives','laɪf','laɪvz']];
const words:PluralWord[]=pairs.map(([base,word,baseIpa,ipa])=>{
 const facts=(plural:boolean):PluralFacts=>{const spelling=plural?word:base,stem=base.endsWith('fe')?base.slice(0,-2)+'v':base.slice(0,-1)+'v';return {senseId:'noun',meaning:plural?'More than one '+base+'.':'One '+base+'.',pronunciation:{id:'uk',ipa:'/ˈ'+(plural?ipa:baseIpa)+'/',spokenSyllableCount:1,stressPattern:'primary'},spokenDivisions:spelling,parts:[{id:'base',kind:'base',sourceText:base,surfaceText:plural?stem:base,gloss:'One '+base+'.',displayRange:{start:0,end:plural?stem.length:base.length}},...(plural?[{id:'ending',kind:'suffix' as const,sourceText:'es',surfaceText:'es',gloss:'more than one',displayRange:{start:stem.length,end:word.length}}]:[])],joins:plural?[{afterPartId:'base',beforePartId:'ending',joinType:'none'}]:[],transformations:plural?[{type:base.endsWith('fe')?'change_final_fe_to_v':'change_final_f_to_v',sourcePartId:'base',sourceText:base,surfaceText:stem,explanation:'Change f or fe to v before es.'}]:[],wordSum:plural?base+' + es → '+word:base+' → '+base,dictationSentence:'We saw '+spelling+'.',dictationTargetTokenIndex:2};};
 return {canonicalWordId:randomUUID(),word,senseId:'noun',partOfSpeech:'noun',facts:facts(true),baseCanonicalWordId:randomUUID(),base,baseSenseId:'noun',basePartOfSpeech:'noun',baseFacts:facts(false),singularSortEligible:true,relationshipId:randomUUID(),familyKey:base+'_family',meaningActivity:'match_only',approvalRef:'disposable:approved',learningItemId:randomUUID(),acceptedSpellings:['scarf','hoof'].includes(base)?[base+'s']:[]};
});
for(const w of words)assert(pluralSpellingApplies(w.word,w.base,'ves'));
for(const [word,base]of [['roofs','roof'],['cliffs','cliff'],['gloves','glove'],['knifes','knife']])assert(!pluralSpellingApplies(word,base,'ves'));
for(let n=1;n<=6;n++){
 const selected=words.map((w,i)=>({...w,learningItemId:i<n?w.learningItemId:null}));
 const lesson=compileCanonicalPluralLesson(selected,'ves-proof-'+n,[],skill,selected.slice(0,n).map(w=>w.canonicalWordId+':'+w.senseId));
 assert.equal(lesson.ending,'ves');assert.equal(lesson.buildWords.length,Math.max(3,n));assert.equal(lesson.teaching.pages[1].pluralReading,'ves-transform');
 for(const q of lesson.choices){const w=lesson.words.find(w=>w.id===q.id)!;assert.equal(q.choices.length,3);assert.equal(new Set(q.choices).size,3);assert(q.choices.includes(w.word));for(const alias of w.acceptedSpellings??[])assert(!q.choices.includes(alias));}
 const p=initialPluralProgress(lesson.words,lesson.words.map(w=>w.id),lesson.runId,'source','2026-12-28'),ctx={lesson,source:'source',date:'2026-12-28'};assert(pluralProgressValid(p,ctx));
 for(const item of lesson.items){p.sort.firstChoices[item.id]=item.destination;p.sort.placements[item.id]=item.destination;}p.match.connected=lesson.words.map(w=>w.id);p.stage='activity:build';assert(pluralProgressValid(p,ctx));assert(!pluralProgressValid({...p,stage:'activity:archery'},ctx));
 for(const w of lesson.buildWords){const bw={canonicalWordId:w.wordId,base:w.base.word,word:w.word};assert.equal(ingScrabbleSpelling(initialIngScrabbleBoard(bw)),w.base.word);p.build!.boards[w.id]=modelIngScrabbleBoard(bw);p.build!.completed.push(w.id);}p.stage='activity:archery';assert(pluralProgressValid(p,ctx));assert(pluralProgressTransitionValid(p,structuredClone(p),ctx));const forged=structuredClone(p);forged.build!.completed.pop();assert(!pluralProgressTransitionValid(p,forged,ctx));
}
const l=compileCanonicalPluralLesson(words,'ves-variants',[],skill),p=initialPluralProgress(l.words,l.words.map(w=>w.id),l.runId,'source','2026-12-28');for(const w of l.words){const spelling=w.acceptedSpellings?.[0]??w.word;p.coverAttempts[w.id]=spelling;p.dictationAttempts[w.id]='we saw '+spelling;}
assert.equal(pluralScore(p,l.words).coverFirstCorrect,6);assert.equal(pluralScore(p,l.words).dictationTargetFirstCorrect,6);assert.equal(reflectionModel(p,l).mistakes.length,0);assert(reflectionModel(p,l).sentenceComparisons.length>0,'Punctuation/capitalisation remains separate');
assert(analyseDictationSentence('We saw hooves.','we saw hoofs',2,['hoofs']).targetCorrect);assert(!analyseDictationSentence('We saw hooves.','we saw hoofs',2).targetCorrect);assert.equal(acceptedDictationSentence('We saw hooves.','we saw hoofs',2,['hoofs']),'We saw hoofs.');
assert.throws(()=>compileCanonicalPluralLesson([{...words[0],acceptedSpellings:['knifes']}],'bad',[],skill),/variants/);
console.log('VES runtime: f/fe rules, 1–6 targets and 3/3/3/4/5/6 builds, original singular tiles, non-skippable build, frozen boards, sound-page selection, variant-safe distractors, correct alias credit and separate punctuation feedback passed.');
