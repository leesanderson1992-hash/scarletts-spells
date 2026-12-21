import assert from 'node:assert/strict';
import {edPreviewFixture} from '../lib/adle/ed-sounds/preview-fixture';
import {edSpellingQuestions,validateEdLesson} from '../lib/adle/ed-sounds/lesson';
import {initialEdProgress,edProgressValid} from '../lib/adle/ed-sounds/progress';
const lesson=edPreviewFixture();assert.equal(lesson.words.length,6);assert(validateEdLesson(lesson,true));
const questions=edSpellingQuestions(lesson),p=initialEdProgress(lesson);p.cleaverIndex=5;p.coverIndex=5;p.dictationIndex=5;assert(edProgressValid(p,lesson));p.coverIndex=6;assert(!edProgressValid(p,lesson));p.coverIndex=5;
for(const w of lesson.words){p.cleaverProgress[w.canonicalWordId]={revealed:true,questionShown:true,selectedOptionId:w.grammaticalFunction,firstSelectedOptionId:w.grammaticalFunction};p.coverAttempts[w.canonicalWordId]=w.word;p.dictationValues[w.canonicalWordId]=w.dictationSentence;p.dictationChecked.push(w.canonicalWordId);}
for(const q of questions){p.rocketChoices[q.id]=q.answer;p.rocketFirstChoices[q.id]=q.answer;}
p.balloonRounds=['d','t','id'].map(sound=>({sound:sound as 'd'|'t'|'id',selections:[],elapsedMs:10000}));p.reflection='I will use the base word.';p.stageId='reflection';p.finished=true;assert(edProgressValid(p,lesson));delete p.coverAttempts[lesson.words[5].canonicalWordId];assert(!edProgressValid(p,lesson),'The sixth word cannot be skipped at Finish');
console.log('Six-word selection, final indexes, generated questions and complete-six Finish requirements pass.');
