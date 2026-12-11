import assert from 'node:assert/strict';
import type { CanonicalPart } from '../lib/teaching-dictionary-manager/canonical-morphology';
import type { MorphologyWordSnapshot } from '../lib/adle/morphology/payload';
import { ionFormationEligible } from '../lib/adle/morphology/ion-formation';
import { suffixTeachingPattern } from '../lib/adle/morphology/suffix-teaching-pattern';
import { ionBuildTransformation } from '../lib/adle/morphology/ion-activity-presentation';
const skill='D4_MOR_SUFFIXES_ION_NOUNS';
function parts(entries:[string,string,string][]){let at=0;return entries.map(([kind,sourceText,surfaceText],i)=>{const start=at;at+=surfaceText.length;return {id:'p'+i,kind,sourceText,surfaceText,gloss:'reviewed',displayRange:{start,end:at}} as CanonicalPart;});}
for(const [base,word] of [['celebrate','celebration'],['concentrate','concentration'],['operate','operation'],['calculate','calculation'],['dominate','domination'],['educate','education'],['translate','translation']]){const p=parts([['base',base,base.slice(0,-1)],['suffix','ion','ion']]);assert(ionFormationEligible(word,p));assert.equal(suffixTeachingPattern({skill,word,parts:p,partOfSpeech:'noun'})?.form,'tion');}
for(const [word,base,entries] of [['enumeration','enumerate',[['prefix','e','e'],['root','numer','numer']]],['vegetation','vegetate',[['root','veget','veget']]]] as const){
 const prefix=entries.map(e=>[...e] as [string,string,string]);const old=parts([...prefix,['suffix','ation','ation']]);assert(!ionFormationEligible(word,old));
 const canonical=parts([...prefix,['suffix','ate','at'],['suffix','ion','ion']]),before=JSON.stringify(canonical);assert(ionFormationEligible(word,canonical));assert.equal(suffixTeachingPattern({skill,word,parts:canonical,partOfSpeech:'noun'})?.form,'tion');assert.equal(suffixTeachingPattern({skill:'D4_MOR_SUFFIXES_ATION',word,parts:canonical,partOfSpeech:'noun'}),null);
 const snapshot={displayWord:word,semanticBaseText:base,affixPosition:'after',affixText:'tion',parts:canonical.map(p=>({...p,role:p.kind,text:p.surfaceText}))} as MorphologyWordSnapshot;
 assert.equal(ionBuildTransformation(snapshot)?.base,base);assert.equal(ionBuildTransformation(snapshot)?.stem,base.slice(0,-1));assert.equal(JSON.stringify(canonical),before);
}
for(const [word,base]of [['consideration','consider'],['information','inform']]){const p=parts([['base',base,base],['suffix','ation','ation']]);assert(!ionFormationEligible(word,p));assert.equal(suffixTeachingPattern({skill:'D4_MOR_SUFFIXES_ATION',word,parts:p,partOfSpeech:'noun'})?.form,'ation');}
for(const word of ['station','nation'])assert(!ionFormationEligible(word,parts([['base',word.slice(0,-3),word.slice(0,-3)],['suffix','ion','ion']])));
console.log('PASS canonical sums govern -ion eligibility; genuine -ation stays separate; full teaching bases and Dictionary parts preserved.');
