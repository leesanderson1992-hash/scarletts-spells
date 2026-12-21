import assert from 'node:assert/strict';
import {edPreviewFixture} from '../lib/adle/ed-sounds/preview-fixture';
import {compileEdLesson,edSpellingQuestions,validateEdLesson,type EdContrastWord} from '../lib/adle/ed-sounds/lesson';
import {initialEdProgress} from '../lib/adle/ed-sounds/progress';
import {edReflectionModel} from '../lib/adle/ed-sounds/reflection';
import {sentencePresentationReminders} from '../lib/adle/lesson-reflection';
const seed=edPreviewFixture(),contrasts=['mist','guest','band','solid'].map((word,i)=>({word,canonicalWordId:`contrast:${i}`,facts:{...seed.words[0].baseFacts,dictationSentence:`The ${word} is here.`},approvalRef:'synthetic-only'})) as EdContrastWord[];
const seen=new Set<string>();
for(let i=0;i<16;i++){
 const l=compileEdLesson({selection:{...seed,assignmentKey:`fixture:rotation:${i}`},pool:seed.balloonPool,contrasts,authority:'dev_fixture'});assert(validateEdLesson(l,true));const q=edSpellingQuestions(l);assert.equal(q.length,7);assert.equal(q.filter(x=>x.practice).length,1);seen.add(q.find(x=>x.practice)!.wordId);assert.deepEqual(edSpellingQuestions(l),q,'Reload preserves the same contrast');
 const old=compileEdLesson({selection:l,pool:l.balloonPool,contrasts,authority:'dev_fixture',contrastQuestionPolicy:'legacy_all_v1'});assert(validateEdLesson(old,true));assert.equal(edSpellingQuestions(old).filter(q=>q.practice).length,4,'Issued lessons keep their contrast questions');
}assert.equal(seen.size,4,'Each of the four coded contrasts rotates into new lessons');
const p=initialEdProgress(seed),w=seed.words[0];p.dictationChecked=[w.canonicalWordId];p.dictationValues[w.canonicalWordId]=w.dictationSentence.toLowerCase().replace(/\.$/,'');
let model=edReflectionModel(seed,p);assert.equal(model.mistakes.length,0,'Capital and full-stop errors do not become target spelling errors');assert.equal(model.sentenceComparisons.length,1);assert.equal(sentencePresentationReminders(p.dictationValues[w.canonicalWordId],w.dictationSentence).length,2);
p.coverAttempts[w.canonicalWordId]='jumpt';p.dictationValues[w.canonicalWordId]=w.dictationSentence.replace('jumped','jumpt');model=edReflectionModel(seed,p);assert.equal(model.mistakes.length,2);assert.equal(model.mistakes[1].attempt,'jumpt');
p.dictationValues[w.canonicalWordId]=w.dictationSentence.replace('jumped ','');model=edReflectionModel(seed,p);assert.equal(model.mistakes[1].kind,'omission');assert.deepEqual(sentencePresentationReminders('The dog jumped.','The dog jumped.'),[]);assert.deepEqual(sentencePresentationReminders('A cat jumped.','The dog jumped.'),[],'A different capitalised word is not a missing capital');
console.log('One rotating coded contrast, immutable old questions, target errors, omissions and sentence-only feedback pass.');

import {createSoundRoundExpiryLatch} from '../lib/adle/ed-sounds/balloons';
const expiry=createSoundRoundExpiryLatch();assert(!expiry.claim(999,1000));assert(expiry.claim(1000,1000));assert(!expiry.claim(1040,1000),'A second queued timer callback cannot resubmit a saved round');expiry.reset();assert(expiry.claim(2000,2000),'The next round may expire once');
