import assert from 'node:assert/strict';import ExcelJS from 'exceljs';
import {latinRootReviewFeedback,latinRootReviewIssues,latinRootSpellingReviewEligible,LATIN_ROOT_REVIEW_SKILL} from '../lib/teaching-dictionary-manager/latin-root-review';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {supportsReviewWorkbook} from '../lib/teaching-dictionary-manager/bulk-review-scope';
import type {CanonicalLatinRootFamily} from '../lib/adle/morphology/latin-root-word-facts';
import type {MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='staging';process.env.NEXT_PUBLIC_SUPABASE_URL='https://qkpjbajicacbrphthibk.supabase.co';
const family:CanonicalLatinRootFamily={familyKey:'synthetic-port',revision:1,rootWordId:'00000000-0000-4000-8000-000000000001',rootSenseId:'root',root:'port',meaning:'Carry',origin:'Latin',reviewStatus:'approved'};
const bundle:MultiSenseCsvBundle={wordId:'00000000-0000-4000-8000-000000000002',displayWord:'portable',sourceSenseReviewedAt:'2026-11-27T00:00:00.000Z',senseSet:{pronunciations:[{id:'british',ipa:'/ˈpɔː.tə.bəl/',spokenSyllableCount:3,stressPattern:'primary-unstressed-unstressed'}],senses:[{id:'carry',definition:'Easy to carry.',partOfSpeech:'adjective',pronunciationId:'british',dictationSentence:'The portable lamp is small.',dictationTargetTokenIndex:1}]},analyses:[{senseId:'carry',parts:[{id:'root',kind:'root',sourceText:'port',surfaceText:'port',gloss:'Carry',displayRange:{start:0,end:4}},{id:'suffix',kind:'suffix',sourceText:'able',surfaceText:'able',gloss:'able to be',displayRange:{start:4,end:8}}],joins:[{afterPartId:'root',beforePartId:'suffix',joinType:'none'}],transformations:[],wordSum:'port + able → portable',familyKey:family.familyKey,componentPartId:'root',relationshipKind:'derived',requestedSkillKeys:[]}]};
assert(supportsReviewWorkbook(LATIN_ROOT_REVIEW_SKILL));assert.deepEqual(latinRootReviewIssues(bundle,'carry',[family]),[]);
assert(latinRootReviewIssues(bundle,'carry',[{...family,origin:'Greek'}]).length);
assert(latinRootSpellingReviewEligible(bundle,[family],new Set([bundle.wordId])));
const mixedAnchor={...bundle,wordId:family.rootWordId};assert(!latinRootSpellingReviewEligible(mixedAnchor,[family],new Set([bundle.wordId])),"Mixed root anchors must not enter the ordinary root spelling workbook merely through a saved request");
const root=structuredClone(bundle);root.senseSet.senses[0].partOfSpeech='root';assert(latinRootReviewIssues(root,'carry',[family])[0].includes('root-only'));
const noStress=structuredClone(bundle);noStress.senseSet.pronunciations[0].stressPattern='';assert(latinRootReviewIssues(noStress,'carry',[family]).some(i=>i.includes('stress')));
const base=structuredClone(bundle);base.analyses[0].parts[0].kind='base';assert(latinRootReviewIssues(base,'carry',[family]).length);
const wrongSentence=structuredClone(bundle);wrongSentence.senseSet.senses[0].dictationTargetTokenIndex=4;assert(latinRootReviewIssues(wrongSentence,'carry',[family]).length);
const connector=structuredClone(bundle);connector.wordId='00000000-0000-4000-8000-000000000004';connector.displayWord='uniform';connector.senseSet.senses[0]={...connector.senseSet.senses[0],id:'adjective',definition:'Having one appearance.',dictationSentence:'The tiles are uniform.',dictationTargetTokenIndex:3};connector.senseSet.senses.push({...connector.senseSet.senses[0],id:'noun',definition:'Matching clothing.'});
const unFamily={...family,familyKey:'synthetic-un',root:'un',meaning:'One'};
const unAnalysis={...connector.analyses[0],familyKey:unFamily.familyKey,senseId:'adjective',parts:[{id:'root',kind:'root' as const,sourceText:'un',surfaceText:'un',gloss:'One',displayRange:{start:0,end:2}},{id:'link',kind:'connector' as const,sourceText:'i',surfaceText:'i',gloss:'link',displayRange:{start:2,end:3}},{id:'form',kind:'root' as const,sourceText:'form',surfaceText:'form',gloss:'Shape',displayRange:{start:3,end:7}}],wordSum:'un + i + form → uniform'};
unAnalysis.joins=unAnalysis.parts.slice(1).map((p,i)=>({afterPartId:unAnalysis.parts[i].id,beforePartId:p.id,joinType:'none'}));connector.analyses=[unAnalysis,{...unAnalysis,senseId:'noun'}];const connectorIssues=latinRootReviewIssues(connector,undefined,[unFamily]);assert(connectorIssues.some(i=>i.includes('Choose one')));assert(!connectorIssues.some(i=>i.includes('connector support')||i.includes('multiple roots')));
const secondaryBase=structuredClone(connector);for(const a of secondaryBase.analyses)a.parts[2].kind='base';const secondaryBaseIssues=latinRootReviewIssues(secondaryBase,undefined,[unFamily]);assert.deepEqual(secondaryBaseIssues,['Choose one reviewed teaching meaning for this word.']);assert(!secondaryBaseIssues.some(i=>i.includes('add a separate reviewed root analysis')));
const wholeBase=structuredClone(bundle);wholeBase.analyses[0].parts=[{...wholeBase.analyses[0].parts[0],kind:'base',sourceText:'portable',surfaceText:'portable'}];assert(latinRootReviewIssues(wholeBase,undefined,[family])[0].includes('whole base'));wholeBase.senseSet.senses[0].partOfSpeech='root';assert(latinRootReviewIssues(wholeBase,'carry',[family])[0].includes('root-only'));
const missing:MultiSenseCsvBundle={...bundle,wordId:'00000000-0000-4000-8000-000000000003',displayWord:'predict',sourceSenseReviewedAt:'',senseSet:{pronunciations:[{id:'british',ipa:'',spokenSyllableCount:null,stressPattern:''}],senses:[{id:'review',definition:'',partOfSpeech:'',pronunciationId:'british'}]},analyses:[]};
const bytes=await buildReviewWorkbook({skill:LATIN_ROOT_REVIEW_SKILL,title:'Common Latin roots',bundles:[bundle,missing],notes:new Map([[missing.wordId,'Missing meaning, pronunciation and reviewed root parts.']]),families:new Map([['port',[family.familyKey]]]),requestedSenses:new Map([[bundle.wordId,'carry']]),rootReviewFacts:new Map([[bundle.wordId,{root:'port',origin:'Latin',meaning:'Carry'}]])});
const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);const sheet=wb.getWorksheet('Words to review')!;const headers=sheet.getRow(3).values as string[];const col=(name:string)=>headers.indexOf(name);assert.equal(sheet.getRow(4).getCell(col('Word')).value,'portable');assert.equal(sheet.getRow(5).getCell(col('Meaning')).fill.type,'pattern');assert.equal(sheet.getRow(5).getCell(col('IPA')).fill.type,'pattern');
const parsed=await readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,LATIN_ROOT_REVIEW_SKILL,{decisions:[],resolve:async()=>({key:family.familyKey,base:'port',meaning:'Carry',partOfSpeech:'root',kind:'bound_root'})});assert.equal(parsed.reviewSummary.selectedWords,1);assert(parsed.csv.includes(LATIN_ROOT_REVIEW_SKILL));assert(parsed.csv.includes(bundle.wordId));assert(!parsed.csv.includes('Family origin (read only)'));
console.log('PASS: Latin workbook scope, origin/root/sense/pronunciation/target checks, missing-cell highlights, preserved IDs and selected-meaning round trip.');

const mixedFeedback=latinRootReviewFeedback(connector,undefined,[unFamily]);
assert.equal(mixedFeedback.spreadsheetFixes.length,1);assert(mixedFeedback.spreadsheetFixes[0].includes('Choose one'));
assert.equal(mixedFeedback.lessonDevelopment.length,0);
const developmentFeedback=latinRootReviewFeedback(secondaryBase,'adjective',[unFamily]);
assert.deepEqual(developmentFeedback.spreadsheetFixes,[]);assert.equal(developmentFeedback.lessonDevelopment.length,0);
const missingPartsFeedback=latinRootReviewFeedback(missing,'review',[family]);
assert.deepEqual(missingPartsFeedback.lessonDevelopment,[]);assert(missingPartsFeedback.spreadsheetFixes[0].includes('Approve the word parts'));
const exportBytes=await buildReviewWorkbook({skill:LATIN_ROOT_REVIEW_SKILL,title:'Needs attention',bundles:[bundle,missing,connector],notes:new Map(),families:new Map([['port',[family.familyKey]]]),requestedSenses:new Map([[bundle.wordId,'carry']]),latinRootReview:new Map([
 [bundle.wordId,{status:'Already live',spreadsheetFixes:[],lessonDevelopment:[],publicationRequirements:[]}],
 [missing.wordId,{status:'Excluded',spreadsheetFixes:[],lessonDevelopment:[],publicationRequirements:[]}],
 [connector.wordId,{status:'Needs attention',...mixedFeedback,lessonDevelopment:['Synthetic future activity support'],publicationRequirements:[]}]
])});
const exportsBook=new ExcelJS.Workbook();await exportsBook.xlsx.load(exportBytes as unknown as ExcelJS.Buffer);
const exportsSheet=exportsBook.getWorksheet('Words to review')!;
const exportHeaders=exportsSheet.getRow(3).values as string[];const exportCol=(name:string)=>exportHeaders.indexOf(name);
assert.equal(exportsSheet.getRow(5).getCell(exportCol('Use in lesson')).value,'No');
assert.equal(exportsSheet.getRow(6).getCell(exportCol('Review status (read only)')).value,'Needs attention');
assert(String(exportsSheet.getRow(6).getCell(exportCol('Fix in spreadsheet')).value).includes('Choose one'));
assert(!String(exportsSheet.getRow(6).getCell(exportCol('Fix in spreadsheet')).value).includes('Synthetic future activity support'));
assert(String(exportsSheet.getRow(6).getCell(exportCol('Needs lesson development')).value).includes('Synthetic future activity support'));
for(const name of ['Use in lesson','Word family','Part of speech','Part 1 kind','Part 1 spelling change type']) assert.equal(exportsSheet.getRow(4).getCell(exportCol(name)).dataValidation.type,'list',name);
// Guidance is informational and cannot change selection or canonical facts on import.
exportsSheet.getRow(4).getCell(exportCol('Needs lesson development')).value={formula:'1+1'};
const withGuidance=await exportsBook.xlsx.writeBuffer();
const parseExport=(buffer:Uint8Array)=>readReviewWorkbook(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength) as ArrayBuffer,LATIN_ROOT_REVIEW_SKILL,{decisions:[],resolve:async()=>({key:family.familyKey,base:'port',meaning:'Carry',partOfSpeech:'root',kind:'bound_root'})});
const parsedExport=await parseExport(withGuidance as unknown as Uint8Array);assert.equal(parsedExport.reviewSummary.selectedWords,1);assert(!parsedExport.csv.includes('Needs lesson development'));
// Previous downloaded Latin workbooks still upload with the old column layout.
const guidanceCols=['Review status (read only)','Fix in spreadsheet','Needs lesson development','Other publishing requirements'].map(exportCol).sort((a,b)=>b-a);
for(const column of guidanceCols) exportsSheet.spliceColumns(column,1);
const legacyBytes=await exportsBook.xlsx.writeBuffer();const legacyParsed=await parseExport(legacyBytes as unknown as Uint8Array);
assert.equal(legacyParsed.csv,parsedExport.csv);
console.log('PASS: structured action categories, workbook guidance, retained dropdowns, excluded defaults, ignored report columns and legacy workbook upload.');

const incompleteAndUnsupported=structuredClone(secondaryBase);for(const a of incompleteAndUnsupported.analyses)a.parts[2].gloss='';
const mixedIncomplete=latinRootReviewFeedback(incompleteAndUnsupported,'adjective',[unFamily]);
assert(mixedIncomplete.spreadsheetFixes.length>0);assert.equal(mixedIncomplete.lessonDevelopment.length,0);
const twoRootsOnly=structuredClone(connector);twoRootsOnly.displayWord='unform';
for(const a of twoRootsOnly.analyses){a.parts=a.parts.filter(p=>p.kind!=='connector');a.joins=[{afterPartId:'root',beforePartId:'form',joinType:'none'}];}
for(const sense of twoRootsOnly.senseSet.senses){sense.dictationSentence='The tiles are unform.';sense.dictationTargetTokenIndex=3;}
const twoRootsFeedback=latinRootReviewFeedback(twoRootsOnly,'adjective',[unFamily]);assert.deepEqual(twoRootsFeedback,{spreadsheetFixes:[],lessonDevelopment:[]});
console.log('PASS: completed extended structures no longer need lesson development; incomplete reviewed facts still block publication.');
