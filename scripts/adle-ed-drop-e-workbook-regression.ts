import assert from 'node:assert/strict';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {parseMultiSenseCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {ED_DROP_E_SKILL,ED_REGULAR_SKILL} from '../lib/teaching-dictionary-manager/ed-workbook-contract';
import {edCanonicalFactIssues} from '../lib/teaching-dictionary-manager/ed-overview-recipe';
import {edEligibleSenseIds} from '../lib/teaching-dictionary-manager/ed-choice-inference';

async function main(){
 const examples=[['hope','hoped','ˈhəʊpt','hoped','primary'],['smile','smiled','ˈsmaɪld','smiled','primary'],['hate','hated','ˈheɪtɪd','ha·ted','primary-unstressed'],['prepare','prepared','prɪˈpeəd','pre·pared','unstressed-primary']];
 const bundles:MultiSenseCsvBundle[]=examples.map(([base,word,ipa,divisions,stress],i)=>({
  wordId:`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,displayWord:word,sourceSenseReviewedAt:'2026-12-22T00:00:00Z',
  senseSet:{senses:[{id:'past',definition:'Did the action in the past.',partOfSpeech:'verb',pronunciationId:'uk',dictationSentence:`We ${word}.`,dictationTargetTokenIndex:1}],pronunciations:[{id:'uk',ipa,spokenSyllableCount:divisions.split('·').length,stressPattern:stress}]},
  analyses:[{senseId:'past',parts:[{id:'base',kind:'base',sourceText:base,surfaceText:base.slice(0,-1),gloss:'Do the action.',displayRange:{start:0,end:base.length-1}},{id:'ed',kind:'suffix',sourceText:'ed',surfaceText:'ed',gloss:'this action happened in the past',displayRange:{start:base.length-1,end:word.length}}],joins:[{afterPartId:'base',beforePartId:'ed',joinType:'none'}],transformations:[{type:'drop_final_e',sourcePartId:'base',sourceText:base,surfaceText:base.slice(0,-1),explanation:'Drop final e.'}],wordSum:`${base} + ed → ${word}`,familyKey:'fixture-family',componentPartId:'base',relationshipKind:'regular_inflection',requestedSkillKeys:[]}],
 }));
 const before=JSON.stringify(bundles);
 for(const[b,i]of bundles.map((b,i)=>[b,i]as const)){
  assert.deepEqual(edEligibleSenseIds(b,ED_DROP_E_SKILL,examples[i][3]),['past'],b.displayWord+JSON.stringify(edCanonicalFactIssues(b,'past',examples[i][3])));
  assert.deepEqual(edEligibleSenseIds(b,ED_REGULAR_SKILL,examples[i][3]),[]);
 }
 const wrong=structuredClone(bundles[0]);wrong.displayWord='hopped';assert.deepEqual(edEligibleSenseIds(wrong,ED_DROP_E_SKILL,'hopped'),[]);
 const bytes=await buildReviewWorkbook({skill:ED_DROP_E_SKILL,title:'Drop-e native workbook contract',bundles,notes:new Map(),families:new Map(),selectedSenseIds:new Map(bundles.map(b=>[b.wordId,['past']])),dictionaryDivisions:new Map(bundles.map((b,i)=>[b.wordId,examples[i][3]])),edFacts:new Map(bundles.map((b,i)=>[b.wordId+':past',{ed_teaching_base:examples[i][0],ed_base_sense:'approved-base-meaning',ed_grammatical_function:'past_tense'}]))});
 const parse=()=>readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)as ArrayBuffer,ED_DROP_E_SKILL);
 const first=await parse(),retry=await parse();assert.equal(first.csv,retry.csv);assert.equal(first.edFacts.size,4);
 const round=parseMultiSenseCsv(first.csv);assert.equal(round.length,4);for(const b of round)assert.deepEqual(b.analyses[0].requestedSkillKeys,[ED_DROP_E_SKILL]);
 assert.equal(JSON.stringify(bundles),before);
 console.log('Drop-e workbook: /t/, /d/, /ɪd/ keep Drop-e identity; longer bases allowed; other spelling rules rejected; native choices and original retry round-trip without changing approved input.');
}
void main();
