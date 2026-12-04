import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {prepareReviewedCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
const skill='D4_MOR_PREFIXES_DIS_MIS';
const words=['dislike','disagree','mislead','misplace'];
const bundles:MultiSenseCsvBundle[]=words.map((word,index)=>{const prefix=word.startsWith('dis')?'dis':'mis',base=word.slice(prefix.length);
 return {wordId:'00000000-0000-4000-8000-'+String(index+1).padStart(12,'0'),displayWord:word,sourceSenseReviewedAt:'',
 senseSet:{senses:[{id:'review',definition:'A reviewed teaching meaning.',partOfSpeech:'verb',pronunciationId:'uk',dictationSentence:'Please '+word+'.',dictationTargetTokenIndex:1}],
 pronunciations:[{id:'uk',ipa:'/test/',spokenSyllableCount:2,stressPattern:'unstressed-primary'}]},
 analyses:[{senseId:'review',parts:[{id:'prefix',kind:'prefix',sourceText:prefix,surfaceText:prefix,gloss:prefix==='dis'?'not or opposite':'wrongly or badly',displayRange:{start:0,end:prefix.length}},
 {id:'base',kind:'base',sourceText:base,surfaceText:base,gloss:'A reviewed base meaning.',displayRange:{start:prefix.length,end:word.length}}],joins:[{afterPartId:'prefix',beforePartId:'base',joinType:'none'}],transformations:[],wordSum:prefix+' + '+base+' → '+word,
 familyKey:base+'_family',componentPartId:'base',relationshipKind:'derived',requestedSkillKeys:[skill]}]};});
const bytes=await buildReviewWorkbook({skill,title:'Skipped review regression',bundles,notes:new Map(),families:new Map(),requestedSenses:new Map(bundles.map(b=>[b.wordId,'review']))});
const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes as never);const sheet=wb.getWorksheet('Words to review')!;
for(const [index,choice]of ['Yes','Review','No',''].entries())sheet.getCell(index+4,4).value=choice;
const read=async()=>{const raw=await wb.xlsx.writeBuffer();return readReviewWorkbook(new Uint8Array(raw as ArrayBuffer).buffer,skill);};
const partial=await read();assert.equal(partial.reviewSummary.meaningRows,4);assert.equal(partial.reviewSummary.selectedWords,1);
assert.deepEqual(partial.reviewSummary.notImportedWords,[{word:'disagree',rows:[5],needsSelection:true},{word:'mislead',rows:[6],needsSelection:false},{word:'misplace',rows:[7],needsSelection:true}]);
assert.deepEqual(prepareReviewedCsv(partial.csv).map(e=>e.word),['dislike'],'Only explicitly selected words may be saved; never auto-approve Review/No rows.');
for(let row=4;row<=7;row++)sheet.getCell(row,4).value='Yes';
const resumed=await read();assert.equal(resumed.reviewSummary.selectedWords,4);assert.deepEqual(resumed.reviewSummary.notImportedWords,[]);
assert(prepareReviewedCsv(resumed.csv).every(e=>e.bundle),JSON.stringify(prepareReviewedCsv(resumed.csv)));
sheet.getCell(4,4).value='No';sheet.getCell(5,4).value='Review';sheet.getCell(6,4).value='No';sheet.getCell(7,4).value='';
await assert.rejects(read,/Choose Yes under Use in lesson/);
const multi=structuredClone(bundles[0]);multi.senseSet.senses.push({...multi.senseSet.senses[0],id:'other',definition:'Another meaning.'});multi.analyses.push({...structuredClone(multi.analyses[0]),senseId:'other',requestedSkillKeys:[]});
const multipleBytes=await buildReviewWorkbook({skill,title:'Multiple meanings',bundles:[multi],notes:new Map(),families:new Map(),requestedSenses:new Map([[multi.wordId,'review']])});
const multiple=await readReviewWorkbook(Uint8Array.from(multipleBytes).buffer,skill);
assert.equal(multiple.reviewSummary.meaningRows,2);assert.equal(multiple.reviewSummary.selectedWords,1);assert.deepEqual(multiple.reviewSummary.notImportedWords,[],'An unselected sense in a selected word is retained, not falsely reported as an unimported word.');
assert.equal(prepareReviewedCsv(multiple.csv)[0].bundle?.senseSet.senses.length,2);
console.log('PASS: mixed Yes/Review/No/blank workbooks report every unimported word and row, preserve intentional No choices, and clear warnings after completion.');
