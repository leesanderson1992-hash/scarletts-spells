import { ingActivityDeclarations } from "../lib/adle/ing/snapshot";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { buildReviewWorkbook, readReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";
import { ingCanonicalFacts } from "../lib/teaching-dictionary-manager/ing-canonical-facts";
import { ingWordBlockers } from "../lib/adle/ing/contracts";
import { ingPreviewPool } from "../lib/adle/ing/preview-fixture";
import { compileIngLesson, validateIngLesson } from "../lib/adle/ing/lesson";
import type { MultiSenseCsvBundle } from "../lib/teaching-dictionary-manager/multi-sense-csv";

async function main(){
const skill="D4_INF_ING_ENDINGS_REGULAR";
const base:MultiSenseCsvBundle={wordId:randomUUID(),displayWord:"jump",sourceSenseReviewedAt:"",senseSet:{senses:[{id:"test-base",definition:"push yourself off the ground",partOfSpeech:"verb",pronunciationId:"test-base-uk"}],pronunciations:[{id:"test-base-uk",ipa:"/ˈdʒʌmp/",spokenSyllableCount:1,stressPattern:"primary"}]},analyses:[{senseId:"test-base",parts:[{id:"base",kind:"base",sourceText:"jump",surfaceText:"jump",gloss:"push yourself off the ground",displayRange:{start:0,end:4}}],joins:[],transformations:[],wordSum:"jump",familyKey:"test-family",componentPartId:"base",relationshipKind:"free_base",requestedSkillKeys:[]}]};
const target:MultiSenseCsvBundle={wordId:randomUUID(),displayWord:"jumping",sourceSenseReviewedAt:"",senseSet:{senses:[{id:"test-target",definition:"pushing yourself off the ground",partOfSpeech:"verb",pronunciationId:"test-target-uk",dictationSentence:"The frog is jumping over a log.",dictationTargetTokenIndex:3}],pronunciations:[{id:"test-target-uk",ipa:"/ˈdʒʌmpɪŋ/",spokenSyllableCount:2,stressPattern:"primary-unstressed"}]},analyses:[{senseId:"test-target",parts:[...base.analyses[0].parts,{id:"ending",kind:"suffix",sourceText:"ing",surfaceText:"ing",gloss:"doing this action",displayRange:{start:4,end:7}}],joins:[{afterPartId:"base",beforePartId:"ending",joinType:"none"}],transformations:[],wordSum:"jump + ing → jumping",familyKey:"test-family",componentPartId:"base",relationshipKind:"regular_inflection",requestedSkillKeys:[skill]}]};
const facts=ingCanonicalFacts(target,"test-target","jump·ing"),baseFacts=ingCanonicalFacts(base,"test-base","jump");assert(facts&&baseFacts);
assert.equal(ingCanonicalFacts(target,"missing","jump·ing"),null);
assert.equal(ingCanonicalFacts(target,"test-target","jumping"),null,"one division cannot claim two spoken syllables");
const mismatched=structuredClone(base);mismatched.senseSet.senses[0].partOfSpeech="noun";assert.equal(ingCanonicalFacts(mismatched,"test-base","jump"),null);
const word={...ingPreviewPool(skill)[0],canonicalWordId:target.wordId,base:"jump",word:"jumping",meaning:facts.meaning,senseId:facts.senseId,pronunciationId:facts.pronunciation.id,pronunciationIpa:facts.pronunciation.ipa,dictationSentence:facts.dictationSentence,audioText:facts.dictationSentence,facts,baseFacts};
assert.deepEqual(ingWordBlockers(word,true),[]);assert(ingWordBlockers({...word,baseFacts:undefined},true).includes("canonical_facts_incomplete"));
const pool=ingPreviewPool(skill).slice(0,6).map((w,i)=>i===0?word:w);
const historical=compileIngLesson({ok:true,words:pool.map((w,i)=>({...w,learningItemId:i?null:"test-learning"})),queuedTargets:[{canonicalWordId:word.canonicalWordId,learningItemId:"test-learning"}],deferredLearningItemIds:[]},"test-synthetic","dev_fixture");assert(validateIngLesson(historical,true));assert.equal(historical.canonicalFactsVersion,undefined);
const declarations=ingActivityDeclarations({...historical,words:historical.words.map(w=>w.canonicalWordId===word.canonicalWordId?{...w,facts}:w)});
assert.equal(declarations.find(a=>a.activityId===`dictation:${word.canonicalWordId}`)?.payload.targetTokenIndex,3,"issued activity freezes the approved sentence target position");
const blankBytes=await buildReviewWorkbook({skill,title:"Synthetic blank regular ing template",bundles:[],notes:new Map(),families:new Map()});
const blankBook=new ExcelJS.Workbook();await blankBook.xlsx.load(blankBytes as never);for(const name of ["Words to review","Supporting bases"]){const sheet=blankBook.getWorksheet(name)!;const headers=sheet.getRow(3).values as string[];assert(headers.includes("Age band"));assert(headers.includes("IPA"));assert(headers.includes("Dictionary spoken syllable divisions"));}
const bytes=await buildReviewWorkbook({skill,title:"Synthetic -ing workbook regression; never publish",bundles:[target],notes:new Map(),families:new Map(),requestedSenses:new Map([[target.wordId,"test-target"]]),dictionaryDivisions:new Map([[target.wordId,"jump·ing"]]),suffixFacts:new Map([[target.wordId,{age_band:"early_primary",frequency_band:"high",complexity_band:"medium",has_schwa:"No"}]])});
const parsed=await readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,skill);assert.equal(parsed.reviewSummary.selectedMeanings,1);assert.equal(parsed.suffixFacts.get(parsed.rowNumbers[0])?.age_band,"early_primary");
const dropBase=structuredClone(base),dropTarget=structuredClone(target);
dropBase.displayWord="bake";dropBase.analyses[0].parts[0]={...dropBase.analyses[0].parts[0],sourceText:"bake",surfaceText:"bake"};
dropTarget.displayWord="baking";
dropTarget.senseSet.senses[0].dictationSentence="The child is baking bread.";
dropTarget.analyses[0].parts[0]={...dropTarget.analyses[0].parts[0],sourceText:"bake",surfaceText:"bak",displayRange:{start:0,end:3}};
dropTarget.analyses[0].parts[1].displayRange={start:3,end:6};
dropTarget.analyses[0].transformations=[{type:"drop_final_e",sourcePartId:"base",sourceText:"bake",surfaceText:"bak",explanation:"Drop final e before ing."}];
dropTarget.analyses[0].requestedSkillKeys=["D4_INF_ING_ENDINGS_DROP_E"];
dropTarget.analyses[0].wordSum="bake + ing → baking";
const dropFacts=ingCanonicalFacts(dropTarget,"test-target","ba·king"),dropBaseFacts=ingCanonicalFacts(dropBase,"test-base","bake");
assert(dropFacts&&dropBaseFacts,"a changed surface still retains its complete canonical base");
const dropWord={...word,microSkillKey:"D4_INF_ING_ENDINGS_DROP_E" as const,base:"bake",word:"baking",dictationSentence:dropFacts.dictationSentence,audioText:dropFacts.dictationSentence,facts:dropFacts,baseFacts:dropBaseFacts};
assert.deepEqual(ingWordBlockers(dropWord,true),[]);
const dropBytes=await buildReviewWorkbook({skill:dropWord.microSkillKey,title:"Synthetic Drop-e regression",bundles:[dropTarget],notes:new Map(),families:new Map(),requestedSenses:new Map([[dropTarget.wordId,"test-target"]]),dictionaryDivisions:new Map([[dropTarget.wordId,"ba·king"]])});
const dropParsed=await readReviewWorkbook(dropBytes.buffer.slice(dropBytes.byteOffset,dropBytes.byteOffset+dropBytes.byteLength) as ArrayBuffer,dropWord.microSkillKey);
assert.equal(dropParsed.reviewSummary.selectedMeanings,1);
assert(dropParsed.csv.includes("bake")&&dropParsed.csv.includes("bak"),"native Drop-e upload retains complete base and visible stem separately");
const old=new ExcelJS.Workbook();await old.xlsx.load(bytes as never);for(const s of [old.getWorksheet("Words to review")!,old.getWorksheet("Supporting bases")!]){const headers=s.getRow(3).values as string[];for(const name of ["Has schwa","Complexity band","Frequency band","Age band"]){const at=headers.indexOf(name);if(at>0){s.spliceColumns(at,1);headers.splice(at,1);}}}
const oldBytes=Buffer.from(await old.xlsx.writeBuffer());const legacy=await readReviewWorkbook(oldBytes.buffer.slice(oldBytes.byteOffset,oldBytes.byteOffset+oldBytes.byteLength) as ArrayBuffer,skill);assert.equal(legacy.reviewSummary.selectedMeanings,1,"original issued file without new bands remains readable");
console.log("PASS: canonical -ing facts reject missing/mismatched data; native bands round-trip; legacy workbooks remain readable");
}
void main();
