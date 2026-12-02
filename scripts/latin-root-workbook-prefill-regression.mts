import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { latinRootWorkbookData, loadLatinRootBulkReview,blankRootWorkbookData } from "../lib/teaching-dictionary-manager/latin-root-bulk-review";
import { buildReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";
import { LATIN_ROOT_REVIEW_SKILL } from "../lib/teaching-dictionary-manager/latin-root-review";

process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT="staging";
process.env.NEXT_PUBLIC_SUPABASE_URL="https://qkpjbajicacbrphthibk.supabase.co";
const uuid=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const spellings=["station","predict","picture","portable","object"];
const ids=new Map(spellings.map((w,i)=>[w,uuid(i+1)]));
const rootFor:Record<string,string>={station:"stat",predict:"dict",picture:"picto",portable:"port",object:"ject"};
const roots=Object.values(rootFor);
const portableParts=[{id:"root",kind:"root",sourceText:"port",surfaceText:"port",gloss:"Carry",displayRange:{start:0,end:4}},{id:"suffix",kind:"suffix",sourceText:"able",surfaceText:"able",gloss:"able to be",displayRange:{start:4,end:8}}];
const reviewed=(word:string,senses:unknown[])=>({canonical_word_id:ids.get(word),reviewed_at:"2026-11-28T00:00:00.000Z",sense_set:{pronunciations:[{id:"p",ipa:"/reviewed/",spokenSyllableCount:2,stressPattern:"primary-unstressed"}],senses}});
const tables:Record<string,Record<string,unknown>[]>={
 teaching_dictionary_root_skill_families:roots.map((root,i)=>({family_key:root,root_text:root,root_word_id:uuid(90+i),root_sense_id:"root",origin_language:"Latin",revision:1,micro_skill_key:LATIN_ROOT_REVIEW_SKILL})),
 teaching_dictionary_spelling_lexical_members:spellings.map(word=>({canonical_word_id:ids.get(word),family_key:rootFor[word],micro_skill_key:LATIN_ROOT_REVIEW_SKILL,assignment_role:"family_member"})),
 teaching_dictionary_families_with_current_meaning:roots.map(root=>({family_key:root,base_lemma:root,base_meaning:root==="port"?"Carry":"Reviewed root meaning",base_kind:"bound_root",review_status:"approved",revision:1,is_current_family:true})),
 canonical_teaching_dictionary_words:spellings.map(word=>({id:ids.get(word),display_word:word,review_status:word==="station"?"pending_review":"approved_for_first_exposure",row_status:"active",dialect_code:"en-GB"})),
 teaching_dictionary_reviewed_sense_sets:[
  reviewed("portable",[{id:"carry",definition:"The reviewed portable meaning.",partOfSpeech:"adjective",pronunciationId:"p",dictationSentence:"The portable lamp is small.",dictationTargetTokenIndex:1}]),
  reviewed("picture",[{id:"image",definition:"The reviewed picture meaning.",partOfSpeech:"noun",pronunciationId:"p",dictationSentence:"The picture is clear.",dictationTargetTokenIndex:1}]),
  reviewed("object",[{id:"noun",definition:"A thing.",partOfSpeech:"noun",pronunciationId:"p"},{id:"verb",definition:"Disagree.",partOfSpeech:"verb",pronunciationId:"p"}]),
 ],
 teaching_dictionary_current_sense_morphology:[{id:uuid(50),canonical_word_id:ids.get("portable"),sense_id:"carry",morphology_parts:portableParts,morphology_joins:[{afterPartId:"root",beforePartId:"suffix",joinType:"none"}],morphology_transformations:[],word_sum:"port + able → portable"}],
 teaching_dictionary_current_sense_family_memberships:[{canonical_word_id:ids.get("portable"),sense_id:"carry",sense_morphology_id:uuid(50),family_key:"port",current_family_revision:1,component_part_id:"root",relationship_kind:"derived"}],
 teaching_dictionary_definition_versions:spellings.map(word=>({id:uuid(100),canonical_word_id:ids.get(word),definition:word==="station"?"A place where trains stop.":"Older overview meaning.",route_id:null,published_at:"2026-11-01"})),
 canonical_teaching_dictionary_word_metadata:spellings.map(word=>({canonical_word_id:ids.get(word),phoneme_hint:"/legacy/",syllables:"2",stress_pattern:"primary-unstressed",row_status:"active",review_status:"approved_for_first_exposure"})),
 canonical_teaching_dictionary_dictation_sentences:[{canonical_word_id:ids.get("station"),dictation_sentence:"We waited at the train station.",dictation_target_token_index:5,row_status:"active",review_status:"approved_for_first_exposure"},...spellings.filter(w=>w!=="station").map(word=>({canonical_word_id:ids.get(word),dictation_sentence:`Please write ${word} now.`,dictation_target_token_index:2,row_status:"active",review_status:"approved_for_first_exposure"}))],
 canonical_teaching_dictionary_word_morphology:[
  {canonical_word_id:ids.get("station"),morphology_parts:[{kind:"base",sourceText:"stat",surfaceText:"stat"},{kind:"suffix",sourceText:"ion",surfaceText:"ion"}],word_sum:"stat + ion → station"},
  {canonical_word_id:ids.get("predict"),morphology_parts:[{kind:"prefix",sourceText:"pre",surfaceText:"pre"},{kind:"base",sourceText:"dict",surfaceText:"dict"}],word_sum:"pre + dict → predict"},
  {canonical_word_id:ids.get("picture"),morphology_parts:[{kind:"base",sourceText:"picto",surfaceText:"pict"},{kind:"suffix",sourceText:"ure",surfaceText:"ure"}],word_sum:"picto + ure → picture"},
 ].map(r=>({...r,row_status:"active",morphology_joins:[],morphology_transformations:[],raw_morpholex_pos:null})),
};
const baseline=JSON.stringify(tables);
const readTables:string[]=[];
const db={from(table:string){readTables.push(table);let rows=tables[table]??[],single=false;const query={select:()=>query,eq:(k:string,v:unknown)=>{rows=rows.filter(r=>r[k]===v);return query;},is:(k:string,v:unknown)=>{rows=rows.filter(r=>r[k]===v);return query;},in:(k:string,v:unknown[])=>{rows=rows.filter(r=>v.includes(r[k]));return query;},order:()=>query,limit:(n:number)=>{rows=rows.slice(0,n);return query;},range:(a:number,b:number)=>{rows=rows.slice(a,b+1);return query;},maybeSingle:()=>{single=true;return query;},single:()=>{single=true;return query;},then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data:single?rows[0]??null:rows,error:null}).then(resolve)};return query;}} as unknown as Parameters<typeof latinRootWorkbookData>[0];
const before=await loadLatinRootBulkReview(db);
assert(before.rows.some(row=>row.word==="station"&&row.issues.some(issue=>issue.includes("Overview"))),"Unapproved assigned words must remain in review.");
const exportData=await latinRootWorkbookData(db);
assert.deepEqual(exportData.rows,before.rows,"Prefill cannot approve words or change readiness.");
assert.equal(JSON.stringify(tables),baseline,"Export must not mutate dictionary records.");
const station=exportData.bundles.find(b=>b.displayWord==="station")!;
assert.equal(station.sourceSenseReviewedAt,"");assert.equal(station.senseSet.senses[0].definition,"A place where trains stop.");
assert.equal(station.senseSet.pronunciations[0].ipa,"/legacy/");assert.equal(station.senseSet.pronunciations[0].spokenSyllableCount,2);
assert.equal(station.senseSet.senses[0].dictationTargetTokenIndex,5);assert.equal(station.analyses.length,0,"Incomplete legacy parts are review inputs only.");
const portable=exportData.bundles.find(b=>b.displayWord==="portable")!;
assert.equal(portable.senseSet.senses[0].definition,"The reviewed portable meaning.");assert.equal(portable.senseSet.pronunciations[0].ipa,"/reviewed/");assert.equal(portable.senseSet.pronunciations[0].id,"p");assert.deepEqual(portable.analyses[0].parts,portableParts);
const object=exportData.bundles.find(b=>b.displayWord==="object")!;assert.equal(object.senseSet.senses.length,2);assert(object.senseSet.senses.every(s=>!s.dictationSentence),"Do not assign a word-level sentence to several distinct meanings.");
const bytes=await buildReviewWorkbook({...exportData,skill:LATIN_ROOT_REVIEW_SKILL});const book=new ExcelJS.Workbook();await book.xlsx.load(bytes as unknown as ExcelJS.Buffer);
const sheet=book.getWorksheet("Words to review")!,headers=sheet.getRow(3).values as string[],col=(name:string)=>headers.indexOf(name);
const row=(word:string)=>{let found:ExcelJS.Row|undefined;sheet.eachRow(r=>{if(r.getCell(col("Word")).value===word)found=r;});return found!;};
assert.equal(row("station").getCell(col("Meaning")).value,"A place where trains stop.");assert.equal(row("station").getCell(col("IPA")).value,"/legacy/");assert.equal(row("station").getCell(col("Use in lesson")).value,"Review");
assert.equal(row("station").getCell(col("Part 1 underlying form")).value,"stat");assert.equal(row("station").getCell(col("Part 2 underlying form")).value,"ion");assert.equal(row("station").getCell(col("Part 2 join before")).value,"none");
assert.equal(row("station").getCell(col("Part 1 kind")).value,"base");assert.equal(row("station").getCell(col("Part 1 meaning")).fill.type,"pattern");assert(String(row("station").getCell(col("Fix in spreadsheet")).value).includes("stat + ion → station"));
assert.equal(row("predict").getCell(col("Part 1 kind")).value,"prefix");assert.equal(row("predict").getCell(col("Part 2 kind")).fill.type,"pattern");const prefixFill=row("predict").getCell(col("Part 1 kind")).fill;assert.notDeepEqual(prefixFill.type==="pattern"?prefixFill.fgColor:undefined,{argb:"FFFDEDF7"},"Do not flag its prefix as the missing root.");
assert.equal(row("picture").getCell(col("Part 1 underlying form")).value,"picto");assert.equal(row("picture").getCell(col("Part 1 visible letters")).value,"pict");assert.equal(row("picture").getCell(col("Part 1 spelling change explanation")).value,"");
for(const name of ["Use in lesson","Word family","Part 1 kind"])assert.equal(row("station").getCell(col(name)).dataValidation.type,"list");
console.log("PASS: Latin fallback carries existing meanings, IPA, syllables, stress, dictation, sums and historical parts; preserves reviewed/multi-sense facts, root/base decisions, missing-field highlights, dropdowns and readiness.");

assert.equal(row("station").getCell(col("Dictionary spoken syllable divisions")).value, "");
assert.equal(row("station").getCell(col("Part 1 underlying form")).dataValidation.type,"list");
assert.equal(row("station").getCell(col("Part 1 meaning")).dataValidation.type,"list");
assert(String(row("station").getCell(col("Part 1 meaning")).dataValidation.formulae?.[0]).includes("VLOOKUP"));
assert.equal(sheet.getRow(9).getCell(col("Part 1 meaning")).dataValidation.type,"list","Blank rows retain dependent choices.");
console.log("PASS: unapproved assigned words remain queued; blank rows retain affix choices and filtered meanings.");

const blankStart=readTables.length;const blank=await blankRootWorkbookData(db,LATIN_ROOT_REVIEW_SKILL);assert.equal(blank.bundles.length,0);assert(blank.rootFamilyOptions.length>0);assert(!readTables.slice(blankStart).some(name=>/canonical_teaching_dictionary_words|reviewed_sense_sets|sense_morphology|membership/.test(name)),"Blank workbook cannot read word histories.");console.log("PASS: blank root templates load approved catalogues without reading word histories.");
