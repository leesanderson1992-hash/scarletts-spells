import assert from 'node:assert/strict';
import { ING_MICRO_SKILLS } from '../lib/adle/ing/contracts';
import { ingPreviewPool } from '../lib/adle/ing/preview-fixture';
import { compileIngLesson, validateIngLesson } from '../lib/adle/ing/lesson';
import { sharedIngIntroduction, dropEIngTeachingPages, ieToYIngTeachingPages } from '../lib/adle/ing/shared-teaching';
import { ingActivityDeclarations } from '../lib/adle/ing/snapshot';
import { validTeachingPageCount } from '../lib/adle/teaching-page-policy';
for (const skill of ING_MICRO_SKILLS) {
  const words = ingPreviewPool(skill).slice(0,6).map((w,i)=>({...w,learningItemId:i===0?'item':null}));
  const selection = {ok:true as const, words, queuedTargets:[{canonicalWordId:words[0].canonicalWordId,learningItemId:'item'}],deferredLearningItemIds:[]};
  const legacy = compileIngLesson(selection,'fixture','dev_fixture');
  const saved = JSON.stringify(legacy);
  const revised = compileIngLesson(selection,'fixture','dev_fixture',undefined,3);
  assert(validateIngLesson(legacy,true)); assert(validateIngLesson(revised,true));
  assert(validTeachingPageCount(revised.teaching.pages.length,revised.teaching.pageCountPolicy));
  assert.equal(JSON.stringify(legacy),saved,'issued content is not rewritten');
  assert.deepEqual(revised.teaching.pages[0],sharedIngIntroduction());
  assert.deepEqual(revised.teaching.meetWords,legacy.teaching.meetWords);
  assert.deepEqual(ingActivityDeclarations(revised).filter(x=>x.canonical.concept !== 'INTRODUCTION'),ingActivityDeclarations(legacy).filter(x=>x.canonical.concept !== 'INTRODUCTION'));
  if (skill.endsWith('DROP_E')) {
    assert.equal(revised.teaching.pages.length,4);
    assert.deepEqual(revised.teaching.pages,dropEIngTeachingPages());
    const missingPolicy = structuredClone(revised); delete missingPolicy.teaching.pageCountPolicy; assert(!validateIngLesson(missingPolicy,true));
    assert.equal(revised.teaching.pages[2].baseWordFeature?.kind,'maths_table');
    const bad = structuredClone(revised); bad.teaching.pages.pop(); assert(!validateIngLesson(bad,true));
  } else assert.deepEqual(revised.teaching.pages.slice(1),legacy.teaching.pages.slice(1));
  if(skill.endsWith('IE_TO_Y')) {
    const updated=compileIngLesson(selection,'fixture','dev_fixture',undefined,3,1);
    assert(validateIngLesson(updated,true));
    assert.deepEqual(updated.teaching.pages,ieToYIngTeachingPages());
    assert.equal(updated.teaching.pages.length,3);
    assert.equal(revised.teaching.pages.length,2,'previously issued shared-intro IE lessons retain two pages');
  }
}
console.log('Shared -ing intro, Drop-e pages, legacy snapshots and unchanged activity declarations passed.');
