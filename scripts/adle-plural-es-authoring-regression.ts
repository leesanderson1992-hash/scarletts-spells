import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {ES_PLURAL_SKILL,REGULAR_PLURAL_SKILL,isPluralWorkbookSkill,pluralWorkbookChoice} from '../lib/teaching-dictionary-manager/plural-workbook-contract';
import {supportsReviewWorkbook} from '../lib/teaching-dictionary-manager/bulk-review-scope';
import type {MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';

async function main(){
 const make=(plural:boolean):MultiSenseCsvBundle=>({wordId:'',displayWord:plural?'boxes':'box',sourceSenseReviewedAt:'',senseSet:{pronunciations:[{id:'uk',ipa:plural?'/ˈbɒksɪz/':'/ˈbɒks/',spokenSyllableCount:plural?2:1,stressPattern:plural?'primary-unstressed':'primary'}],senses:[{id:'noun',definition:plural?'Containers used for storing things.':'A container used for storing things.',partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:plural?'We packed boxes.':'We packed a box.',dictationTargetTokenIndex:plural?2:3}]},analyses:[{senseId:'noun',parts:[{id:'base',kind:'base',sourceText:'box',surfaceText:'box',gloss:'a container',displayRange:{start:0,end:3}},...(plural?[{id:'ending',kind:'suffix' as const,sourceText:'es',surfaceText:'es',gloss:'more than one',displayRange:{start:3,end:5}}]:[])],joins:plural?[{afterPartId:'base',beforePartId:'ending',joinType:'none'}]:[],transformations:[],wordSum:plural?'box + es → boxes':'box → box',familyKey:'',componentPartId:'base',relationshipKind:plural?'regular_inflection':'free_base',requestedSkillKeys:[]}]});
 const bundles=[make(true),make(false)],before=JSON.stringify(bundles);
 const bytes=await buildReviewWorkbook({skill:ES_PLURAL_SKILL,title:'Plural -es authoring only',bundles,notes:new Map(),families:new Map(),selectedSenseIds:new Map([['boxes',['noun']]]),supportingWordKeys:new Set(['box']),dictionaryDivisions:new Map([['box','box'],['boxes','box·es']]),suffixFacts:new Map(bundles.map(b=>[b.displayWord,{age_band:'early_primary',frequency_band:'high',complexity_band:'low',has_schwa:'No'}])),pluralFacts:new Map([['boxes:noun',{plural_teaching_base:'box',plural_base_sense:'noun',plural_meaning_activity:'match_only',plural_singular_sort:'Yes'}]])});
 const file=()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;
 const result=await readReviewWorkbook(file(),ES_PLURAL_SKILL),retry=await readReviewWorkbook(file(),ES_PLURAL_SKILL);
 assert.equal(result.csv,retry.csv);assert.equal(JSON.stringify(bundles),before);
 assert.equal(result.pluralFacts.size,1);assert.equal(result.suffixFacts.size,2);
 assert.equal([...result.pluralFacts.values()][0].plural_teaching_base,'box');
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
 const target=wb.getWorksheet('Words to review')!,support=wb.getWorksheet('Supporting bases')!;
 const headers=target.getRow(3).values as string[];
 const wordColumn=(target.getRow(3).values as string[]).indexOf('Word');
 assert(wordColumn>0);
 const words=(sheet:ExcelJS.Worksheet)=>Array.from({length:sheet.rowCount-3},(_,i)=>sheet.getCell(i+4,wordColumn).text).filter(Boolean);
 assert.deepEqual(words(target),['boxes']);assert.deepEqual(words(support),['box']);
 const use=headers.indexOf('Use in lesson');assert(use>0);assert.equal(support.getCell(4,use).text,'No');
 const activity=headers.indexOf('Plural meaning activity');assert.equal(target.getCell(4,activity).dataValidation.type,'list');
 target.getCell(4,headers.indexOf('Complete singular base')).value='boxes';
 const invalid=Buffer.from(await wb.xlsx.writeBuffer());await assert.rejects(()=>readReviewWorkbook(invalid.buffer.slice(invalid.byteOffset,invalid.byteOffset+invalid.byteLength),ES_PLURAL_SKILL),/complete singular base/);
 assert.throws(()=>pluralWorkbookChoice({display_word:'boxes',part_of_speech:'noun',plural_teaching_base:'box',plural_meaning_activity:'Meaning Match'},REGULAR_PLURAL_SKILL));
 assert.throws(()=>pluralWorkbookChoice({display_word:'faces',part_of_speech:'noun',plural_teaching_base:'face',plural_meaning_activity:'Meaning Match'},ES_PLURAL_SKILL));
 assert.throws(()=>pluralWorkbookChoice({display_word:'watches',part_of_speech:'verb',plural_teaching_base:'watch',plural_meaning_activity:'Meaning Match'},ES_PLURAL_SKILL),/plural noun/);
 assert.equal(isPluralWorkbookSkill(ES_PLURAL_SKILL),true);
 const previous={url:process.env.NEXT_PUBLIC_SUPABASE_URL,flag:process.env.ADLE_PLURAL_ES_NATIVE_WORKBOOK,environment:process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT};
 try {
  process.env.ADLE_PLURAL_ES_NATIVE_WORKBOOK='enabled';
  process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='production';
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://wwohrqtunajrbwxyssjf.supabase.co';
  assert.equal(supportsReviewWorkbook(ES_PLURAL_SKILL),true,'Explicit Production flag and exact environment enable native review');
  process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='staging';
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://qkpjbajicacbrphthibk.supabase.co';
  assert.equal(supportsReviewWorkbook(ES_PLURAL_SKILL),true,'Explicit staging gate enables native review');
  delete process.env.ADLE_PLURAL_ES_NATIVE_WORKBOOK;
  assert.equal(supportsReviewWorkbook(ES_PLURAL_SKILL),false,'Staging also requires the explicit flag');
 } finally {process.env.NEXT_PUBLIC_SUPABASE_URL=previous.url;process.env.ADLE_PLURAL_ES_NATIVE_WORKBOOK=previous.flag;process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT=previous.environment;}
 console.log('Plural -es native workbook: round-trip/retry, support separation, dropdowns, invalid base, noun scope and staging-only gate passed.');
}
void main();
