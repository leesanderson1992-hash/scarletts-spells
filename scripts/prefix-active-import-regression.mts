import assert from 'node:assert/strict';
import {prefixImportAlreadyActive,prefixDraftAlreadyPublished} from '../lib/teaching-dictionary-manager/prefix-import-continuity';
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

p.routeContents=[{routeId:'dynamic_prefix_word_lab',routeVersion:'v2',microSkillKey:skill,wordMeaning:p.definition,wordSum:p.canonicalMorphology.wordSum,content:{prefixVariant:'sub',meaningBinKey:'under',choiceAudit:{word:'subfolder',choiceVerdicts:{sub:true,inter:false,super:false}},expectedProfileId:'old-profile',expectedSourceRowHash:'old-hash',workbookSenseRevision:'old-review'}}];
const repeated=structuredClone(p);Object.assign(repeated.routeContents[0].content,{expectedProfileId:'new-profile',expectedSourceRowHash:'new-hash',workbookSenseRevision:'new-review'});
assert.equal(prefixDraftAlreadyPublished(b,skill,repeated,p),true,'Transport tokens alone cannot requeue Active facts');
for(const mutate of [(x:typeof p)=>x.senseSet!.senses[0].definition='Another meaning.',(x:typeof p)=>x.writtenSyllableBreakdown='sub·fol·der',(x:typeof p)=>x.ageBand='upper_primary',(x:typeof p)=>x.canonicalMorphology.parts[0].gloss='above',(x:typeof p)=>x.routeContents[0].content.meaningBinKey='other',(x:typeof p)=>x.routeContents=[]]){const changed=structuredClone(repeated);mutate(changed);assert.equal(prefixDraftAlreadyPublished(b,skill,changed,p),false,'Changed facts or teaching decisions must remain visible');}
assert.equal(prefixDraftAlreadyPublished(b,skill,repeated,undefined),false,'Unpublished words cannot disappear');
console.log('PASS: duplicate prefix drafts with only new review/profile tokens stay out of review; changed facts, decisions and missing publications remain pending.');
