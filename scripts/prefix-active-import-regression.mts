import assert from 'node:assert/strict';
import {prefixImportAlreadyActive} from '../lib/teaching-dictionary-manager/prefix-import-continuity';
import {draftLessonBundle} from '../lib/teaching-dictionary-manager/lesson-fact-revalidation';
import type {WordDraftPayload} from '../lib/teaching-dictionary-manager/contracts';
const skill='D4_MOR_PREFIXES_SUB_INTER_SUPER',senseId='meaning';
const parts=[{id:'prefix',kind:'prefix',sourceText:'sub',surfaceText:'sub',gloss:'under',displayRange:{start:0,end:3}},
{id:'base',kind:'base',sourceText:'folder',surfaceText:'folder',gloss:'A container for files.',displayRange:{start:3,end:9}}];
const p={displayWord:'subfolder',ageBand:'middle_primary',frequencyBand:'low',complexityBand:'medium',writtenSyllableBreakdown:'sub·fold·er',metadata:{has_schwa:true},
senseSet:{senses:[{id:senseId,definition:'A folder inside another folder.',partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:'Open the subfolder.',dictationTargetTokenIndex:2}],pronunciations:[{id:'uk',ipa:'/ˈsʌbˌfəʊldə/',spokenSyllableCount:3,stressPattern:'primary-secondary-unstressed'}]},
canonicalMorphology:{parts,joins:[{afterPartId:'prefix',beforePartId:'base',joinType:'none'}],transformations:[],wordSum:'sub + folder → subfolder'},skillSenseIds:{[skill]:senseId}} as unknown as WordDraftPayload;
const b=draftLessonBundle('00000000-0000-4000-8000-000000000001',p);b.sourceSenseReviewedAt='2026-12-03T12:00:00Z';Object.assign(b.analyses[0],{familyKey:'folder',componentPartId:'base',relationshipKind:'derived'});
assert.equal(prefixImportAlreadyActive(b,skill,senseId,p),true,'Same facts remain Active');
assert.equal(prefixImportAlreadyActive(b,skill,senseId,undefined),false,'A draft without an active publication cannot count');
assert.equal(prefixImportAlreadyActive(b,skill,'other',p),false);
assert.equal(prefixImportAlreadyActive(b,skill,senseId,p,{ageBand:'upper_primary',frequencyBand:'',complexityBand:''}),false);
assert.equal(prefixImportAlreadyActive(b,skill,senseId,p,{ageBand:'',frequencyBand:'',complexityBand:'',hasSchwa:false}),false);
for(const mutate of [(x:typeof b)=>x.senseSet.senses[0].definition='Another meaning.',(x:typeof b)=>x.analyses[0].parts[0].gloss='above or beyond',(x:typeof b)=>x.sharedLessonFacts!.spokenDivisions='sub·fol·der']){const changed=structuredClone(b);mutate(changed);assert.equal(prefixImportAlreadyActive(changed,skill,senseId,p),false);}
console.log('PASS: unchanged Active imports retain publication; changed sense, parts, syllables, bands and schwa require checks/publication.');
