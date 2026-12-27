import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {buildReviewWorkbook,readReviewWorkbook} from "../lib/teaching-dictionary-manager/review-workbook";
import {parseMultiSenseCsv,type MultiSenseCsvBundle} from "../lib/teaching-dictionary-manager/multi-sense-csv";
import {REGULAR_PLURAL_SKILL,pluralWorkbookChoice} from "../lib/teaching-dictionary-manager/plural-workbook-contract";
import {supportsReviewWorkbook} from "../lib/teaching-dictionary-manager/bulk-review-scope";

const bundle=(word:string,base:string):MultiSenseCsvBundle=>({wordId:"",displayWord:word,sourceSenseReviewedAt:"",
  senseSet:{pronunciations:[{id:"uk",ipa:word==="toys"?"/ˈtɔɪz/":"/ˈtɔɪ/",spokenSyllableCount:1,stressPattern:"primary"}],
    senses:[{id:"noun",definition:word==="toys"?"Objects used for playing.":"An object used for playing.",partOfSpeech:"noun",pronunciationId:"uk",dictationSentence:`We found ${word}.`,dictationTargetTokenIndex:2}]},
  analyses:[{senseId:"noun",parts:[{id:"base",kind:"base",sourceText:base,surfaceText:base,gloss:"an object used for playing",displayRange:{start:0,end:base.length}},...(word===base?[]:[{id:"plural",kind:"suffix" as const,sourceText:"s",surfaceText:"s",gloss:"more than one",displayRange:{start:base.length,end:word.length}}])],
    joins:word===base?[]:[{afterPartId:"base",beforePartId:"plural",joinType:"none"}],transformations:[],wordSum:word===base?word:`${base} + s → ${word}`,familyKey:"",componentPartId:"base",relationshipKind:word===base?"free_base":"regular_inflection",requestedSkillKeys:[]}]});

async function main(){
 const bundles=[bundle("toys","toy"),bundle("toy","toy")],before=JSON.stringify(bundles);
 const bytes=await buildReviewWorkbook({skill:REGULAR_PLURAL_SKILL,title:"Regular plural authoring proof",bundles,
   supportingWordKeys:new Set(["toy"]),reviewedSupportingKeys:new Set(["toy"]),notes:new Map(),families:new Map(),
   selectedSenseIds:new Map([["toys",["noun"]]]),dictionaryDivisions:new Map([["toys","toys"],["toy","toy"]]),
   suffixFacts:new Map(bundles.map(b=>[b.displayWord,{age_band:"early_primary",frequency_band:"high",complexity_band:"low",has_schwa:"No"}])),
   pluralFacts:new Map([["toys:noun",{plural_teaching_base:"toy",plural_base_sense:"noun",plural_meaning_activity:"match_only"}]])});
 const buffer=()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;
 const first=await readReviewWorkbook(buffer(),REGULAR_PLURAL_SKILL),retry=await readReviewWorkbook(buffer(),REGULAR_PLURAL_SKILL);
 assert.equal(JSON.stringify(bundles),before);assert.equal(first.csv,retry.csv);
 const parsed=parseMultiSenseCsv(first.csv);assert.deepEqual(parsed.find(b=>b.displayWord==="toys")!.analyses[0].requestedSkillKeys,[REGULAR_PLURAL_SKILL]);
 assert.deepEqual(parsed.find(b=>b.displayWord==="toy")!.analyses[0].requestedSkillKeys,[]);
 assert.equal(first.pluralFacts.size,1);assert.equal(first.supportingRevisionRows.size,1);
 assert.equal(first.suffixFacts.size,2,"support and target bands survive native read");
 assert.equal([...first.pluralFacts.values()][0].plural_meaning_activity,"match_only");
 const xlsx=new ExcelJS.Workbook();await xlsx.xlsx.load(bytes as unknown as ExcelJS.Buffer);
 const sheet=xlsx.getWorksheet("Words to review")!,headers=sheet.getRow(3).values as string[];
 const column=headers.indexOf("Plural meaning activity");assert(column>0);assert.equal(sheet.getCell(4,column).dataValidation.type,"list");
 sheet.getCell(4,column).value="Invented activity";
 const bad=Buffer.from(await xlsx.xlsx.writeBuffer());await assert.rejects(()=>readReviewWorkbook(bad.buffer.slice(bad.byteOffset,bad.byteOffset+bad.byteLength),REGULAR_PLURAL_SKILL),/Choose Meaning Match/);
 assert.throws(()=>pluralWorkbookChoice({display_word:"babies",part_of_speech:"noun",plural_teaching_base:"baby",plural_meaning_activity:"Meaning Match"}),/keep its complete/);
 assert.throws(()=>pluralWorkbookChoice({display_word:"toys",part_of_speech:"verb",plural_teaching_base:"toy",plural_meaning_activity:"Meaning Match"}),/plural noun/);
 assert.equal(supportsReviewWorkbook(REGULAR_PLURAL_SKILL),false,"authoring work does not enable the live upload/publisher");
 console.log("Plural native authoring: target/support separation, bands, choices, original retry, invalid choices and closed live route passed.");
}
void main();
