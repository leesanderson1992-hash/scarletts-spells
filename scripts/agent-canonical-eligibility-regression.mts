import assert from 'node:assert/strict';
import { evaluateLessonCandidate, type CandidateInput } from '../lib/teaching-dictionary-manager/lesson-candidate';
import type { CanonicalPart } from '../lib/teaching-dictionary-manager/canonical-morphology';
process.env.ADLE_SUFFIX_CURRICULUM_V2 = 'enabled';
const skill = 'D4_MOR_SUFFIXES_AGENT_ER_OR_AR';
function fixture(word: string, specs: Array<[CanonicalPart['kind'], string, string]>, count: number, stress: string, pos = 'adjective'): CandidateInput {
 let start = 0;
 const parts: CanonicalPart[] = specs.map(([kind, text, gloss], i) => { const end = start + text.length; const part = {id: 'part-'+i, kind, sourceText:text, surfaceText:text, gloss, displayRange:{start,end}}; start=end; return part; });
 const anchor = parts.find(p=>p.kind==='root'||p.kind==='base')!;
 return {wordId:'11111111-1111-4111-8111-111111111111',displayWord:word,skillKey:skill,senseId:'teaching',senseSet:{senses:[{id:'teaching',definition:'Reviewed meaning of '+word,partOfSpeech:pos,pronunciationId:'uk',dictationSentence:'Use '+word+' here.',dictationTargetTokenIndex:1}],pronunciations:[{id:'uk',ipa:'/test/',spokenSyllableCount:count,stressPattern:stress}]},morphology:{analysisStatus:'approved',reviewStatus:'approved_for_first_exposure',parts,joins:parts.slice(1).map((p,i)=>({afterPartId:parts[i].id,beforePartId:p.id,joinType:'none'})),transformations:[],wordSum:parts.map(p=>p.sourceText).join(' + ')+' → '+word},familyLinks:[{sense_id:'teaching',family_key:anchor.sourceText+'_base_family',component_part_id:anchor.id,relationship_kind:'derived'}]};
}
const rootCases = [
 fixture('porter',[['root','port','Carry'],['suffix','er','person who']],2,'primary-unstressed','noun'),
 fixture('composer',[['prefix','com','together'],['root','pos','Put, place'],['suffix','er','person who']],3,'unstressed-primary-unstressed','noun'),
];
for(const input of rootCases) assert.equal(evaluateLessonCandidate(input).status,'ready',input.displayWord+' must retain its approved root family');
for(const gloss of ['a person or thing that does','a person who does something','a person or thing that','a person who writes','a person who runs']) {
 const input=fixture('teacher',[['base','teach','Help someone learn.'],['suffix','er',gloss]],2,'primary-unstressed','noun');
 assert.equal(evaluateLessonCandidate(input).status,'ready',gloss);
 assert.equal(evaluateLessonCandidate({...input,familyLinks:[]}).status,'needs_facts');
}
for(const input of rootCases){assert.equal(evaluateLessonCandidate({...input,familyLinks:[]}).status,'needs_facts');assert.notEqual(evaluateLessonCandidate({...input,senseId:'wrong'}).status,'ready');}
assert.notEqual(evaluateLessonCandidate(fixture('bigger',[['base','big','Large.'],['suffix','er','more']],2,'primary-unstressed','adjective')).status,'ready');
assert.notEqual(evaluateLessonCandidate(fixture('corner',[['base','corner','A place where two sides meet.']],2,'primary-unstressed','noun')).status,'ready');
assert.equal(evaluateLessonCandidate(fixture('port',[['root','port','Carry']],1,'primary','root')).status,'not_match');
console.log('Agent root families and equivalent approved glosses accepted; missing families, wrong senses, comparative and ending-only entries remain blocked');

// A lesson may select graph while retaining both photo and graph as true parts.
const { emptyMetadata, emptyMorphology, routeWithSharedFacts } = await import('../lib/teaching-dictionary-manager/contracts');
const { projectPublishedSuffixFacts } = await import('../lib/teaching-dictionary-manager/published-suffix-runtime-facts');
const photo = fixture('photographer', [['root','photo','Light'],['root','graph','Write or record'],['suffix','er','person who']],4,'unstressed-primary-unstressed-unstressed','noun');
const payload: import('../lib/teaching-dictionary-manager/contracts').WordDraftPayload = {
 displayWord:photo.displayWord, definition:photo.senseSet!.senses[0].definition, senseSet:photo.senseSet!,
 dictationSentence:photo.senseSet!.senses[0].dictationSentence!,dictationTargetTokenIndex:1,
 ageBand:'middle_primary',frequencyBand:'medium',complexityBand:'high',
 metadata:{...emptyMetadata(),syllables:'4',phoneme_hint:'/test/',stress_pattern:'unstressed-primary-unstressed-unstressed',has_schwa:true},
 canonicalMorphology:{...emptyMorphology(),analysisStatus:'approved',rawPartOfSpeech:'noun',parts:photo.morphology!.parts as CanonicalPart[],joins:photo.morphology!.joins as [],transformations:[],wordSum:photo.morphology!.wordSum!},
 provenance:{sourceCategory:'internal_authored',sourceName:'Regression fixture',sourceUrl:'',sourceLicence:'',sourceUseNote:'',confidence:'high'},
 skillKeys:[skill],skillSenseIds:{[skill]:'teaching'},routeContents:[],
};
const route={routeId:'dynamic_affix_word_lab',routeVersion:'v3',microSkillKey:skill,wordMeaning:'',wordSum:'',content:{meaningBinKey:'agent',teachingFamilyPartId:'part-1'}};
payload.routeContents=[routeWithSharedFacts(route,payload)];
const unchanged=JSON.stringify(payload);
assert.equal(payload.routeContents[0].content.semanticBaseText,'graph');
assert.equal((payload.routeContents[0].content.teachingSplitParts as CanonicalPart[])[0].sourceText,'graph');
const runtime=projectPublishedSuffixFacts(payload,skill);
assert(runtime,'A selected approved root must project without removing the other root');
assert.equal(runtime.route.content.semanticBaseText,'graph');
assert.equal(runtime.parts.length,3);
assert.equal(JSON.stringify(payload),unchanged);
const wrong=structuredClone(payload);wrong.routeContents[0].content.teachingFamilyPartId='missing';assert.equal(projectPublishedSuffixFacts(wrong,skill),null);
const missing=structuredClone(payload);delete missing.routeContents[0].content.teachingFamilyPartId;assert.equal(projectPublishedSuffixFacts(missing,skill),null);
console.log('Explicit multi-root teaching choice survives canonical route and runtime projection; missing/invalid choices remain blocked');
