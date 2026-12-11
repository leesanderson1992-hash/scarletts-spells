import type { MorphologyWordSnapshot } from "../lib/adle/morphology/payload";
import assert from 'node:assert/strict';
import { ionFormationEligible, reviewedAteIonBase } from '../lib/adle/morphology/ion-formation';
import { suffixTeachingPattern } from '../lib/adle/morphology/suffix-teaching-pattern';
import { ionBuildTransformation, ionSpellingEnding } from '../lib/adle/morphology/ion-activity-presentation';
import type { CanonicalPart } from '../lib/teaching-dictionary-manager/canonical-morphology';
import type { SuffixAdjectiveSource } from '../lib/teaching-dictionary-manager/suffix-adjective-source-facts';
function parts(entries: [string,string,string][]) { let at=0;return entries.map(([kind,sourceText,surfaceText],i)=>{const start=at;at+=surfaceText.length;return {id:'p'+i,kind,sourceText,surfaceText,gloss:'reviewed',displayRange:{start,end:at}} as CanonicalPart}); }
for(const [base,word] of [['associate','association'],['celebrate','celebration'],['concentrate','concentration'],['initiate','initiation'],['operate','operation'],['populate','population'],['translate','translation']]){
 const p=parts([['base',base,base.slice(0,-1)],['suffix','ion','ion']]);assert(ionFormationEligible(word,p));assert(suffixTeachingPattern({skill:'D4_MOR_SUFFIXES_ION_NOUNS',word,partOfSpeech:'noun',parts:p}));assert(!suffixTeachingPattern({skill:'D4_MOR_SUFFIXES_ATION',word,partOfSpeech:'noun',parts:p}));
}
for(const [word,base,entries] of [['enumeration','enumerate',[['prefix','e','e'],['root','numer','numer']]],['vegetation','vegetate',[['root','veget','veget']]]] as const){
 const noun=parts([...entries.map(e=>[...e] as [string,string,string]),['suffix','ation','ation']]);
 const verb=parts([...entries.map(e=>[...e] as [string,string,string]),['suffix','ate','ate']]);
 const source={wordId:'verb',displayWord:base,senseId:'sense',reviewedAt:'2026-12-11',familyKey:'reviewed-family',senseSet:{senses:[{id:'sense',partOfSpeech:'verb',definition:'A reviewed verb.',pronunciationId:'uk'}],pronunciations:[]},morphology:{parts:verb,joins:verb.slice(1).map((p,i)=>({afterPartId:verb[i].id,beforePartId:p.id,joinType:"none"})),transformations:[],wordSum:base}} as SuffixAdjectiveSource;
 const before=JSON.stringify(noun);assert(!ionFormationEligible(word,noun));assert(ionFormationEligible(word,noun,undefined,true));assert(reviewedAteIonBase(word,noun,source));assert(ionFormationEligible(word,noun,source));
 assert(!ionFormationEligible(word,noun,{...source,reviewedAt:''}));assert(!ionFormationEligible(word,noun,{...source,displayWord:'invent'}));assert(!ionFormationEligible(word,noun,{...source,morphology:{...source.morphology!,parts:verb.slice(1)}}));
 const pattern=suffixTeachingPattern({skill:'D4_MOR_SUFFIXES_ION_NOUNS',word,partOfSpeech:'noun',parts:noun,ionBase:source});assert(pattern);assert.equal(pattern.parts.map(p=>p.surfaceText).join(''),word);assert.equal(JSON.stringify(noun),before);
 const snapshot={semanticBaseText:base,displayWord:word,affixPosition:'after',affixText:'tion',parts:noun.map(p=>({...p,role:p.kind,text:p.surfaceText}))} as MorphologyWordSnapshot;
 assert(ionSpellingEnding(snapshot));assert.equal(ionBuildTransformation(snapshot)?.base,base);assert.equal(ionBuildTransformation(snapshot)?.stem,base.slice(0,-1));
}
for(const [word,base,suffix] of [['information','inform','ation'],['station','stat','ion'],['nation','nat','ion']])assert(!ionFormationEligible(word,parts([['base',base,word.slice(0,-suffix.length)],['suffix',suffix,suffix]])));
console.log('PASS reviewed -ate + -ion scope, preserved deeper parts, full-base Build and invalid-source rejection');
