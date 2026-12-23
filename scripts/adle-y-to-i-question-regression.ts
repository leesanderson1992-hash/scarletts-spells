import assert from 'node:assert/strict';
import {yToIReasonQuestion} from '../lib/adle/ing/y-to-i-question';
import {ED_Y_TO_I_SKILL} from '../lib/adle/ing/contracts';

for(const base of ['copy','cry','try','dry','carry','reply','rely','bury','hurry','tidy','spy','apply','accompany','occupy','satisfy','dissatisfy','justify','unify','fancy','empty','supply','deny','identify','multiply','simplify','bully','fry','marry','study','vary','worry']){
 const input={canonicalWordId:`synthetic:${base}`,microSkillKey:ED_Y_TO_I_SKILL,base,word:base.slice(0,-1)+'ied',facts:{transformations:[{type:'change_final_y_to_i'}]}};
 const before=JSON.stringify(input),q=yToIReasonQuestion(input);
 assert(q);assert(q.prompt.includes(base));assert.equal(q.options.length,3);
 assert.equal(q.options.find(o=>o.id===q.correctOptionId)?.text,'Because the letter before the y is a consonant.');
 assert(q.explanation.includes(`${base.at(-2)} is a consonant`));assert(q.explanation.includes(input.word));
 assert.equal(JSON.stringify(input),before);
 assert.equal(yToIReasonQuestion({...input,facts:{transformations:[]}}),null);
 assert.equal(yToIReasonQuestion({...input,microSkillKey:'D4_INF_PAST_TENSE_ED_REGULAR'}),null);
}
assert.equal(yToIReasonQuestion({canonicalWordId:'play',microSkillKey:ED_Y_TO_I_SKILL,base:'play',word:'plaied',facts:{transformations:[{type:'change_final_y_to_i'}]}}),null);
console.log('Canonical complete-base Y-to-I questions: all 31 bases, deep morphology, missing transformation and vowel+y exclusion passed.');
