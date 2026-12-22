import assert from 'node:assert/strict';
import {edPreviewPool} from '../lib/adle/ed-sounds/preview-fixture';
import {ED_SOUND_SKILLS} from '../lib/adle/ed-sounds/contracts';
import {scopeEdBulkReview} from '../lib/teaching-dictionary-manager/ed-bulk-review-scope';

const words=edPreviewPool();
const d=words.find(w=>w.microSkillKey===ED_SOUND_SKILLS[1])!;
d.meaningVariants=[{...d,senseId:'second-approved-meaning',meaning:'Another approved meaning.'}];
const blocked=ED_SOUND_SKILLS.map((skill,i)=>({wordId:`blocked-${i}`,word:`blocked-${i}`,skill,reason:'Review this meaning.'}));
const before=JSON.stringify({words,blocked});
for(const skill of ED_SOUND_SKILLS){
  const selected=scopeEdBulkReview(skill,{words,blocked},words);
  assert(selected.current.length>0);
  assert(selected.current.every(w=>w.microSkillKey===skill));
  assert.deepEqual(selected.words,selected.current);
  assert.deepEqual(selected.blocked.map(w=>w.skill),[skill]);
  assert(!selected.current.some(w=>w.microSkillKey!==skill));
}
assert.equal(scopeEdBulkReview(ED_SOUND_SKILLS[1],{words,blocked},words).current.find(w=>w===d)?.meaningVariants?.length,1);
assert.equal(JSON.stringify({words,blocked}),before,'Editorial filtering must not mutate the shared pool or its meaning variants');
assert.throws(()=>scopeEdBulkReview('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS',{words,blocked},words));
console.log('ED bulk review isolates each sound, preserves approved meaning variants and leaves the shared lesson pool unchanged.');
