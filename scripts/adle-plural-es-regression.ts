import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pluralWordIssues,compileCanonicalPluralLesson,type PluralWord,type PluralFacts} from '../lib/adle/plurals/contracts';
import {selectPluralLesson} from '../lib/adle/plurals/selection';
import {validateNativePluralLesson} from '../lib/adle/plurals/native-lesson';
import {compilePluralSnapshotV3,validatePluralSnapshotV3} from '../lib/adle/plurals/snapshot';
import {buildPluralReleasePackage} from '../lib/adle/plurals/release';
import {pluralDefinition} from '../lib/adle/plurals/definition';
import {initialPluralProgress,ready} from '../lib/adle/plurals/lesson';
import {pluralProgressValid} from '../lib/adle/plurals/progress';
import type {LearningItemFact} from '../lib/adle/learning-items';
function word(base:string,baseIpa:string,ending:'s'|'es'):PluralWord{
 const baseId=randomUUID(),id=randomUUID(),spelling=base+ending;
 const facts=(plural:boolean):PluralFacts=>{const name=plural?spelling:base;return{senseId:'noun',meaning:plural?'More than one '+base+'.':'A '+base+'.',pronunciation:{id:'uk',ipa:plural?baseIpa.slice(0,-1)+(ending==='es'?'ɪz':'s')+'/':baseIpa,spokenSyllableCount:plural&&ending==='es'?2:1,stressPattern:plural&&ending==='es'?'primary-unstressed':'primary'},spokenDivisions:plural&&ending==='es'?base+'·es':name,parts:[{id:'base',kind:'base',sourceText:base,surfaceText:base,gloss:'a '+base,displayRange:{start:0,end:base.length}},...(plural?[{id:'ending',kind:'suffix' as const,sourceText:ending,surfaceText:ending,gloss:'more than one',displayRange:{start:base.length,end:name.length}}]:[])],joins:plural?[{afterPartId:'base',beforePartId:'ending',joinType:'none'}]:[],transformations:[],wordSum:plural?base+' + '+ending+' → '+name:base+' → '+base,dictationSentence:'We saw '+name+'.',dictationTargetTokenIndex:2};};
 return{canonicalWordId:id,word:spelling,senseId:'noun',partOfSpeech:'noun',facts:facts(true),baseCanonicalWordId:baseId,base,baseSenseId:'noun',basePartOfSpeech:'noun',baseFacts:facts(false),relationshipId:randomUUID(),familyKey:base+'_noun_fixture',meaningActivity:'match_only',singularSortEligible:true,approvalRef:'fixture:'+id,learningItemId:null};
}
const skill='D4_INF_PLURALS_ES',config=pluralDefinition(skill),pool=[['box','/ˈbɒks/'],['bus','/ˈbʌs/'],['wish','/ˈwɪʃ/'],['brush','/ˈbrʌʃ/'],['class','/ˈklɑːs/'],['church','/ˈtʃɜːtʃ/']].map(([b,ipa])=>word(b,ipa,'es'));
assert(pool.every(w=>!pluralWordIssues(w,skill).length));assert(pool.every(w=>pluralWordIssues(w).includes('regular_s_spelling_required')));
const activity=compileCanonicalPluralLesson(pool,'es-regression',[],skill);assert.equal(activity.teaching.pages[0].pluralReading,'multiplication');assert.equal(activity.teaching.pages[1].pluralReading,'es-sidekick');for(const q of activity.choices){const w=pool.find(w=>w.canonicalWordId+':noun'===q.id)!;assert.deepEqual(new Set(q.choices),new Set([w.word,w.base+'s',w.base+'iz']));}
assert(pluralWordIssues({...pool[0],partOfSpeech:'verb' as 'noun'},skill).includes('selected_noun_meanings_required'));
assert(pluralWordIssues({...pool[0],baseFacts:{...pool[0].baseFacts,pronunciation:{...pool[0].baseFacts.pronunciation,ipa:'/ˈstʌmək/'}}},skill).includes('hissing_base_sound_required'));
const child=randomUUID(),date=new Date().toISOString().slice(0,10),learningItems:LearningItemFact[]=pool.map(w=>({learningItemId:randomUUID(),childId:child,canonicalWordId:w.canonicalWordId,microSkillKey:skill,itemStatus:'pending',sourceKind:'verified_misspelling',sourceRef:'fixture',sourceAttemptText:'fixture',reteachPriority:false,ejectedOn:null,intakeOn:date,rowStatus:'active'}));
const lesson=selectPluralLesson({pool,learningItems,childId:child,assignmentKey:'es-regression',date,allowOneWordBackup:true,microSkillKey:skill});assert(validateNativePluralLesson(lesson));assert(!validateNativePluralLesson({...lesson,routeId:'plural_s_word_lab'}));
const pkg=buildPluralReleasePackage(pool,'es-regression',skill);assert.equal(pkg.manifest.route.routeId,config.route);
const refs={activationRevisionId:randomUUID(),releaseManifestId:randomUUID(),releaseKey:'fixture',releaseManifestSha256:'a'.repeat(64),dependencyFingerprint:'b'.repeat(64)};
const contentAuthorities=['release_manifest','activation_revision','dependency_set',config.members,'teaching_content','teaching_dictionary_closure','recipe_content'].map(authorityType=>({authorityType,authorityId:authorityType==='release_manifest'?refs.releaseManifestId:authorityType==='activation_revision'?refs.activationRevisionId:randomUUID(),version:'1',sourceHash:authorityType==='dependency_set'?refs.dependencyFingerprint:refs.releaseManifestSha256}));
const snapshot=compilePluralSnapshotV3({lesson,release:refs,contentAuthorities:contentAuthorities as Parameters<typeof compilePluralSnapshotV3>[0]['contentAuthorities'],childId:child,parentUserId:randomUUID(),date});assert(validatePluralSnapshotV3(snapshot.snapshot).ok);assert.equal(snapshot.items.length,23);
const p=initialPluralProgress(activity.words,activity.words.map(w=>w.id),'es-regression',lesson.contentFingerprint,date);p.stage='reflection';p.page=4;for(const i of activity.items){p.sort.placements[i.id]=i.destination;p.sort.firstChoices[i.id]=i.destination;}p.match.connected=activity.words.map(w=>w.id);for(const w of activity.words){p.coverAttempts[w.id]=w.word;p.dictationAttempts[w.id]=w.sentence;}p.reflection='I keep the noun and add es.';assert(!ready(p,activity),'Archery first answers are required');assert(!pluralProgressValid({...p,finished:true},{lesson:activity,source:lesson.contentFingerprint,date}));
const regular=word('cat','/ˈkæt/','s');assert.equal(pluralWordIssues(regular).length,0);const old=compileCanonicalPluralLesson([regular],'old-s');assert(old.choices[0].choices.includes("cat's"));assert(old.choices[0].choices.includes('cates'));assert.equal(old.teaching.pages[1].pluralReading,'power');

console.log('Plural -es compiler, noun/base guards, independent route snapshots, generated activities and unchanged -s choices passed.');
