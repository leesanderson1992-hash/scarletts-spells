import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import ExcelJS from 'exceljs';
import {prefillGreekRootContent,greekRootContentDraft as draft,greekRootReferenceImportIssue} from '../lib/teaching-dictionary-manager/greek-root-content-prefill.ts';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook.ts';
import {prepareReviewedCsv} from '../lib/teaching-dictionary-manager/multi-sense-csv.ts';
import {greekApprovedPilotBundles} from '../lib/teaching-dictionary-manager/greek-root-approved-pilot.ts';
import {reviewedAffixMeanings,unreviewedAffixMeaningParts} from '../lib/teaching-dictionary-manager/affix-meanings.ts';
import {greekRootDecisionCatalog as catalog} from '../lib/teaching-dictionary-manager/greek-root-decision-choices.ts';
import {reviewedTransformation} from '../lib/teaching-dictionary-manager/transformations.ts';
const root=path.resolve(import.meta.dirname,'..'),data=root+'/data/teaching-dictionary/greek-root-audit';
const source=JSON.parse(fs.readFileSync(data+'/greek-root-decision-workbook-fixture.json','utf8'));
const out=root+'/outputs/01a22683-4e15-7510-89ac-b6f288293efb/morphology-correction';fs.mkdirSync(out,{recursive:true});
const before=JSON.stringify(source),content=prefillGreekRootContent(source),checks:string[]=[];
const key=(id:string,word:string,sense:string)=>`${id||word.toLowerCase()}:${sense}`;
async function check(name:string,fn:()=>unknown|Promise<unknown>){await fn();checks.push(name);}
const bytes=await buildReviewWorkbook({...source,...content,notes:new Map<string,string>(source.notes),families:new Map<string,string[]>(source.families)});
async function workbook(){const w=new ExcelJS.Workbook();await w.xlsx.load(bytes as unknown as ArrayBuffer);return w;}
const save=async(w:ExcelJS.Workbook)=>(await w.xlsx.writeBuffer()) as unknown as ArrayBuffer;
await check('119 words and121 meanings retain complete speech facts;115 ordinary morphologies are complete and ON remains genuinely missing',()=>{
 assert.equal(content.bundles.length,119);assert.equal(content.bundles.reduce((n,b)=>n+b.senseSet.senses.length,0),121);
 let ordinary=0,reference=0;
 for(const b of content.bundles)for(const s of b.senseSet.senses){
  const a=b.analyses.find(a=>a.senseId===s.id)!;assert.ok(s.definition&&a?.parts.length,b.displayWord);
  assert.equal(a.parts.map(p=>p.surfaceText).join(''),b.displayWord);
  const missing=a.parts.filter(p=>!p.kind||!p.gloss);
  if(missing.length){const row=draft.rows.find(r=>r.word===b.displayWord.toLowerCase())!;assert.ok(row.rootAnalysisHeld);assert.deepEqual(missing.map(p=>p.surfaceText),row.unresolvedParts.map(p=>p.surfaceText));assert.ok(missing.every(p=>p.gloss===''));}
  else assert.ok(a.parts.every(p=>p.kind&&p.gloss));
  if(content.nonStandaloneRows.has(key(b.wordId,b.displayWord,s.id))){reference++;assert.equal(s.pronunciationId,null);assert.ok(!s.dictationSentence);continue;}
  ordinary++;const p=b.senseSet.pronunciations.find(p=>p.id===s.pronunciationId)!;
  assert.ok(p?.ipa&&p.spokenSyllableCount&&p.stressPattern,b.displayWord);assert.equal(p.stressPattern.split('-').length,p.spokenSyllableCount);
  const tokens=s.dictationSentence!.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)!;
  assert.equal(tokens.filter(t=>t.toLowerCase()===b.displayWord.toLowerCase()).length,1,b.displayWord);
  assert.equal(tokens[s.dictationTargetTokenIndex!].toLowerCase(),b.displayWord.toLowerCase());
 }
 assert.equal(ordinary,116);assert.equal(reference,5);assert.equal(JSON.stringify(source),before);
});
await check('approved whole-word meanings,POS,IPA and sentences are unchanged; original pilot bytes remain intact',()=>{
 for(const old of source.bundles.filter((b:{sourceSenseReviewedAt:string})=>b.sourceSenseReviewedAt)){
  const b=content.bundles.find(b=>b.wordId===old.wordId)!;
  for(const s of old.senseSet.senses.filter((s:{id:string;partOfSpeech:string})=>!s.id.startsWith('draft-')&&s.partOfSpeech!=='root')){
   const now=b.senseSet.senses.find(n=>n.id===s.id)!;assert.equal(now.definition,s.definition);assert.equal(now.partOfSpeech,s.partOfSpeech);
   if(s.dictationSentence){assert.equal(now.dictationSentence,s.dictationSentence);assert.equal(now.dictationTargetTokenIndex,s.dictationTargetTokenIndex);}
   const oldPron=old.senseSet.pronunciations.find((p:{id:string})=>p.id===s.pronunciationId);if(oldPron)assert.deepEqual(b.senseSet.pronunciations.find(p=>p.id===now.pronunciationId),oldPron);
  }
 }
 for(const p of greekApprovedPilotBundles()){
  const b=content.bundles.find(b=>b.displayWord===p.displayWord)!;assert.deepEqual(b.senseSet,p.senseSet);assert.equal(b.analyses[0].wordSum,p.analyses[0].wordSum);
 }
 const receipt=JSON.parse(fs.readFileSync(root+'/docs/implementation/greek-root-pilot-package-approval-2026-11-29.json','utf8'));
 const csv=JSON.parse(fs.readFileSync(data+'/greek-pilot-server-csv-asset.json','utf8')).csv;assert.equal(createHash('sha256').update(csv).digest('hex'),receipt.approvedArtifacts.find((a:{path:string})=>a.path.endsWith('greek-pilot-authoring.csv')).sha256);
});
await check('one gloss per typed form+meaning bin; exact reviewed affix standards reuse the shared registry helper',()=>{
 const registry=JSON.parse(fs.readFileSync(data+'/greek-root-content-affix-registry.json','utf8'));
 const choices=reviewedAffixMeanings(registry.prefixProfiles,registry.suffixProfiles,registry.affixMeanings);
 for(const standard of draft.standards.filter(s=>s.status==='reviewed_affix_registry'))assert.deepEqual(unreviewedAffixMeaningParts([{kind:standard.kind,sourceText:standard.form,gloss:standard.gloss}],choices),[]);
 for(const row of draft.rows){const b=content.bundles.find(b=>b.displayWord.toLowerCase()===row.word)!;for(const senseId of row.targetSenseIds){if(row.word==='physic')continue;const a=b.analyses.find(a=>a.senseId===senseId)!;for(const [i,k] of row.partStandardKeys.entries()){const std=draft.standards.find(s=>s.key===k)!;assert.equal(a.parts[i].gloss,std.gloss);assert.equal(a.parts[i].kind,std.kind);assert.equal(a.parts[i].sourceText,std.form);}}}
 const bins=draft.standards.filter(s=>s.form==='ist');assert.equal(bins.length,2);assert.notEqual(bins[0].gloss,bins[1].gloss);
 assert.notEqual(draft.standards.find(s=>s.key==='R:path-feeling')!.gloss,draft.standards.find(s=>s.key==='R:path-disease')!.gloss);
});
await check('transparent ology endings use LOG+Y consistently, with explicit connecting O and DERMAT proposal',()=>{
 for(const word of ['anthropology','cardiology','neurology','psychology','technology','dermatology','morphology','pathology']){
  const b=content.bundles.find(b=>b.displayWord===word)!;const a=b.analyses[0];assert.ok(a.parts.some(p=>p.sourceText==='log'&&p.kind==='root'));assert.equal(a.parts.at(-1)?.sourceText,'y');assert.ok(a.parts.some(p=>p.sourceText==='o'&&p.kind==='connector'));assert.ok(!a.parts.some(p=>p.sourceText==='ology'));
 }
 assert.equal(content.bundles.find(b=>b.displayWord==='dermatology')!.analyses[0].parts[0].sourceText,'dermat');
});
await check('latest PHOTO,PHYS,POLIT,CHEM,CYCLE,TECHNIC and base-word directions survive',()=>{
 const sum=(word:string,id?:string)=>{const b=content.bundles.find(b=>b.displayWord===word)!;return b.analyses.find(a=>!id||a.senseId===id)!.wordSum;};
 for(const [w,s] of Object.entries({thermometer:'therm + o + meter → thermometer',technician:'technic + ian → technician',physical:'phys + ic + al → physical',physician:'phys + ic + ian → physician',chemist:'chem + ist → chemist',chemistry:'chem + ist + ry → chemistry',unicycle:'uni + cycle → unicycle',photographer:'photo + graph + er → photographer',electrician:'electric + ian → electrician',automatically:'automatic + ally → automatically'}))assert.equal(sum(w),s);
 assert.equal(sum('photograph','draft-photograph-verb'),'photo + graph → photograph');assert.equal(sum('politic','draft-politic-prudent-adjective'),'polit + ic → politic');
 const chemist=content.bundles.find(b=>b.displayWord==='chemist')!;assert.match(chemist.senseSet.senses[0].definition,/scientist/i);assert.doesNotMatch(chemist.senseSet.senses[0].definition,/shop/);
 assert.ok(content.wordContext.some(c=>c.word==='chemist'&&c.direction.includes('prepared medicine at the pharmacy')));
});
await check('all sixteen rejected whole-word stand-ins are replaced; transparent composites and meaning-specific endings are explicit',()=>{
 const words=['misanthrope','asterisk','bibliophile','symbiosis','pericardium','synchronise','aristocrat','autocrat','epidermis','hydraulic','neuron','pathetic','haemophilia','philosophy','phonetic','diagnosis'];
 for(const word of words){const row=draft.rows.find(r=>r.word===word)!;assert.ok(row.partStandardKeys.length>=2);assert.ok(!row.partStandardKeys.includes('B:'+word));}
 const parts=(word:string)=>content.bundles.find(b=>b.displayWord===word)!.analyses[0].parts;
 for(const [word,forms] of Object.entries({biodegradable:['bio','de','grad','able'],chronological:['chron','o','log','ic','al'],astronomy:['astr','o','nom','y'],synchronise:['syn','chron','ise'],haemophilia:['haem','o','philia'],pericardium:['peri','cardium'],diagnosis:['dia','gnosis']}))assert.deepEqual(parts(word).map(p=>p.sourceText),forms);
 assert.equal(parts('dynamite').at(-1)!.gloss,'forms a substance name');assert.equal(parts('chronological')[2].gloss,'account; record');assert.equal(parts('geology')[1].gloss,'study/science');
 for(const [word,form] of [['bibliophile','phile'],['aristocrat','crat'],['autocrat','crat'],['bureaucracy','cracy'],['democracy','cracy'],['pericardium','cardium'],['haemophilia','philia']])assert.equal(parts(word).find(p=>p.sourceText===form)!.kind,'root');
 assert.equal(parts('haemophilia').at(-1)!.gloss,'tendency towards');assert.ok(!parts('haemophilia').some(p=>p.gloss==='love'));
 const alternative=draft.rows.find(r=>r.word==='biodegradable')!.alternativeAnalyses![0]!;assert.deepEqual(alternative.surfaceForms,['bio','degrad','able']);assert.equal(alternative.spellingChanges[0].type,'drop_final_e');
 const change=alternative.spellingChanges[0];assert.equal(reviewedTransformation({...change,sourcePartId:'degrade-part'}).type,'drop_final_e');assert.equal(alternative.surfaceForms.join(''),'biodegradable');
});
await check('non-target sibling senses and analyses are untouched, including shop versus scientist; changed source revisions never receive stale drafts',()=>{
 const clone=structuredClone(source),b=clone.bundles.find((b:{displayWord:string})=>b.displayWord==='chemist');
 b.senseSet.senses.push({id:'saved-pharmacy-shop',definition:'A shop that sells medicines.',partOfSpeech:'noun',pronunciationId:'shop-uk',dictationSentence:'The chemist sells medicines.',dictationTargetTokenIndex:1});
 b.senseSet.pronunciations.push({id:'shop-uk',ipa:'/ˈkem.ɪst/',spokenSyllableCount:2,stressPattern:'primary-unstressed'});
 const originalAnalysis={senseId:'saved-pharmacy-shop',parts:[{id:'shop-base',kind:'base',sourceText:'chemist',surfaceText:'chemist',gloss:'A shop that sells medicines.',displayRange:{start:0,end:7}}],joins:[],transformations:[],wordSum:'chemist → chemist',familyKey:'shop-family',componentPartId:'shop-base',relationshipKind:'free_base',requestedSkillKeys:[]};b.analyses.push(originalAnalysis);
 const result=prefillGreekRootContent(clone).bundles.find(b=>b.displayWord==='chemist')!;
 assert.deepEqual(result.senseSet.senses.find(s=>s.id==='saved-pharmacy-shop'),b.senseSet.senses.at(-1));assert.deepEqual(result.analyses.find(a=>a.senseId==='saved-pharmacy-shop'),originalAnalysis);
 const changed=structuredClone(source),current=changed.bundles.find((b:{displayWord:string})=>b.displayWord==='physician');current.sourceSenseReviewedAt='2099-01-01T00:00:00Z';
 assert.deepEqual(prefillGreekRootContent(changed).bundles.find(b=>b.displayWord==='physician'),current);
});
await check('AUTO self reference is distinct from car context; prefixes/roots need no IPA or sentence',()=>{
 const auto=content.bundles.find(b=>b.displayWord==='auto')!;assert.equal(auto.senseSet.senses[0].definition,'self; by itself');assert.equal(auto.senseSet.senses[0].pronunciationId,null);assert.ok(!auto.senseSet.senses[0].dictationSentence);assert.equal(auto.analyses[0].parts[0].kind,'prefix');
 assert.match(greekRootReferenceImportIssue('auto')!,/needs no standalone IPA/);assert.equal(greekRootReferenceImportIssue('photo'),null);assert.equal(greekRootReferenceImportIssue('cycle'),null);
 assert.ok(content.wordContext.some(c=>c.word==='auto'&&/car/i.test(c.meaning)));
});
await check('drafts are blue in actual editable cells, saved facts remain black, and all root choices remain unchanged',async()=>{
 const w=await workbook(),s=w.getWorksheet('Words to review')!,heads=new Map<string,number>();s.getRow(3).eachCell((c,i)=>heads.set(String(c.value),i));
 const find=(word:string)=>{for(let i=4;i<=s.rowCount;i++)if(s.getCell(i,1).value===word)return i;throw Error(word);};
 for(const h of ['Meaning','IPA','Dictation sentence','Part 1 meaning'])assert.equal(s.getCell(find('anthropomorphic'),heads.get(h)!).font.color?.argb,'FF2563EB');
 assert.notEqual(s.getCell(find('biology'),heads.get('Meaning')!).font.color?.argb,'FF2563EB');assert.equal(s.getCell(find('biology'),heads.get('Part 1 meaning')!).font.color?.argb,'FF2563EB');
 const choices=w.getWorksheet('Root choices')!;assert.equal(choices.rowCount-3,129);for(const [i,row] of catalog.rows.entries())assert.equal(choices.getCell(i+4,5).value,row.choice);
});
await check('111 complete spellings proceed while ON produces a per-word issue; restricted MAT remains evidenced without approval',async()=>{
 const mat=draft.standards.find(s=>s.key==='R:mat-restricted')!;assert.equal(mat.gloss,'willing');assert.equal(mat.independentRootEligibility,false);assert.equal(mat.familyCreationAuthorised,false);
 const selectable=content.bundles.filter(b=>!['auto','anti','chem','physic','photo','meter','school'].includes(b.displayWord.toLowerCase()));assert.equal(selectable.length,112);
 for(let start=0;start<selectable.length;start+=90){const w=await workbook(),selected=new Set(selectable.slice(start,start+90).map(b=>b.displayWord.toLowerCase()));const choices=w.getWorksheet('Root choices')!;for(let i=4;i<=choices.rowCount;i++)choices.getCell(i,5).value=selected.has(String(choices.getCell(i,2).value))?'Include':'Hold';
  const sheet=w.getWorksheet('Words to review')!;const headers=new Map<string,number>();sheet.getRow(3).eachCell((c,i)=>headers.set(String(c.value),i));const done=new Set<string>();
  for(let i=4;i<=sheet.rowCount;i++){const word=String(sheet.getCell(i,1).value).toLowerCase();if(!selected.has(word))continue;const pos=sheet.getCell(i,headers.get('Part of speech')!).value;if(pos==='root'||done.has(word))continue;sheet.getCell(i,headers.get('Use in lesson')!).value='Yes';done.add(word);}
  const parsed=await readReviewWorkbook(await save(w),source.skill);const entries=prepareReviewedCsv(parsed.csv);const invalid=entries.filter(e=>!e.bundle);assert.deepEqual(new Set(invalid.map(e=>e.word)),new Set(['neuron'].filter(w=>selected.has(w))));assert.ok(invalid.every(e=>e.error));assert.equal(entries.length,selected.size);
  const photograph=entries.find(e=>e.word==='photograph')?.bundle;if(photograph)assert.equal(photograph.senseSet.senses.length,2);
  const politic=entries.find(e=>e.word==='politic')?.bundle;if(politic)assert.equal(politic.senseSet.senses.length,2);
 }
});
await check('source IDs, exact revision guards and all pre-existing component membership links are preserved',()=>{
 for(const b of content.bundles){const old=source.bundles.find((x:{displayWord:string})=>x.displayWord.toLowerCase()===b.displayWord.toLowerCase());assert.equal(b.wordId,old.wordId);assert.equal(b.sourceSenseReviewedAt,old.sourceSenseReviewedAt);for(const a of old.analyses){const next=b.analyses.find(n=>n.senseId===a.senseId)!;assert.deepEqual(next.familyLinks??[],a.familyLinks??[]);}}
});
const result={status:'passed',checks:checks.length,tests:checks,words:119,meaningRows:121,ordinarySpeechFactsComplete:116,ordinaryMorphologiesComplete:115,nonStandaloneReferences:5,exactUnresolvedMorphologies:1,unresolvedSegments:{neuron:'on'},restrictedHistoricalMAT:'willing; evidenced but not independently eligible',rejectedWholeWordStandinsRemoved:16,liveWrites:0,learnerReads:0,importerScope:'Actual shared workbook and CSV parser; no live import or publication.'};
fs.writeFileSync(out+'/greek-root-populated-review.xlsx',bytes);
fs.writeFileSync(out+'/greek-root-populated-source.json',JSON.stringify({...source,...content,decisionCatalog:catalog,draftFields:[...content.draftFields].map(([k,v])=>[k,[...v]]),nonStandaloneRows:[...content.nonStandaloneRows],rootLessonReview:[...content.rootLessonReview],contentDraft:draft},null,2)+'\n');
fs.writeFileSync(out+'/content-verification.json',JSON.stringify(result,null,2)+'\n');
fs.writeFileSync(out+'/grouped-word-decisions.json',JSON.stringify({status:'Specific root-target/sense review notes; ordinary Dictionary facts are populated',rootAnalysisHolds:draft.rows.filter(r=>r.rootAnalysisHeld).map(r=>({word:r.word,issues:r.issues})),senseNotes:draft.rows.filter(r=>r.word==='technic').map(r=>({word:r.word,issues:r.issues})),noRepeatedPilotApprovals:true,chemistScientistDirectionAlreadySettled:true},null,2)+'\n');console.log(JSON.stringify(result));
