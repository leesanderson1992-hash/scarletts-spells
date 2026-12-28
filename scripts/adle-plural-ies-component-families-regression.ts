import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {parseMultiSenseCsv,prepareReviewedCsv,renderMultiSenseCsvBundles,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
const skill='D4_INF_PLURALS_IES';
async function main(){
 const make=(plural:boolean):MultiSenseCsvBundle=>({wordId:'',displayWord:plural?'blueberries':'blueberry',sourceSenseReviewedAt:'',senseSet:{pronunciations:[{id:'uk',ipa:plural?'/ˈbluːˌberiz/':'/ˈbluːˌberi/',spokenSyllableCount:3,stressPattern:'primary-secondary-unstressed'}],senses:[{id:'noun',definition:plural?'Small blue fruits.':'A small blue fruit.',partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:plural?'We picked blueberries.':'We picked a blueberry.',dictationTargetTokenIndex:plural?2:3}]},analyses:[{senseId:'noun',parts:[{id:'blue',kind:'base',sourceText:'blue',surfaceText:'blue',gloss:'the colour blue',displayRange:{start:0,end:4}},{id:'berry',kind:'base',sourceText:'berry',surfaceText:plural?'berri':'berry',gloss:'a small soft fruit',displayRange:{start:4,end:9}},...(plural?[{id:'ending',kind:'suffix' as const,sourceText:'es',surfaceText:'es',gloss:'more than one',displayRange:{start:9,end:11}}]:[])],joins:[{afterPartId:'blue',beforePartId:'berry',joinType:'none'},...(plural?[{afterPartId:'berry',beforePartId:'ending',joinType:'none' as const}]:[])],transformations:plural?[{type:'change_final_y_to_i',sourcePartId:'berry',sourceText:'berry',surfaceText:'berri',explanation:'Change y to i before es.'}]:[],wordSum:plural?'blue + berry + es → blueberries':'blue + berry → blueberry',familyKey:'',componentPartId:'',relationshipKind:'',familyLinks:[{familyKey:'blue_family',componentPartId:'blue',relationshipKind:'derived'},{familyKey:'berry_family',componentPartId:'berry',relationshipKind:'derived'}],requestedSkillKeys:[]}]});
 const bundles=[make(true),make(false)],before=structuredClone(bundles),options={skill,title:'Component-family preservation',bundles,notes:new Map<string,string>(),families:new Map([['blue',['blue_family']],['berry',['berry_family']]]),supportingWordKeys:new Set(['blueberry']),selectedSenseIds:new Map([['blueberries',['noun']]]),pluralFacts:new Map([['blueberries:noun',{plural_teaching_base:'blueberry',plural_base_sense:'noun',plural_meaning_activity:'match_only' as const,plural_singular_sort:'Yes' as const}]])};
 const bytes=await buildReviewWorkbook(options),ab=(b:Buffer)=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer;
 const parsed=await readReviewWorkbook(ab(bytes),skill),retry=await readReviewWorkbook(ab(bytes),skill);assert.equal(parsed.csv,retry.csv);
 for(const e of prepareReviewedCsv(parsed.csv)){assert(e.bundle,e.error??e.word);assert.deepEqual(e.bundle.analyses[0].familyLinks,bundles.find(b=>b.displayWord===e.word)!.analyses[0].familyLinks);}
 assert.deepEqual(bundles,before);
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);const sh=wb.getWorksheet('Words to review')!,heads=sh.getRow(3).values as string[];
 const componentCol=heads.indexOf('Part 1 family key');assert(componentCol>0);assert.equal(sh.getCell(4,componentCol).dataValidation.type,'list');
 const unavailable=await readReviewWorkbook(ab(bytes),skill,{decisions:[],resolve:async()=>null});assert.equal(unavailable.pendingFamilies.length,4);for(const e of prepareReviewedCsv(unavailable.csv)){assert(e.bundle);assert(!e.bundle.analyses[0].familyLinks?.length);}
 const wrong=await readReviewWorkbook(ab(bytes),skill,{decisions:[],resolve:async()=>({key:'wrong',base:'unrelated',meaning:'Unrelated.',partOfSpeech:'noun',kind:'free_base'})});assert.equal(wrong.pendingFamilies.length,4);
 const wrongKind=await readReviewWorkbook(ab(bytes),skill,{decisions:[],resolve:async base=>({key:'wrong_kind',base,meaning:'A root.',partOfSpeech:'root',kind:'bound_root'})});assert.equal(wrongKind.pendingFamilies.length,4);
 // Optional columns cannot attach families to suffixes.
 sh.getCell(4,heads.indexOf('Part 3 family key')).value='bad_suffix_family';sh.getCell(4,heads.indexOf('Part 3 family relationship')).value='derived';const invalid=Buffer.from(await wb.xlsx.writeBuffer());await assert.rejects(()=>readReviewWorkbook(ab(invalid),skill),/base\/root component/);
 const flat=parseMultiSenseCsv(renderMultiSenseCsvBundles(bundles,{componentFamilies:true}));assert.deepEqual(flat[0].analyses[0].familyLinks,bundles[0].analyses[0].familyLinks);
 // Older -ies workbooks without optional component columns remain readable.
 for(const sheet of wb.worksheets.filter(s=>['Words to review','Supporting bases'].includes(s.name)))for(let col=sheet.columnCount;col>0;col--)if(/^Part \d+ family (key|relationship)$/.test(sheet.getCell(3,col).text))sheet.spliceColumns(col,1);
 const old=Buffer.from(await wb.xlsx.writeBuffer());await readReviewWorkbook(ab(old),skill);
 console.log('IES component families: two memberships survive XLSX/CSV/retry; input preserved; dropdowns, unavailable/wrong family blocking, suffix rejection and legacy compatibility passed.');
}
void main();
