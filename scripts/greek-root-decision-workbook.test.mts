import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook.ts';
import {parseMultiSenseCsv,prepareReviewedCsv} from '../lib/teaching-dictionary-manager/multi-sense-csv.ts';
import {greekRootDecisionCatalog as catalog,readGreekRootChoices} from '../lib/teaching-dictionary-manager/greek-root-decision-choices.ts';
import {greekApprovedPilotBundles} from '../lib/teaching-dictionary-manager/greek-root-approved-pilot.ts';
import {assessGreekRootLessonReview} from '../lib/teaching-dictionary-manager/greek-root-lesson-review.ts';
import {GREEK_ROOT_REVIEW_SKILL as skill} from '../lib/teaching-dictionary-manager/greek-root-lesson-review.ts';
const root=path.resolve(import.meta.dirname,'..'),out=root+'/outputs/01a22683-4e15-7510-89ac-b6f288293efb/grouped-greek';
const source=JSON.parse(fs.readFileSync(root+'/data/teaching-dictionary/greek-root-audit/greek-root-decision-workbook-fixture.json','utf8'));
fs.mkdirSync(out,{recursive:true});
const bytes=await buildReviewWorkbook({...source,notes:new Map(source.notes),families:new Map(source.families)});
const checks:string[]=[];
async function check(name:string,fn:()=>unknown|Promise<unknown>){await fn();checks.push(name);}
async function copy(){const w=new ExcelJS.Workbook();await w.xlsx.load(bytes as unknown as ArrayBuffer);return w;}
const buffer=async(w:ExcelJS.Workbook)=>(await w.xlsx.writeBuffer()) as unknown as ArrayBuffer;
function hold(w:ExcelJS.Workbook){const s=w.getWorksheet('Root choices')!;for(let i=4;i<=s.rowCount;i++)s.getCell(i,5).value='Hold';}
function choose(w:ExcelJS.Workbook,word:string,choice:string,group?:string){const s=w.getWorksheet('Root choices')!;for(let i=4;i<=s.rowCount;i++)if(s.getCell(i,2).value===word&&(!group||String(s.getCell(i,1).value).startsWith(group.toUpperCase()+' ·')))s.getCell(i,5).value=choice;}
function fact(w:ExcelJS.Workbook,word:string,key:string,value:string|number){const s=w.getWorksheet('Words to review')!;let column=0; s.getRow(3).eachCell((c,i)=>{if(c.value===key)column=i;});assert.ok(column, key);for(let i=4;i<=s.rowCount;i++)if(s.getCell(i,1).value===word)s.getCell(i,column).value=value;}
const resolve=async(base:string,decision:{familyKey?:string})=>({key:decision.familyKey!,base,meaning:'Fixture family meaning',kind:'bound_root' as const,partOfSpeech:'root'});
await check('all 20 original root groups and all 66 original occurrences remain matchable',()=>{
 const seeds=JSON.parse(fs.readFileSync(root+'/data/teaching-dictionary/greek-root-audit/seed-review-inventory.json','utf8')).rows;
 assert.equal(catalog.groups.filter(g=>g.originalTarget).length,20);
 for(const s of seeds)assert.ok(catalog.rows.some(r=>r.group===s.seedGroup&&r.originalSpelling===s.originalSeedSpelling&&r.word===s.proposedUkTeachingSpelling));
 assert.equal(seeds.length,66);assert.equal(catalog.rows.filter(r=>r.group==='dia').length,6);
});
await check('recommendations are blue and independent of recorded owner choices',async()=>{
 const w=await copy(),s=w.getWorksheet('Root choices')!;
 assert.equal(w.worksheets[0].name,'Root choices');
 const row=catalog.rows.findIndex(r=>r.word==='anthropomorphic')+4;
 assert.equal(s.getCell(row,4).font.color?.argb,'FF2563EB');assert.equal(s.getCell(row,4).value,'Include');assert.equal(s.getCell(row,5).value,'Hold');
 assert.equal(readGreekRootChoices(w)?.get('auto'),true); // Existing owner choice is retained despite the blue exclusion recommendation.
});
await check('mixed workbook retains five valid pilot entries and a named per-word auto error',async()=>{
 const parsed=await readReviewWorkbook(bytes as unknown as ArrayBuffer,skill,{decisions:[],resolve});
 const entries=prepareReviewedCsv(parsed.csv);
 assert.equal(entries.filter(e=>e.bundle).length,5);
 const missing=entries.find(e=>e.word==='auto')!;assert.equal(missing.bundle,null);assert.match(missing.error!,/Row \d+:.*pronunciation/i);
});
await check('Hold and Exclude cannot import hidden Yes facts or deassign existing words',async()=>{
 const w=await copy();hold(w);fact(w,'geography','Use in lesson','Yes');
 await assert.rejects(readReviewWorkbook(await buffer(w),skill),/No Yes selections/);
});
await check('approved five-word pilot wording, true sums and exact guards roundtrip through the real importer',async()=>{
 const w=await copy();hold(w);for(const b of greekApprovedPilotBundles())choose(w,b.displayWord,'Include');
 const parsed=await readReviewWorkbook(await buffer(w),skill,{decisions:[],resolve});
 const bundles=parseMultiSenseCsv(parsed.csv);assert.equal(bundles.length,5);
 for(const expected of greekApprovedPilotBundles()){
  const actual=bundles.find(b=>b.displayWord===expected.displayWord)!;
  assert.equal(actual.analyses[0].wordSum,expected.analyses[0].wordSum);
  assert.deepEqual(actual.senseSet,expected.senseSet);
  const original=source.bundles.find((b:{displayWord:string})=>b.displayWord===actual.displayWord);
  assert.equal(actual.wordId,original.wordId);assert.equal(actual.sourceSenseReviewedAt,original.sourceSenseReviewedAt);
 }
 assert.ok(parsed.pendingFamilies.some(t=>t.word==='geology')); // Missing authority remains pending, never fabricated.
});
await check('a new candidate with missing canonical fields remains pending with a named row error',async()=>{
 const w=await copy();hold(w);choose(w,'anthropomorphic','Include');
 const parsed=await readReviewWorkbook(await buffer(w),skill);const [entry]=prepareReviewedCsv(parsed.csv);
 assert.equal(entry.word,'anthropomorphic');assert.equal(entry.bundle,null);assert.match(entry.error!,/Row \d+:.*syllable count/i);
});
await check('shared words select once across groups without inferring a family link',async()=>{
 const w=await copy();hold(w);choose(w,'democracy','Include','dem');choose(w,'democracy','Exclude','crat/cracy');
 for(const [k,v] of Object.entries({'Meaning':'A system of government in which people choose their representatives.','Part of speech':'noun','IPA':'/dɪˈmɒkrəsi/','Spoken syllable count':4,'Stress pattern':'unstressed-primary-unstressed-unstressed','Dictation sentence':'We discussed democracy today.','Dictation target token index':2,'Part 1 kind':'root','Part 1 underlying form':'dem','Part 1 visible letters':'dem','Part 1 meaning':'people','Part 2 kind':'connector','Part 2 underlying form':'o','Part 2 visible letters':'o','Part 2 meaning':'links the parts','Part 2 join before':'none','Part 3 kind':'suffix','Part 3 underlying form':'cracy','Part 3 visible letters':'cracy','Part 3 meaning':'rule or government','Part 3 join before':'none'}))fact(w,'democracy',k,v);
 const parsed=await readReviewWorkbook(await buffer(w),skill),[b]=parseMultiSenseCsv(parsed.csv);
 assert.equal(parsed.reviewSummary.selectedWords,1);assert.equal(b.displayWord,'democracy');assert.equal(b.analyses[0].familyKey,'');assert.equal(b.analyses[0].wordSum,'dem + o + cracy → democracy');
 assert.equal(b.analyses[0].requestedSkillKeys[0],skill);
 const preview=assessGreekRootLessonReview({words:[{id:'fixture-democracy',word:b.displayWord,approved:false}],bundles:[{...b,wordId:'fixture-democracy'}],families:[],assignedIds:[],bindings:[],requests:[{wordId:'fixture-democracy',senseId:b.senseSet.senses[0].id}],excludedIds:[],ownerChoices:new Map()});
 assert.equal(preview.rows.length,1);assert.equal(preview.rows[0].ready,false);assert.equal(preview.rows[0].assigned,false);
});
await check('prefix references and PHOTO/METER base exclusions remain explicit and cannot become root targets',async()=>{
 assert.ok(catalog.rows.filter(r=>r.group==='dia').every(r=>r.prefixContext&&r.reason.includes('prefix context')));
 for(const word of ['anti','photo','meter','school']){
  assert.ok(catalog.rows.some(r=>r.word===word&&r.recommendation==='Exclude'&&r.reason));
  if(word==='anti')assert.ok(catalog.rows.some(r=>r.word===word&&r.choice==='Hold'&&!r.ownerChoiceRecorded));
  const w=await copy();hold(w);choose(w,word,'Include');await assert.rejects(readReviewWorkbook(await buffer(w),skill),/prefix\/base-sense context/);
 }
});
await check('row sorting preserves choices, while duplicate or missing stable keys are rejected',async()=>{
 const w=await copy(),s=w.getWorksheet('Root choices')!;const first=s.getRow(4).values,last=s.getRow(s.rowCount).values;s.getRow(4).values=last;s.getRow(s.rowCount).values=first;assert.equal(readGreekRootChoices(w)?.size,119);
 s.getCell(5,8).value=s.getCell(4,8).value;assert.throws(()=>readGreekRootChoices(w),/stable row key/);
 const other=await copy();other.getWorksheet('Root choices')!.spliceRows(4,1);assert.throws(()=>readGreekRootChoices(other),/Keep every/);
});
await check('additional owner-directed photograph and politic meanings preserve the saved meaning rows',async()=>{
 const w=await copy();hold(w);choose(w,'photograph','Include');await assert.rejects(readReviewWorkbook(await buffer(w),skill),/photograph.*one ordinary teaching meaning/);
 const photograph=source.bundles.find((b:{displayWord:string})=>b.displayWord==='photograph');assert.ok(photograph.senseSet.senses.some((s:{id:string})=>s.id==='review'));assert.ok(photograph.senseSet.senses.some((s:{id:string})=>s.id==='draft-photograph-verb'));
 const politic=source.bundles.find((b:{displayWord:string})=>b.displayWord==='politic');assert.ok(politic.senseSet.senses.some((s:{definition:string})=>s.definition==='Wise and showing the ability to make the right decisions.'));
});
await check('more than 100 selected spellings gives the existing importer batch boundary early',async()=>{
 const w=await copy();hold(w);const s=w.getWorksheet('Root choices')!;for(let i=4;i<=s.rowCount;i++)if(!['anti','dia','photo','meter','school'].includes(String(s.getCell(i,2).value)))s.getCell(i,5).value='Include';
 await assert.rejects(readReviewWorkbook(await buffer(w),skill),/at most 100 distinct words/);
});
await check('Latin workbook schema and Yes/No parsing remain compatible',async()=>{
 const pilot=greekApprovedPilotBundles()[0];const bytes=await buildReviewWorkbook({skill:'D4_MOR_ROOTS_COMMON_LATIN_ROOTS',title:'Latin compatibility fixture',bundles:[pilot],notes:new Map(),families:new Map()});
 const w=new ExcelJS.Workbook();await w.xlsx.load(bytes as unknown as ArrayBuffer);assert.equal(w.getWorksheet('Root choices'),undefined);fact(w,pilot.displayWord,'Use in lesson','Yes');const parsed=await readReviewWorkbook(await buffer(w),'D4_MOR_ROOTS_COMMON_LATIN_ROOTS');assert.equal(parsed.reviewSummary.selectedWords,1);
});
const rejection=await copy();hold(rejection);const facts=rejection.getWorksheet('Words to review')!;let use=0;facts.getRow(3).eachCell((c,i)=>{if(c.value==='Use in lesson')use=i;});for(let i=4;i<=facts.rowCount;i++)if(facts.getCell(i,1).value)facts.getCell(i,use).value='Review';
await assert.rejects(readReviewWorkbook(await buffer(rejection),skill),/No Yes selections/);
checks.push('all-Hold UI rejection fixture fails before any import RPC');
fs.writeFileSync(out+'/greek-root-all-hold-rejection-fixture.xlsx',new Uint8Array(await buffer(rejection)));
fs.writeFileSync(out+'/greek-root-candidate-choices.xlsx',bytes);
fs.writeFileSync(out+'/importer-roundtrip-verification.json',JSON.stringify({status:'passed',checks:checks.length,tests:checks,scope:'Actual shared ExcelJS workbook builder/parser and multi-sense CSV parser; synthetic request fed to existing Preview assessment. No live import or publisher.',liveWrites:0},null,2)+'\n');
console.log(JSON.stringify({status:'passed',checks:checks.length,tests:checks}));
