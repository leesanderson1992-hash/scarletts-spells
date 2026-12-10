/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),Excel=require('exceljs');
const {buildReviewWorkbook,readReviewWorkbook}=require('../lib/teaching-dictionary-manager/review-workbook');
const {parseMultiSenseCsv}=require('../lib/teaching-dictionary-manager/multi-sense-csv');
const {workbookRowLabel}=require('../lib/teaching-dictionary-manager/workbook-row-reference');
const make=(word,pos='adjective',count=1)=>({wordId:'',displayWord:word,sourceSenseReviewedAt:'',senseSet:{senses:Array.from({length:count},(_,i)=>({id:'sense-'+i,definition:'Synthetic reviewed meaning '+i,partOfSpeech:pos,pronunciationId:'uk',dictationSentence:'We tested '+word+'.',dictationTargetTokenIndex:2})),pronunciations:[{id:'uk',ipa:'/test/',spokenSyllableCount:1,stressPattern:'primary'}]},analyses:Array.from({length:count},(_,i)=>({senseId:'sense-'+i,parts:[{id:'base',kind:'base',sourceText:word,surfaceText:word,gloss:'Synthetic base',displayRange:{start:0,end:word.length}}],joins:[],transformations:[],wordSum:word+' → '+word,requestedSkillKeys:[]}))});
(async()=>{for(const skill of ['D4_MOR_SUFFIXES_LY_ALLY','D4_MOR_PREFIXES_UN','D4_SCHWA_FINAL_AL','D4_MOR_BASE_WORDS_BASE_PLUS_SUFFIX','D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS']) {
 const bytes=await buildReviewWorkbook({skill,title:'Supporting facts',bundles:[],notes:new Map(),families:new Map()});const wb=new Excel.Workbook();await wb.xlsx.load(bytes);
 const support=wb.getWorksheet('Supporting bases'),main=wb.getWorksheet('Words to review'),heads=main.getRow(3).values;
 const baseBytes=await buildReviewWorkbook({skill,title:'Base facts',bundles:[make('real'),make('sweet','adjective',2)],notes:new Map(),families:new Map()});const baseBook=new Excel.Workbook();await baseBook.xlsx.load(baseBytes);const baseSheet=baseBook.getWorksheet('Words to review');
 for(let r=4;r<=6;r++){support.getRow(r).values=baseSheet.getRow(r).values;support.getCell(r,heads.indexOf('Use in lesson')).value='No';}
 const raw=await wb.xlsx.writeBuffer(),parsed=await readReviewWorkbook(raw,skill,{decisions:[],resolve:async()=>{throw new Error('Supporting facts must not require a lesson family');}});
 const bundles=parseMultiSenseCsv(parsed.csv);assert.equal(bundles.length,2);assert.equal(bundles[1].senseSet.senses.length,2);assert(bundles.every(b=>b.analyses.every(a=>!a.requestedSkillKeys.length)));assert.equal(parsed.pendingFamilies.length,0);assert.equal(parsed.reviewSummary.supportingWords,2);assert.equal(parsed.reviewSummary.selectedMeanings,0);assert.deepEqual(parsed.rowNumbers,[10004,10005,10006]);
 const first=await readReviewWorkbook(raw,skill,{decisions:[],resolve:async()=>null,batch:{offset:0,size:1}});assert.equal(first.rowNumbers.length,1);const second=await readReviewWorkbook(raw,skill,{decisions:[],resolve:async()=>null,batch:{offset:1,size:1}});assert.equal(second.rowNumbers.length,2);
 const targeted=await readReviewWorkbook(raw,skill,{decisions:[],resolve:async()=>null,targetRow:10005});assert.deepEqual(targeted.rowNumbers,[10005,10006]);
 // A spelling cannot be saved twice with conflicting sense sets.
 main.getRow(4).values=support.getRow(4).values;main.getCell(4,heads.indexOf('Use in lesson')).value='Yes';
 const duplicate=await wb.xlsx.writeBuffer();await assert.rejects(()=>readReviewWorkbook(duplicate,skill),/appears on both/);
 main.getRow(4).values=[]; support.getCell(3,2).value='Changed heading';await assert.rejects(async()=>readReviewWorkbook(await wb.xlsx.writeBuffer(),skill),/Supporting bases column headings/);
 }assert.equal(workbookRowLabel(10004),'Supporting bases row 4');assert.equal(workbookRowLabel(4),'Workbook row 4');console.log('PASS: supporting facts save first without lesson selection, preserve all meanings, batch by spelling, support retry addresses, reject duplicate spellings and changed headers.');})().catch(e=>{console.error(e.stack);process.exitCode=1});
