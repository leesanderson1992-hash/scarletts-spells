import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {buildReviewWorkbook,readReviewWorkbook} from "../lib/teaching-dictionary-manager/review-workbook";
import {prefixWorkbookDetails} from "../lib/teaching-dictionary-manager/prefix-workbook-draft";
import {prefixWorkbookChoiceForPart} from "../lib/teaching-dictionary-manager/prefix-workbook";
import {prefixRuntimeMeaningBin} from "../lib/adle/morphology/dynamic-prefix-profile-loader";
import type {MultiSenseCsvBundle} from "../lib/teaching-dictionary-manager/multi-sense-csv";

async function main(){
 const skill="D4_MOR_PREFIXES_IN_IM_IL_IR";
 const bins=["in","im","il","ir"].map(id=>({id}));
 assert.equal(prefixRuntimeMeaningBin(skill,bins,"im","in_im"),"im");
 assert.equal(prefixRuntimeMeaningBin("D4_MOR_PREFIXES_UN",bins,"un","reverse"),"reverse");
 assert.equal(prefixRuntimeMeaningBin(skill,[{id:"in_im"}],"im","in_im"),"in_im");
 for (const sourceText of ["in","im","il","ir"]) for (const gloss of ["not","in or upon","make"])
   assert.equal(prefixWorkbookChoiceForPart(skill,{kind:"prefix",sourceText,gloss})?.gloss,gloss);
 assert.equal(prefixWorkbookChoiceForPart(skill,{kind:"prefix",sourceText:"un",gloss:"not"}),undefined);
 assert.equal(prefixWorkbookChoiceForPart("D4_MOR_PREFIXES_DIS_MIS",{kind:"prefix",sourceText:"mis",gloss:"not or opposite"}),undefined);
 const bundle:MultiSenseCsvBundle={wordId:"00000000-0000-4000-8000-000000000001",displayWord:"incomplete",sourceSenseReviewedAt:"",senseSet:{senses:[{id:"meaning",definition:"Not finished.",partOfSpeech:"adjective",pronunciationId:"spoken",dictationSentence:"The work is incomplete.",dictationTargetTokenIndex:3}],pronunciations:[{id:"spoken",ipa:"/ˌɪnkəmˈpliːt/",spokenSyllableCount:3,stressPattern:"secondary-unstressed-primary"}]},analyses:[{senseId:"meaning",parts:[{id:"prefix",kind:"prefix",sourceText:"in",surfaceText:"in",gloss:"not",displayRange:{start:0,end:2}},{id:"base",kind:"base",sourceText:"complete",surfaceText:"complete",gloss:"Finished.",displayRange:{start:2,end:10}}],joins:[{afterPartId:"prefix",beforePartId:"base",joinType:"none"}],transformations:[],wordSum:"in + complete → incomplete",familyKey:"complete",componentPartId:"base",relationshipKind:"derived",requestedSkillKeys:[]}]};
 const book=new ExcelJS.Workbook();await book.xlsx.load(Uint8Array.from(await buildReviewWorkbook({skill,title:"Prefix canonical facts",bundles:[bundle],notes:new Map(),families:new Map(),dictionaryDivisions:new Map([[bundle.wordId,"in·com·plete"]]),suffixFacts:new Map([[bundle.wordId,{age_band:"middle_primary",frequency_band:"medium",complexity_band:"medium",has_schwa:"Yes"}]]),requestedSenses:new Map([[bundle.wordId,"meaning"]])})).buffer);
 const sheet=book.getWorksheet("Words to review")!,headers=sheet.getRow(3).values as string[];
 const cell=(name:string)=>sheet.getCell(4,headers.indexOf(name));
 for(const key of ["Dictionary spoken syllable divisions","Age band","Frequency band","Complexity band","Has schwa"])assert(headers.includes(key),key);
 for(const key of ["Age band","Frequency band","Complexity band","Has schwa"])assert.equal(cell(key).dataValidation.type,"list");
 const upload=async()=>Uint8Array.from(await book.xlsx.writeBuffer() as unknown as Uint8Array).buffer;
 const options={decisions:[],resolve:async()=>({key:"complete",base:"complete",meaning:"Finished.",kind:"free_base" as const,partOfSpeech:"adjective"})};
 const parsed=await readReviewWorkbook(await upload(),skill,options);assert.equal(parsed.dictionaryDivisions.get(4),"in·com·plete");assert.equal(parsed.suffixFacts.get(4)?.age_band,"middle_primary");
 cell("Dictionary spoken syllable divisions").value="in-com-plete";
 assert.equal((await readReviewWorkbook(await upload(),skill,options)).dictionaryDivisions.get(4),"in·com·plete");
 cell("Dictionary spoken syllable divisions").value="in·complete";
 await assert.rejects(readReviewWorkbook(await upload(),skill,options),/match the spoken syllable count/);
 cell("Dictionary spoken syllable divisions").value="in·com·pleet";
 await assert.rejects(readReviewWorkbook(await upload(),skill,options),/reproduce the spelling/);
 for(const key of ["Dictionary spoken syllable divisions","Age band","Frequency band","Complexity band","Has schwa"].map(k=>headers.indexOf(k)).sort((a,b)=>b-a))sheet.spliceColumns(key,1);
 const legacy=await readReviewWorkbook(await upload(),skill,options);assert.equal(legacy.reviewSummary.selectedWords,1);assert.equal(legacy.dictionaryDivisions.size,0,"older files remain readable without inventing syllable approval");
 assert.equal(prefixWorkbookDetails({age_band:"",frequency_band:"",complexity_band:"",has_schwa:"No"})?.hasSchwa,false);
 assert.throws(()=>prefixWorkbookDetails({age_band:"wrong",frequency_band:"",complexity_band:"",has_schwa:""}),/listed age band/);
 console.log("PASS: prefix shared-fact columns, dropdowns, syllable normalization, mismatches, legacy imports and metadata validation");
}
main().catch(e=>{console.error(e);process.exitCode=1});
