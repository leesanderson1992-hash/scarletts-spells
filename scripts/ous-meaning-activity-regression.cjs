/* eslint-disable @typescript-eslint/no-require-imports -- Exercises native workbooks and real compiler adapters. */
const assert = require('node:assert/strict');
const Excel = require('exceljs');
Object.assign(process.env,{ ADLE_ROUTE_ACTIVATION_ENVIRONMENT:'staging', NEXT_PUBLIC_SUPABASE_URL:'https://qkpjbajicacbrphthibk.supabase.co', ADLE_SUFFIX_CURRICULUM_V2:'enabled' });
delete process.env.ADLE_SUFFIX_CURRICULUM_ACTIVE_SKILLS;
const { OUS_SKILL, parseOusMeaningActivity, ousMeaningChoiceKey } = require('../lib/teaching-dictionary-manager/ous-meaning-activity');
const { buildReviewWorkbook, readReviewWorkbook } = require('../lib/teaching-dictionary-manager/review-workbook');
const { compileReviewedAffixPackageFixture } = require('./lib/adle-reviewed-affix-package-fixture');
const { selectDynamicAffixWordLab } = require('../lib/adle/morphology/affix-word-lab');
const { compileDynamicAffixWordLabDecision } = require('../lib/adle/morphology/dynamic-affix-compiler-rollout');
const { dynamicAffixRuntime } = require('../lib/adle/morphology/dynamic-affix-runtime');
const { nextDiscoveryIndex, discoveryMeaningMatchTargets } = require('../lib/adle/morphology/discovery-meaning-match');
const { loadOusMeaningChoices, saveOusMeaningChoice } = require('../lib/teaching-dictionary-manager/ous-meaning-choices');
const pkg = require('../docs/implementation/seed-data/teaching-dictionary/candidates/2026-07-28-dynamic-suffix-ous/reviewed-staging-package.json');
(async()=>{
  assert.equal(parseOusMeaningActivity(''),undefined); assert.equal(parseOusMeaningActivity('Meaning Match'),'meaning_match'); assert.throws(()=>parseOusMeaningActivity('Guess'));
  const original=compileReviewedAffixPackageFixture(pkg), profile={...original.selection.profile,microSkillKey:OUS_SKILL};
  profile.introduction={...profile.introduction,discoveryMeaningFocus:'ous_canonical_suffix'};
  profile.wordsByCanonicalId=new Map([...profile.wordsByCanonicalId].map(([id,w],i)=>[id,{...w,meaningActivity:i%2?'meaning_match':'meaning_change'}]));
  const bundles=[...profile.wordsByCanonicalId.values()].map(w=>({ wordId:w.canonicalWordId, displayWord:w.displayWord, sourceSenseReviewedAt:'2026-12-13T10:00:00Z',
    senseSet:{senses:[{id:'adjective',definition:w.derivedMeaning,partOfSpeech:'adjective',pronunciationId:'uk',dictationSentence:w.dictationSentence,dictationTargetTokenIndex:w.dictationTargetTokenIndex}],pronunciations:[{id:'uk',ipa:'/test/',stressPattern:'primary'}]},
    analyses:[{senseId:'adjective',parts:w.trueMorphology.parts.map(p=>({id:p.id,kind:p.role,sourceText:p.sourceText,surfaceText:p.text,gloss:p.gloss??("Reviewed meaning of "+p.sourceText),displayRange:{start:p.start,end:p.end}})),joins:w.trueMorphology.joins,transformations:w.trueMorphology.transformations,wordSum:w.trueMorphology.parts.map(p=>p.sourceText).join(' + ')+' → '+w.displayWord,familyKey:'',requestedSkillKeys:[OUS_SKILL]}] }));
  const choices=new Map(bundles.map((b,i)=>[ousMeaningChoiceKey(b.wordId,'adjective'),{activity:i%2?'meaning_match':'meaning_change',revision:'00000000-0000-4000-8000-000000000010'}]));
  const bytes=await buildReviewWorkbook({skill:OUS_SKILL,title:'OUS review',bundles,notes:new Map(),families:new Map(),requestedSenses:new Map(bundles.map(b=>[b.wordId,'adjective'])),ousMeaningChoices:choices,suffixFacts:new Map(bundles.map(b=>[b.wordId,{age_band:'upper_primary',frequency_band:'medium',complexity_band:'medium',has_schwa:'Yes'}]))});
  const book=new Excel.Workbook();await book.xlsx.load(bytes);const sheet=book.getWorksheet('Words to review');
  assert.equal(sheet.getCell('BR3').text,'Meaning activity'); assert.equal(sheet.getCell('BR4').dataValidation.type,'list'); assert(sheet.getCell('BR4').dataValidation.formulae[0].includes('Meaning Match')); assert(sheet.getColumn(71).hidden);
  let parsed=await readReviewWorkbook(bytes,OUS_SKILL);assert.equal(parsed.suffixFacts.get(4).meaning_activity,'Meaning change');assert.equal(parsed.suffixFacts.get(5).meaning_activity,'Meaning Match');assert.equal(parsed.suffixFacts.get(5).meaning_activity_revision,choices.values().next().value.revision);assert(parsed.pendingFamilies.length,'unresolved families retain activity decisions');
  sheet.getCell('BR4').value='Guess';
  await assert.rejects(()=>book.xlsx.writeBuffer().then(b=>readReviewWorkbook(b,OUS_SKILL)),/Meaning change or Meaning Match/);
  sheet.getCell('BR4').value='';parsed=await readReviewWorkbook(await book.xlsx.writeBuffer(),OUS_SKILL);assert.equal(parsed.suffixFacts.get(4).meaning_activity,undefined,'blank preserves the saved choice');
  sheet.spliceColumns(70,2);parsed=await readReviewWorkbook(await book.xlsx.writeBuffer(),OUS_SKILL);assert.equal(parsed.suffixFacts.get(4).meaning_activity,undefined,'old workbook remains accepted');
  const selection=selectDynamicAffixWordLab({profiles:[profile],learningItems:[{...original.selection.authenticTargets[0],microSkillKey:OUS_SKILL}]});assert(selection);
  for(const mode of ['legacy_authoritative','shared_authoritative']){const compiled=compileDynamicAffixWordLabDecision(selection,{mode});assert(compiled.ok,JSON.stringify(compiled));const runtime=dynamicAffixRuntime(compiled.payload);assert(runtime);for(const w of runtime.words.lesson){assert.equal(w.meaningActivity,profile.wordsByCanonicalId.get(w.canonicalWordId).meaningActivity);const card=runtime.activities.find(a=>a.type==='discovery').discoveryCards.find(c=>c.word===w.displayWord);assert.equal(card.meaningActivity,w.meaningActivity);assert.equal(card.teachingMeaning,w.derivedMeaning);}const cards=runtime.activities.find(a=>a.type==='discovery').discoveryCards;const visited=[];for(let i=0;i!==null;i=nextDiscoveryIndex(cards,i))visited.push(i);assert.equal(visited.filter(i=>cards[i].meaningActivity==='meaning_match').length,1);const targets=discoveryMeaningMatchTargets(runtime);assert.equal(targets.length,2);for(const target of targets)assert.equal(target.definition,runtime.words.lesson.find(w=>w.canonicalWordId===target.canonicalWordId).derivedMeaning);}
  for(const modes of [['meaning_match','meaning_match','meaning_match'],['meaning_change','meaning_change'],['meaning_change','meaning_match','meaning_change','meaning_match']]){const cards=modes.map(meaningActivity=>({meaningActivity}));const visited=[];for(let i=0;i!==null;i=nextDiscoveryIndex(cards,i))visited.push(i);assert.equal(visited.length,modes.filter(m=>m==='meaning_change').length+Number(modes.includes('meaning_match')));}
  const {sameSuffixLessonFacts}=require('../lib/teaching-dictionary-manager/able-ible-review');
  const b=bundles[0],a=b.analyses[0],route={routeId:'dynamic_affix_word_lab',microSkillKey:OUS_SKILL,content:{meaningBinKey:'formation',meaningActivity:'meaning_match',meaningActivitySenseId:'adjective'}};
  const draft={displayWord:b.displayWord,senseSet:b.senseSet,skillSenseIds:{[OUS_SKILL]:'adjective'},canonicalMorphology:{parts:a.parts,joins:a.joins,transformations:a.transformations,wordSum:a.wordSum},metadata:{has_schwa:true},ageBand:'upper_primary',frequencyBand:'medium',complexityBand:'medium',routeContents:[route]};
  assert(sameSuffixLessonFacts(b.wordId,OUS_SKILL,draft,structuredClone(draft)),'unchanged import remains Active');
  const changed=structuredClone(draft);changed.routeContents[0].content.meaningActivity='meaning_change';assert(!sameSuffixLessonFacts(b.wordId,OUS_SKILL,changed,draft),'choice change requires a new lesson snapshot');assert.equal(draft.routeContents[0].content.meaningActivity,'meaning_match','existing frozen choice remains unchanged');
  let reads=0;const db={from:()=>({select:()=>({in:async(_key,ids)=>{reads++;return{data:ids.map(id=>({canonical_word_id:id,sense_id:'one',activity:'meaning_match',revision:'rev'})),error:null}}})}),rpc:async()=>({error:{message:'TEACHING_MEANING_ACTIVITY_CHANGED'},data:null})};assert.equal((await loadOusMeaningChoices(db,Array.from({length:205},(_,i)=>String(i)))).size,205);assert.equal(reads,3);await assert.rejects(()=>saveOusMeaningChoice(db,'actor',{wordId:'00000000-0000-4000-8000-000000000001',senseId:'adjective',activity:'Meaning Match'}),/meaning activity changed/);
  console.log('PASS: native dropdown, selected-sense round trip, invalid/blank/legacy imports, partial family decisions, both compilers, canonical Match definitions, mixed discovery sequencing and bounded reads.');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
