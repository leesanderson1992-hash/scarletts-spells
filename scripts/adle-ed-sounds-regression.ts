import assert from 'node:assert/strict';
import { ED_SOUND_SKILLS, ED_SOUNDS_ROUTE, edSoundFromIpa, edSoundWordIssues, type EdSoundWord } from '../lib/adle/ed-sounds/contracts';
import { selectWithEdSoundsGroup, selectEdSoundsLesson } from '../lib/adle/ed-sounds/selection';
import { edSoundsCompletionPartitions } from '../lib/adle/ed-sounds/completion';
import { REVIEW_POLICY_V1 } from '../lib/adle/review-scheduler';
import type { LearningItemFact } from '../lib/adle/learning-items';
import type { SkillSelectionFacts } from '../lib/adle/composer-skill-selection';
// Disposable fixtures: not Dictionary approvals or a proposed published roster.
for(const [ipa,sound] of [['/ˈpleɪd/','d'],['/ˈtraɪd/','d'],['/ˈsætɪsfaɪd/','d'],['/ˈwɒnt.ɪd/','id'],['/ˈdʒʌmpt/','t']] as const)assert.equal(edSoundFromIpa(ipa),sound,'Diphthongs are not an extra -ed syllable');
assert.equal(edSoundFromIpa('ˈveərɪd','vary'),'d','The base vowel in varied is not an added -ed syllable');
assert.equal(edSoundFromIpa('ˈwɒntɪd','want'),'id');
const samples = [ ['jumped','t','dʒʌmpt'],['looked','t','lʊkt'],['played','d','pleɪd'],['cleaned','d','kliːnd'],['wanted','id','ˈwɒntɪd'],['needed','id','ˈniːdɪd'] ] as const;
const pool: EdSoundWord[] = samples.map(([word,sound,ipa],i)=>({canonicalWordId:`word${i}`,senseId:`sense${i}`,pronunciationId:`pron${i}`,pronunciationIpa:ipa,spokenSyllableCount:sound==='id'?2:1,baseSpokenSyllableCount:1,word,meaning:'Disposable fixture',sound,microSkillKey:ED_SOUND_SKILLS[sound==='t'?0:sound==='d'?1:2],dictationSentence:`We ${word} yesterday.`,dictationTargetTokenIndex:1,approvalRef:'fixture-only'}));
const item=(i:number,skill=pool[i].microSkillKey): LearningItemFact=>({learningItemId:`item${i}`,childId:'child',canonicalWordId:pool[i].canonicalWordId,microSkillKey:skill,itemStatus:'pending',sourceKind:'verified_misspelling',sourceRef:`source${i}`,sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:`2026-12-${10+i}`,rowStatus:'active'});
const facts=(items:LearningItemFact[]):SkillSelectionFacts=>({learningItems:items,skillFamilyKeyBySkill:new Map(ED_SOUND_SKILLS.map(key=>[key,'D4_INF'])),prerequisiteKeysBySkill:new Map(),frequencyBandByWordId:new Map(),previousLessonFamilyKey:null});
for(const indices of [[0,2],[0,4],[2,4],[0,2,4],[0,1]]){
 const items=indices.map(i=>item(i)),original=JSON.stringify(items);
 const selected=selectWithEdSoundsGroup(facts(items)); assert.equal(selected.sharedRouteId,ED_SOUNDS_ROUTE);
 const result=selectEdSoundsLesson({childId:'child',assignmentKey:'fixture',pool,learningItems:items,allowOneWordBackup:false});
 assert(result.ok); assert.equal(result.lesson.words.length,6); assert.deepEqual(result.lesson.targets.map(t=>t.microSkillKey),items.map(t=>t.microSkillKey)); assert.equal(JSON.stringify(items),original);
}
assert(!selectEdSoundsLesson({childId:'child',assignmentKey:'fixture',pool,learningItems:[item(0)],allowOneWordBackup:false}).ok);
assert(selectEdSoundsLesson({childId:'child',assignmentKey:'fixture',pool,learningItems:[item(0)],allowOneWordBackup:true}).ok);
const competing={...item(2),learningItemId:'other',canonicalWordId:'other',microSkillKey:'OTHER'};
assert.equal(selectWithEdSoundsGroup(facts([item(0),competing,{...competing,learningItemId:'other2',canonicalWordId:'other2'}])).microSkillKey,'OTHER');
// A stale completed row cannot hide the selectable item for the same word.
assert.equal(selectWithEdSoundsGroup(facts([{...item(0),itemStatus:'resolved'},item(0),item(2)])).sharedRouteId,ED_SOUNDS_ROUTE);
const duplicate={...item(0),learningItemId:'duplicate',microSkillKey:ED_SOUND_SKILLS[1]};
assert(!selectEdSoundsLesson({childId:'child',assignmentKey:'fixture',pool,learningItems:[item(0),duplicate],allowOneWordBackup:false}).ok);
assert(edSoundWordIssues({...pool[0],sound:'d'}).length);
assert(edSoundWordIssues({...pool[4],microSkillKey:ED_SOUND_SKILLS[1],sound:'d'}).length);
assert(edSoundWordIssues({...pool[0],dictationTargetTokenIndex:0}).length);
assert.deepEqual(edSoundWordIssues({...pool[2],word:'unsolved',dictationSentence:'It is unsolved.',dictationTargetTokenIndex:2,spokenSyllableCount:2,inflectionHostSyllableCount:1,inflectedHostSyllableCount:1}),[],'a later prefix is not an extra -ed syllable');
const items=[item(0),item(2),item(4)];
const selected=selectEdSoundsLesson({childId:'child',assignmentKey:'fixture',pool,learningItems:items,allowOneWordBackup:false});assert(selected.ok);
const attempts=selected.lesson.words.map(w=>({canonicalWordId:w.canonicalWordId,attemptText:w.sound==='d'?'synthetic-wrong':w.word,correct:w.sound!=='d'}));
const input={lesson:selected.lesson,childId:'child',completedOn:'2026-12-21',sourceRef:'assignment:fixture:finish',bundleIdsBySkill:new Map(ED_SOUND_SKILLS.map((k,i)=>[k,`bundle${i}`])),policy:REVIEW_POLICY_V1,attempts,learningItems:items};
const partitions=edSoundsCompletionPartitions(input);assert.equal(partitions.length,3);
assert.equal(partitions.find(p=>p.microSkillKey===ED_SOUND_SKILLS[0])!.completion.itemTransitions[0].itemStatus,'awaiting_review_outcome');
assert.equal(partitions.find(p=>p.microSkillKey===ED_SOUND_SKILLS[1])!.completion.itemTransitions[0].itemStatus,'pending');
assert.equal(partitions.flatMap(p=>p.completion.taughtEvents).length,3,'practice cannot get target evidence');
assert.equal(partitions.flatMap(p=>p.completion.scheduleWords).length,2);
assert.deepEqual(edSoundsCompletionPartitions(input),partitions,'original Finish inputs give stable partitions');
assert.throws(()=>edSoundsCompletionPartitions({...input,learningItems:items.map(i=>({...i,microSkillKey:ED_SOUND_SKILLS[0]}))}));
assert.throws(()=>edSoundsCompletionPartitions({...input,attempts:[...attempts,attempts[0]]}));
assert.throws(()=>edSoundsCompletionPartitions({...input,attempts:attempts.map(a=>({...a,correct:true}))}));
assert.throws(()=>edSoundsCompletionPartitions({...input,childId:'other'}));
console.log('Shared -ed demand, independent credit, lineage and practice isolation regression passed.');
