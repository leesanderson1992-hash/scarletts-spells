import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDraftDegreeFamilies} from '../lib/adle/inflection/content';
import {hasReviewedShortVowel,hasDoublingSpelling} from '../lib/adle/inflection/doubling';
import {adjectiveFamilyBlockers} from '../lib/adle/inflection/contracts';
const seed=createDraftDegreeFamilies().find(f=>f.rule==='double_final_consonant')!;
function candidate(base:string){
 const f=structuredClone(seed),forms=[base,base+base.at(-1)+'er',base+base.at(-1)+'est'];
 f.words=f.words.map((w,i)=>({...w,word:forms[i],canonicalWordId:randomUUID()})) as typeof f.words;
 f.lexicalVerification={adjective:true,gradable:true,acceptsErEst:true,childSuitable:true,oneSyllable:true,shortVowelBeforeFinalConsonant:true};
 return f;
}
for(const base of ['clean','deaf','dead','broad','small','tall','new','lax'])assert(adjectiveFamilyBlockers(candidate(base),{fixture:true}).includes('doubling_condition_unverified'),base);
console.log('Doubling rejects vowel digraphs, existing doubled consonants and final w/x.');
for(const base of ['big','hot','sad','thin','wet','red','flat','dim','slim','fit','snug','glad'])assert(hasDoublingSpelling(base),base);
for(const ipa of ['/ˈbɪɡ/','/ˈθɪn/','/ˈwet/','/ˈsnʌɡ/'])assert(hasReviewedShortVowel(ipa),ipa);
for(const ipa of ['/kliːn/','/ɡreɪt/','/brɔːd/'])assert(!hasReviewedShortVowel(ipa),ipa);
