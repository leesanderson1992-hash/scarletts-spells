import assert from 'node:assert/strict';
import { SUFFIX_CURRICULUM } from '../lib/adle/morphology/suffix-curriculum';
import { suffixTeachingPattern } from '../lib/adle/morphology/suffix-teaching-pattern';
import { suffixTargetParts } from '../lib/adle/morphology/suffix-target';
import { selectDynamicAffixWordLab, compileDynamicAffixWordLabPayload, type DynamicAffixWord, type DynamicAffixProfile } from '../lib/adle/morphology/affix-word-lab';
import { eligibleDynamicAffixTransferCandidates } from '../lib/adle/morphology/dynamic-affix-transfer-selection';
import { compileDynamicAffixWordLabDecision } from '../lib/adle/morphology/dynamic-affix-compiler-rollout';
import type { CanonicalPart } from '../lib/teaching-dictionary-manager/canonical-morphology';
import type { ComposedDailyPlan } from '../lib/adle/daily-assignment-composer';
import { buildDynamicAffixAssignmentPlan } from '../lib/adle/morphology/dynamic-affix-assignment-plan';
import { planAssignmentPersistence } from '../lib/adle/assignment-persistence';
import { resolveDynamicAffixLessonAuthorityV3 } from '../lib/adle/morphology/dynamic-affix-runtime';
import { compileDynamicAffixSpecialistSnapshotV3 } from '../lib/adle/composable-lesson/specialist-snapshot-v3-compiler';
import { validateCompiledSpecialistSnapshotV3 } from '../lib/adle/composable-lesson/specialist-snapshot-v3-validator';
import { fingerprintSnapshotValue } from '../lib/adle/composable-lesson/canonical-fingerprint';
process.env.ADLE_SUFFIX_CURRICULUM_V2='enabled';
const basePlan={childId:'synthetic',planDate:'2026-12-10',composerPolicyVersion:'fixture',schedulePolicyVersion:'fixture',throttle:{},partOne:{},partTwo:{},budget:{budgetResponses:0,estimatedResponses:0,guidedWordCount:0,introTrimmed:false,trims:[]}} as unknown as ComposedDailyPlan;
const convert=(p:CanonicalPart)=>({id:p.id,role:p.kind,sourceText:p.sourceText,text:p.surfaceText,gloss:p.gloss,start:p.displayRange.start,end:p.displayRange.end});
const make=(skill:string,form:string,base:string,following=''):DynamicAffixWord=>{
 const ion=skill==='D4_MOR_SUFFIXES_ION_NOUNS',cian=skill==='D4_MOR_SUFFIXES_CIAN_PEOPLE';
 const source=ion?'ion':cian?'ian':form;
 const stem=ion?base+form.slice(0,-3):cian?base+'c':base;
 const text=stem+source+following;
 const parts:CanonicalPart[]=[{id:'base',kind:'base',sourceText:stem,surfaceText:stem,gloss:'Synthetic base meaning',displayRange:{start:0,end:stem.length}},
 {id:'suffix',kind:'suffix',sourceText:source,surfaceText:source,gloss:skill==='D4_MOR_SUFFIXES_AGENT_ER_OR_AR'?'a person who':'Synthetic approved suffix meaning',displayRange:{start:stem.length,end:stem.length+source.length}},
 ...(following?[{id:'later',kind:'suffix' as const,sourceText:following,surfaceText:following,gloss:'Synthetic following suffix meaning',displayRange:{start:stem.length+source.length,end:text.length}}]:[])];
 const pos=['D4_MOR_SUFFIXES_LY_ALLY','D4_MOR_SUFFIXES_ABLY_IBLY'].includes(skill)?'adverb':['D4_MOR_SUFFIXES_AL','D4_MOR_SUFFIXES_ADJECTIVE_Y','D4_MOR_SUFFIXES_OUS_IOUS_EOUS','D4_MOR_SUFFIXES_ABLE_IBLE','D4_MOR_SUFFIXES_FUL_LESS'].includes(skill)?'adjective':'noun';
 const pattern=suffixTeachingPattern({skill,word:text,partOfSpeech:following?'adverb':pos,parts});assert(pattern,skill+':'+text);
 const teaching=pattern.parts.map(convert),canonical=parts.map(convert);
 return {canonicalWordId:text,displayWord:text,audioText:'We wrote '+text+'.',semanticBaseText:stem,semanticBaseKind:'base',teachingBaseText:teaching[0].text,
 baseMeaning:'Synthetic base meaning',derivedMeaning:'Synthetic whole-word meaning',effect:skill==='D4_MOR_SUFFIXES_FUL_LESS'?(form==='ful'?'full_of':'without'):'formation',affixVariant:pattern.form,parts:teaching,joins:pattern.joins,
 splitPoints:pattern.targetSuffix?[pattern.targetSuffix.start,pattern.targetSuffix.end]:[teaching[1].start],dictationSentence:'We wrote '+text+'.',dictationTargetTokenIndex:2,
 ...(pattern.targetSuffix?{targetSuffix:pattern.targetSuffix,resolverMapped:true}:{}),approvedTransfer:true,
 trueMorphology:{parts:canonical,joins:canonical.slice(1).map((p,i)=>({afterPartId:canonical[i].id,beforePartId:p.id,joinType:'none'})),transformations:[],notes:'Synthetic fixture only',provenance:{source:'test',status:'reviewed'}}};
};
let cases=0;
for(const curriculum of SUFFIX_CURRICULUM){
 for(const form of curriculum.forms){
  const target=make(curriculum.key,form,'target',curriculum.key==='D4_MOR_SUFFIXES_LY_ALLY'?'ness':'ly');assert(target.targetSuffix,curriculum.key+':'+form);
  const terminal=curriculum.forms.map((f,i)=>make(curriculum.key,f,'filler'+String.fromCharCode(97+i)+'x'));
  while(terminal.length<4)terminal.push(make(curriculum.key,curriculum.forms[terminal.length%curriculum.forms.length],'extra'+String.fromCharCode(97+terminal.length)+'x'));
  const mixed=curriculum.key==='D4_MOR_SUFFIXES_FUL_LESS';
  const profile:DynamicAffixProfile={microSkillKey:curriculum.key,position:'after',productionEnabled:true,affixLabel:curriculum.label,affixText:curriculum.forms.join('/'),affixMeaning:curriculum.goal,
   meaningBins:(mixed?['full_of','without']:['formation']).map(id=>({id,label:id,description:'Synthetic meaning'})),includeMeaningSort:mixed,
   wordsByCanonicalId:new Map([target,...terminal].map(w=>[w.canonicalWordId,w])),choices:curriculum.forms.map(text=>({text,label:'-'+text,outcome:null,meaning:'Synthetic suffix meaning',status:'target'})),
   introduction:{title:'Synthetic suffix lesson',paragraphs:['Synthetic teaching'],spellingRules:[],examples:terminal.map(w=>({base:w.semanticBaseText,affix:w.affixVariant,word:w.displayWord,meaning:w.derivedMeaning}))},reflection:{promptKey:'synthetic',promptText:'Synthetic reflection'}};
  const fillers=eligibleDynamicAffixTransferCandidates(profile,new Set());assert(fillers.ok);assert(!fillers.candidates.some(w=>w.canonicalWordId===target.canonicalWordId),'Even a stale approvedTransfer=true cannot admit an interior suffix filler');
  profile.governance={profileId:'synthetic-profile',importBatchId:'synthetic-import',sourceRowHash:'a'.repeat(64)};
  for(const word of profile.wordsByCanonicalId.values())word.governance={memberId:word.canonicalWordId,memberSourceRowHash:'b'.repeat(64),dictionaryWordSourceRowHash:'c'.repeat(64),dictationId:word.canonicalWordId,dictationSourceRowHash:'d'.repeat(64),...(word.targetSuffix?{resolver:{mappingIds:['synthetic-mapping'],visibilityEventIds:['synthetic-event'],sourceHash:'e'.repeat(64)}}:{})};
  const item={learningItemId:'synthetic',childId:'synthetic',canonicalWordId:target.canonicalWordId,microSkillKey:curriculum.key,itemStatus:'pending' as const,sourceKind:'verified_misspelling' as const,sourceRef:'resolver',sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:'2026-12-10',rowStatus:'active' as const};
  const selected=selectDynamicAffixWordLab({profiles:[profile],learningItems:[item]});assert(selected,curriculum.key);assert(selected.transfers.every(w=>!w.targetSuffix));
  const legacy=compileDynamicAffixWordLabPayload(selected);assert(legacy);
  const compiled=compileDynamicAffixWordLabDecision(selected,{mode:'shared_authoritative'});assert(compiled.ok,JSON.stringify(compiled));
  const word=compiled.payload.words.lesson.find(w=>w.canonicalWordId===target.canonicalWordId)!;assert.deepEqual(suffixTargetParts(word)?.cuts,target.splitPoints);assert.deepEqual(word.targetSuffix,target.targetSuffix);
  const plan=buildDynamicAffixAssignmentPlan({basePlan,selection:selected,payload:compiled.payload});
  const persist=planAssignmentPersistence(plan,{parentUserId:'synthetic',existingHeaders:[]});assert(persist.header);
  const resolved=resolveDynamicAffixLessonAuthorityV3(compiled.payload);assert(resolved);
  const snapshot=compileDynamicAffixSpecialistSnapshotV3({payload:resolved,selection:selected,compilerDecision:compiled,header:persist.header,items:persist.items});
  assert.equal(snapshot.contentVersions.filter(a=>a.authorityType==='suffix_resolver_mapping').length,1);
  const missing=structuredClone(snapshot);missing.contentVersions=missing.contentVersions.filter(a=>a.authorityType!=='suffix_resolver_mapping');
  const {sourceFingerprint:ignored,...provenance}=missing.provenance;void ignored;missing.provenance.sourceFingerprint=fingerprintSnapshotValue({...missing,provenance});
  assert(!validateCompiledSpecialistSnapshotV3(missing).ok,'A self-consistent snapshot without resolver authority must be rejected');
  target.resolverMapped=false;assert.equal(selectDynamicAffixWordLab({profiles:[profile],learningItems:[item]}),null,'Unmapped, withdrawn or unaudited words cannot launch a lesson');
  const bad=compileDynamicAffixWordLabDecision(selected,{mode:'shared_authoritative'});assert(!bad.ok,'Compiler independently rejects a resolver-less target');
  cases++;
 }
}
const wrong=make('D4_MOR_SUFFIXES_FUL_LESS','ful','success','ly');assert.deepEqual(wrong.parts.map(p=>p.text),['success','ful','ly']);assert.deepEqual(wrong.splitPoints,[7,10]);
const shortenedParts:CanonicalPart[]=[{id:'base',kind:'base',sourceText:'remark',surfaceText:'remark',gloss:'To notice or comment',displayRange:{start:0,end:6}},{id:'able',kind:'suffix',sourceText:'able',surfaceText:'ab',gloss:'worthy of',displayRange:{start:6,end:8}},{id:'ly',kind:'suffix',sourceText:'ly',surfaceText:'ly',gloss:'in a way',displayRange:{start:8,end:10}}];
const shortened=suffixTeachingPattern({skill:'D4_MOR_SUFFIXES_ABLE_IBLE',word:'remarkably',partOfSpeech:'adverb',parts:shortenedParts});assert(shortened);assert.deepEqual(shortened.parts.map(p=>p.surfaceText),['remark','ab','ly']);assert.deepEqual(shortened.targetSuffix,{start:6,end:8,partId:'able'});
const notSuffix=[{id:'root',kind:'base',sourceText:'test',surfaceText:'test',gloss:'Test',displayRange:{start:0,end:4}},{id:'later',kind:'base',sourceText:'fully',surfaceText:'fully',gloss:'Unsplit base',displayRange:{start:4,end:9}}] as CanonicalPart[];
assert.equal(suffixTeachingPattern({skill:'D4_MOR_SUFFIXES_FUL_LESS',word:'testfully',partOfSpeech:'adverb',parts:notSuffix}),null,'Letter matches do not invent morphemes');
console.log(JSON.stringify({passed:true,lessons:SUFFIX_CURRICULUM.length,forms:cases,mappedTargets:true,fillersExcluded:true,unauditedTargetsRejected:true,bothCompilers:true}));
