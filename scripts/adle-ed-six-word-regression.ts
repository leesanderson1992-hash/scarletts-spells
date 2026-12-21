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
// Exercise the real snapshot compiler too, so a stale four-word item count cannot pass.
import {compileEdSoundsSnapshotV3} from '../lib/adle/ed-sounds/snapshot';
import type {SpecialistSnapshotAuthorityV3} from '../lib/adle/composable-lesson/specialist-snapshot-v3-contracts';
const sha='a'.repeat(64),release={activationRevisionId:'10000000-0000-4000-8000-000000000001',releaseManifestId:'10000000-0000-4000-8000-000000000002',releaseKey:'synthetic-six-proof',releaseManifestSha256:sha,dependencyFingerprint:sha};
const kinds=['release_manifest','activation_revision','dependency_set','ed_sound_word_members','ed_sound_word_members','ed_sound_word_members','teaching_content','teaching_dictionary_closure','recipe_content'] as const;
const contentAuthorities=kinds.map((authorityType,i)=>({authorityType,authorityId:authorityType==='release_manifest'?release.releaseManifestId:authorityType==='activation_revision'?release.activationRevisionId:`synthetic:${i}`,version:'1',sourceHash:sha})) as SpecialistSnapshotAuthorityV3[];
const compiled=compileEdSoundsSnapshotV3({lesson:{...lesson,authority:'reviewed_content'},release,contentAuthorities,childId:'synthetic',parentUserId:'synthetic',date:'2026-12-21'});assert.equal(compiled.snapshot.assignment.itemCount,28);assert.equal(compiled.snapshot.words.length,6);
console.log('Real six-word snapshot compiler accepts all 28 required assignment items.');
