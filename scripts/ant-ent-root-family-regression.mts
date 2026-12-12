import assert from 'node:assert/strict';
import { evaluateLessonCandidate, type CandidateInput } from '../lib/teaching-dictionary-manager/lesson-candidate';
import type { CanonicalPart } from '../lib/teaching-dictionary-manager/canonical-morphology';
process.env.ADLE_SUFFIX_CURRICULUM_V2 = 'enabled';
const skill = 'D4_MOR_SUFFIXES_ANT_ENT';
function fixture(word: string, specs: Array<[CanonicalPart['kind'], string, string]>, count: number, stress: string, pos = 'adjective'): CandidateInput {
 let start = 0;
 const parts: CanonicalPart[] = specs.map(([kind, text, gloss], i) => { const end = start + text.length; const part = {id: 'part-'+i, kind, sourceText:text, surfaceText:text, gloss, displayRange:{start,end}}; start=end; return part; });
 const anchor = parts.find(p=>p.kind==='root'||p.kind==='base')!;
 return {wordId:'11111111-1111-4111-8111-111111111111',displayWord:word,skillKey:skill,senseId:'teaching',senseSet:{senses:[{id:'teaching',definition:'Reviewed meaning of '+word,partOfSpeech:pos,pronunciationId:'uk',dictationSentence:'Use '+word+' here.',dictationTargetTokenIndex:1}],pronunciations:[{id:'uk',ipa:'/test/',spokenSyllableCount:count,stressPattern:stress}]},morphology:{analysisStatus:'approved',reviewStatus:'approved_for_first_exposure',parts,joins:parts.slice(1).map((p,i)=>({afterPartId:parts[i].id,beforePartId:p.id,joinType:'none'})),transformations:[],wordSum:parts.map(p=>p.sourceText).join(' + ')+' → '+word},familyLinks:[{sense_id:'teaching',family_key:anchor.sourceText+'_base_family',component_part_id:anchor.id,relationship_kind:'derived'}]};
}
const rootCases = [
 fixture('dominant',[['root','domin','Rule or be in charge.'],['suffix','ant','Doing or tending to …']],3,'primary-unstressed-unstressed'),
 fixture('migrant',[['root','migr','Move from one place to another.'],['suffix','ant','Someone who …']],2,'primary-unstressed','noun'),
 fixture('important',[['prefix','im','in or into'],['root','port','Carry'],['suffix','ant','Being or showing …']],3,'unstressed-primary-unstressed'),
 fixture('innocent',[['prefix','in','not'],['root','noc','Hurt or harm.'],['suffix','ent','Doing or tending to …']],3,'primary-unstressed-unstressed'),
];
for(const input of rootCases) assert.equal(evaluateLessonCandidate(input).status,'ready',input.displayWord+' must reuse its reviewed root family');
assert.equal(evaluateLessonCandidate(fixture('assistant',[['base','assist','Help.'],['suffix','ant','Someone who …']],3,'unstressed-primary-unstressed','noun')).status,'ready');
for(const input of rootCases){assert.equal(evaluateLessonCandidate({...input,familyLinks:[]}).status,'needs_facts');assert.notEqual(evaluateLessonCandidate({...input,senseId:'wrong'}).status,'ready');}
const support=fixture('fid',[['root','fid','Trust.']],1,'primary','root');assert.equal(evaluateLessonCandidate(support).status,'not_match');assert(evaluateLessonCandidate(support).issues.some(i=>i.code==='ROOT_SUPPORT_ONLY'));
assert.notEqual(evaluateLessonCandidate(fixture('frequent',[['base','frequent','Happening often.']],2,'primary-unstressed')).status,'ready');
console.log('ant/ent reviewed root families accepted; missing families, wrong senses, support entries and ending-only words remain blocked');
