import {ingScrabbleReadyToCheck,initialIngScrabbleBoard,modelIngScrabbleBoard} from '../lib/adle/ing/scrabble';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {IRREGULAR_PLURAL_SKILL,nounNumberBin,sentenceGap} from '../lib/adle/plurals/number-forms';
import {pluralWordIssues,compileCanonicalPluralLesson,type PluralWord,type PluralFacts} from '../lib/adle/plurals/contracts';
import {selectPluralLesson} from '../lib/adle/plurals/selection';
import {compilePluralSnapshotV3,validatePluralSnapshotV3} from '../lib/adle/plurals/snapshot';
import {initialPluralProgress} from '../lib/adle/plurals/lesson';
import {pluralProgressValid} from '../lib/adle/plurals/progress';
import {modelIngScrabbleBoard} from '../lib/adle/ing/scrabble';
import {emptyUntimedProgress,startUntimedRounds,recordUntimedChoice} from '../lib/adle/morphology/greek-activity-progress';
const examples=[['child','children','/ˈtʃaɪld/','/ˈtʃɪl.drən/'],['foot','feet','/ˈfʊt/','/ˈfiːt/'],['person','people','/ˈpɜː.sən/','/ˈpiː.pəl/'],['deer','deer','/ˈdɪə/','/ˈdɪə/'],['die','dice','/ˈdaɪ/','/ˈdaɪs/'],['sheep','sheep','/ˈʃiːp/','/ˈʃiːp/']];
const divisions:Record<string,string>={children:'chil·dren',person:'per·son',people:'peo·ple'};
const words:PluralWord[]=examples.map(([base,word,baseIpa,ipa])=>{
 const id=randomUUID(),baseId=base===word?id:randomUUID(),sentence=`We saw two ${word}.`;
 const facts=(spelling:string,pronunciation:string,plural:boolean):PluralFacts=>({senseId:'noun',meaning:plural?`The reviewed plural of ${base}.`:`The selected ${base} noun.`,pronunciation:{id:'fixture-uk',ipa:pronunciation,spokenSyllableCount:(divisions[spelling]??spelling).split('·').length,stressPattern:(divisions[spelling]??spelling).includes('·')?'primary-unstressed':'primary'},spokenDivisions:divisions[spelling]??spelling,parts:[{id:'base',kind:'base',sourceText:base,surfaceText:spelling,gloss:`The selected ${base} noun.`,displayRange:{start:0,end:spelling.length}}],joins:[],transformations:plural&&base!==word?[{type:'other_reviewed_change',sourcePartId:'base',sourceText:base,surfaceText:word,explanation:'Reviewed fixture whole-word inflection.'}]:[],wordSum:`${base} → ${spelling}`,dictationSentence:plural?sentence:`We saw one ${base}.`,dictationTargetTokenIndex:3});
 return{canonicalWordId:id,word,senseId:'noun',partOfSpeech:'noun',facts:facts(word,ipa,true),baseCanonicalWordId:baseId,base,baseSenseId:'noun',basePartOfSpeech:'noun',baseFacts:facts(base,baseIpa,false),singularSortEligible:true,acceptedSpellings:[],numberForms:{singular:base===word?[word]:word==='dice'?[base,word]:[base],plural:word==='people'?[word,'persons']:[word],context:{id:'fixture-context:'+word,senseId:'noun',number:'plural',sentence,targetTokenIndex:3}},relationshipId:randomUUID(),familyKey:'fixture-'+base,meaningActivity:'match_only',approvalRef:'fixture',learningItemId:null};
});
for(const w of words)assert.deepEqual(pluralWordIssues(w,IRREGULAR_PLURAL_SKILL),[],w.word);
assert.equal(nounNumberBin('dice',words[4].numberForms!),'both');
assert.equal(sentenceGap('Fish follow fish.',1,'follow'),'Fish _____ fish.');
assert.throws(()=>sentenceGap('Fish follow fish.',0,'follow'));
assert(pluralWordIssues({...words[0],numberForms:{...words[0].numberForms!,plural:'children' as unknown as string[]}},IRREGULAR_PLURAL_SKILL).length);
const child=randomUUID(),date=new Date().toISOString().slice(0,10),learningItems=words.map(w=>({learningItemId:randomUUID(),childId:child,canonicalWordId:w.canonicalWordId,microSkillKey:IRREGULAR_PLURAL_SKILL,itemStatus:'pending' as const,sourceKind:'verified_misspelling' as const,sourceRef:'synthetic-test',sourceAttemptText:'fixture',reteachPriority:false,ejectedOn:null,intakeOn:date,rowStatus:'active' as const}));
const lesson=selectPluralLesson({pool:words,learningItems,childId:child,assignmentKey:'irregular-regression',date,allowOneWordBackup:true,microSkillKey:IRREGULAR_PLURAL_SKILL});
const activity=compileCanonicalPluralLesson(lesson.words,lesson.assignmentKey,[],IRREGULAR_PLURAL_SKILL,lesson.targets.map(w=>w.canonicalWordId+':'+w.senseId));
assert.equal(activity.buildWords.length,6);assert.equal(new Set(activity.items.map(i=>i.text)).size,activity.items.length);
for(const q of activity.choices)assert(q.sentence.includes('_____'));
const people=activity.choices.find(q=>q.answer==='people')!;assert.match(people.choiceFeedback?.persons??'',/valid plural/);
const refs={activationRevisionId:randomUUID(),releaseManifestId:randomUUID(),releaseKey:'fixture',releaseManifestSha256:'a'.repeat(64),dependencyFingerprint:'b'.repeat(64)};
const authorities=['release_manifest','activation_revision','dependency_set','irregular_plural_word_members','teaching_content','teaching_dictionary_closure','recipe_content'].map(authorityType=>({authorityType,authorityId:authorityType==='release_manifest'?refs.releaseManifestId:authorityType==='activation_revision'?refs.activationRevisionId:randomUUID(),version:'1',sourceHash:authorityType==='dependency_set'?refs.dependencyFingerprint:refs.releaseManifestSha256}));
const snapshot=compilePluralSnapshotV3({lesson,release:refs,contentAuthorities:authorities as Parameters<typeof compilePluralSnapshotV3>[0]['contentAuthorities'],childId:child,parentUserId:randomUUID(),date});assert(validatePluralSnapshotV3(snapshot.snapshot).ok);assert.equal(snapshot.items.length,29);
const progress=initialPluralProgress(activity.words,activity.words.map(w=>w.id),lesson.assignmentKey,lesson.contentFingerprint,date);
for(const i of activity.items){progress.sort.firstChoices[i.id]=i.destination;progress.sort.placements[i.id]=i.destination;}
progress.match.connected=activity.words.map(w=>w.id);
for(const w of activity.buildWords){progress.build!.boards[w.id]=modelIngScrabbleBoard({canonicalWordId:w.wordId,base:w.base.word,word:w.word});progress.build!.completed.push(w.id);}
const prompts=activity.choices.map(q=>({...q,choices:q.choices.map((text,i)=>({id:q.choiceIds[i],text}))}));
let round=startUntimedRounds(prompts,prompts.map(q=>q.id));
for(const q of prompts)round=recordUntimedChoice(round,prompts,q.id,q.choices.find(c=>c.text===q.answer)!.id);
progress.archery=[round];progress.page=4;progress.stage='reflection';progress.reflection='I remember each complete plural.';
for(const w of activity.words){progress.coverAttempts[w.id]=w.word;progress.dictationAttempts[w.id]=w.sentence;}
assert(pluralProgressValid(progress,{lesson:activity,source:lesson.contentFingerprint,date}));
const forged=structuredClone(progress);const both=activity.items.find(i=>i.destination==='both')!;forged.sort.placements[both.id]='plural';assert(!pluralProgressValid(forged,{lesson:activity,source:lesson.contentFingerprint,date}));
assert(!pluralProgressValid({...progress,archery:[emptyUntimedProgress()]},{lesson:activity,source:lesson.contentFingerprint,date}));
if(process.env.IRREGULAR_FIXTURE_OUTPUT)writeFileSync(process.env.IRREGULAR_FIXTURE_OUTPUT,JSON.stringify({words,snapshot:snapshot.snapshot,progress},null,2),{mode:0o600});
console.log('Irregular plurals: canonical Both, exact sentence masking, valid alternative feedback, six target builds, immutable snapshot and non-skippable progress passed.');

const shortened={canonicalWordId:randomUUID(),base:'mouse',word:'mice'};
const miceBoard=modelIngScrabbleBoard(shortened);
assert(ingScrabbleReadyToCheck(miceBoard,true),'Mice can be checked after removing a letter');
assert(!ingScrabbleReadyToCheck(miceBoard),'Regular assembly still requires every slot');
assert(!ingScrabbleReadyToCheck({...miceBoard,slots:miceBoard.slots.map(()=>null)},true));
const gap=structuredClone(miceBoard);gap.slots[1]=null;assert(!ingScrabbleReadyToCheck(gap,true),'Internal gaps remain incomplete');
assert(ingScrabbleReadyToCheck(initialIngScrabbleBoard({canonicalWordId:randomUUID(),base:'deer',word:'deer'}),true));
