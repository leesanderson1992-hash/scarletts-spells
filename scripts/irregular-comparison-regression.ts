import { comparativeFamilyContentFingerprint } from "../lib/adle/inflection/family-fingerprint";
import { resumeWorkbookFamilies } from "../lib/teaching-dictionary-manager/workbook-authority";
import { prepareReviewedCsv } from "../lib/teaching-dictionary-manager/multi-sense-csv";
import { evaluateLessonCandidate } from "../lib/teaching-dictionary-manager/lesson-candidate";
/** Disposable synthetic facts only. No database connections or real approvals. */
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { canonicalFixtureFamily } from "./helpers/comparative-canonical-fixture";
import { canonicalDegreeFamily } from "../lib/adle/inflection/canonical-family";
import { IRREGULAR_COMPARISON_SKILL as skill, IRREGULAR_GROUPS, irregularPartOfSpeech } from "../lib/adle/inflection/irregular";
import { adjectiveFamilyBlockers, gradePairedDegreeAttempt } from "../lib/adle/inflection/contracts";
import { selectDegreeFamilies } from "../lib/adle/inflection/selection";
import { compileComparativeLesson, validateComparativeLesson } from "../lib/adle/inflection/lesson";
import { comparativeActivityDeclarations } from "../lib/adle/inflection/snapshot";
import { initialComparativeProgress, comparativeProgressValid, comparativeProgressTransitionValid } from "../lib/adle/inflection/resume";
import { buildReviewWorkbook, readReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";
import { irregularBootstrapPackage } from "../lib/teaching-dictionary-manager/comparative-bootstrap";
import { buildGovernedPackage } from "../lib/teaching-dictionary-manager/governed-package";
import { irregularSentencePayloadValid, transformTargetPayloadValid, irregularMatchPayloadValid } from "../lib/adle/inflection/activity-contracts";
import type { LearningItemFact } from "../lib/adle/learning-items";

export function irregularFixture(base: string, mutate?: (input: Parameters<typeof canonicalDegreeFamily>[0]) => void) {
  return canonicalFixtureFamily("loud", input => {
    const group = IRREGULAR_GROUPS.find(g => g.base === base)!;
    input.skill = skill; input.base = base; input.familyKey = `comparison:en-GB:irregular:${base}`;
    const template = input.words[0];
    input.words = [...group.forms, ...group.supporting].map(word => {
      const payload = structuredClone(template.payload), senseId = `synthetic:${word}`;
      payload.displayWord = word;
      payload.definition = `The reviewed ${word} meaning`;
      payload.dictationSentence = `Please choose ${word} here.`;
      payload.dictationTargetTokenIndex = 2;
      payload.writtenSyllableBreakdown = word;
      payload.senseSet = {pronunciations:[{id:"p", ipa:"/ˈtest/", spokenSyllableCount:1, stressPattern:"primary"}], senses:[{id:senseId, definition:payload.definition, partOfSpeech:irregularPartOfSpeech(base), pronunciationId:"p", dictationSentence:payload.dictationSentence, dictationTargetTokenIndex:2}]};
      payload.canonicalMorphology = {...payload.canonicalMorphology, parts:[{id:"whole", kind:"base", sourceText:word, surfaceText:word, gloss:payload.definition, displayRange:{start:0,end:word.length}}], joins:[], transformations:[], wordSum:`${word} → ${word}`};
      return {id:randomUUID(), payload, senseId};
    });
    input.choices = {comparison_base:base, comparison_base_sense:"", comparison_eligibility:"Reviewed irregular comparison group", comparison_paired_sentence:`Choose ${group.forms[1]} here and the ${group.forms[2]} there.`, comparison_paired_sentence_est_first:`Choose the ${group.forms[2]} here and ${group.forms[1]} there.`};
    mutate?.(input);
  });
}
async function main() {
  const families = IRREGULAR_GROUPS.map(g => irregularFixture(g.base));
  assert.equal(families.length,4);
  assert.equal(comparativeFamilyContentFingerprint(families[0]),comparativeFamilyContentFingerprint({...families[0],supportingWords:[]}));
  const changedSupport=structuredClone(families[2]);changedSupport.supportingWords![0].facts!.meaning="Changed support meaning";
  assert.notEqual(comparativeFamilyContentFingerprint(families[2]),comparativeFamilyContentFingerprint(changedSupport));
  for(const f of families) for(const w of [...f.words,...(f.supportingWords??[])]) {
    const facts=w.facts!;
    const result=evaluateLessonCandidate({wordId:w.canonicalWordId,displayWord:w.word,skillKey:skill,senseId:facts.senseId,
      senseSet:{pronunciations:[facts.pronunciation],senses:[{id:facts.senseId,definition:facts.meaning,partOfSpeech:irregularPartOfSpeech(f.words[0].word),pronunciationId:facts.pronunciation.id,dictationSentence:facts.dictationSentence,dictationTargetTokenIndex:facts.dictationTargetTokenIndex}]},
      morphology:{analysisStatus:"approved",reviewStatus:"approved_for_first_exposure",parts:facts.parts,joins:[],wordSum:facts.wordSum},familyLinks:[{sense_id:facts.senseId,family_key:"own-family",component_part_id:"whole",relationship_kind:"free_base"}]});
    assert.equal(result.status,f.words.slice(1).some(t=>t.word===w.word)?"ready":"not_match",w.word);
  }
  families.forEach(f => {
    assert.deepEqual(adjectiveFamilyBlockers(f),[]);
    assert.ok(f.transformations.every(t => t.ending === "" && t.stem === t.result));
    assert.ok(f.words.every(w => w.facts!.parts.length === 1));
  });
  assert.throws(() => irregularFixture("many", i => {i.words=i.words.filter(w => w.payload.displayWord !== "much");}), /missing Dictionary form/);
  assert.throws(() => irregularFixture("far", i => {i.words[1].payload.senseSet!.senses[0].partOfSpeech="adjective";}), /meaning, pronunciation/);
  assert.throws(() => irregularFixture("good", i => {i.choices.comparison_eligibility="Reviewed gradable adjective accepting -er\/-est";}), /Confirm/);
  assert.throws(() => irregularFixture("good", i => {i.words[1].payload.canonicalMorphology.parts[0].sourceText="good";}));
  const duplicateQuantity=structuredClone(families[2]);duplicateQuantity.familyKey="another-much-group";
  assert.ok(adjectiveFamilyBlockers(duplicateQuantity).includes("irregular_group_invalid"));
  const quantity = families[2];
  assert.equal(quantity.supportingWords?.[0].word,"much");
  assert.equal(families[3].supportingWords?.length,2);
  const items = (ids: string[]): LearningItemFact[] => ids.map((canonicalWordId) => ({canonicalWordId, learningItemId:randomUUID(), childId:"synthetic", microSkillKey:skill, itemStatus:"pending", sourceKind:"verified_misspelling", sourceRef:"synthetic", sourceAttemptText:null, reteachPriority:false, ejectedOn:null, intakeOn:"2026-12-18", rowStatus:"active"}));
  const selected = selectDegreeFamilies("synthetic",skill,families,items(quantity.words.slice(1).map(w => w.canonicalWordId)));
  assert.ok(selected.ok);
  if (!selected.ok) return;
  assert.equal(selected.practiceFamilyPolicy,"one_queued_family_reviewed_practice_v1");
  assert.equal(selected.queuedTargets.length,2); // more + most are one group, both retained.
  const lesson = compileComparativeLesson(selected,"synthetic-irregular-finish");
  assert.ok(validateComparativeLesson(lesson));
  assert.equal(lesson.words.length,6);
  const declarations = comparativeActivityDeclarations(lesson);
  assert.equal(declarations.filter(a => a.canonical.mode === "sentence_whole_word").length,4);
  assert.equal(declarations.filter(a => a.canonical.mode === "comparison_relationship").length,4);
  assert.ok(!declarations.some(a => a.canonical.concept === "CLEAVER"));
  const match = lesson.cleaverTasks[0];
  assert.equal(transformTargetPayloadValid(match),false);
  assert.equal(irregularMatchPayloadValid(match),true);
  const sentence = lesson.sentenceTasks[0], family = lesson.families.find(f => f.familyKey === sentence.familyKey)!;
  assert.equal(irregularSentencePayloadValid({sentence,baseWord:family.words[0].word,forms:family.words.slice(1),transformations:family.transformations}),true);
  const p=initialComparativeProgress(lesson);
  for (const t of lesson.sentenceTasks) p.sentenceProgress[t.id]={rail:{placedIds:[lesson.families.find(f => f.familyKey === t.familyKey)!.words.find(w => w.degree === t.degree)!.canonicalWordId],completed:true},placed:true};
  for (const t of lesson.cleaverTasks) p.cleaverProgress[t.target.canonicalWordId]={revealed:true,questionShown:true,selectedOptionId:t.question.correctOptionId};
  for (const w of lesson.words) p.coverAttempts[w.canonicalWordId]=w.word;
  for (const t of lesson.dictationTasks) {p.dictationValues[t.id]=t.targets.map(w => w.word) as [string,string];p.dictationChecked[t.id]=true;}
  Object.assign(p,{finished:true,stageId:"reflection",reflection:"Learn the whole forms.",sortPreludeComplete:true,sortComplete:true});
  assert.equal(comparativeProgressValid(p,lesson),true);
  assert.equal(comparativeProgressTransitionValid(p,JSON.parse(JSON.stringify(p)),lesson),true);
  const corrupt=structuredClone(p);corrupt.sentenceProgress[sentence.id].rail.placedIds=["er"];
  assert.equal(comparativeProgressValid(corrupt,lesson),false);
  const swapped=gradePairedDegreeAttempt(lesson.dictationTasks[0],[lesson.dictationTasks[0].targets[1].word,lesson.dictationTasks[0].targets[0].word]);
  assert.ok(swapped.every(r => r.spellingCorrect && !r.placementCorrect));
  const bootstrap=irregularBootstrapPackage(families);
  const pkg=buildGovernedPackage({routeId:"comparative_superlative_word_lab",...bootstrap,candidates:[]});
  assert.ok(pkg.package);
  assert.deepEqual(pkg.blockers,[]);
  assert.equal(pkg.package!.authorities.find(a => a.authorityType === "teaching_dictionary_closure").semanticProjection.supportingWords.length,3);
  assert.throws(() => irregularBootstrapPackage([families[0]]), /at least two/);
  const workbook=await buildReviewWorkbook({skill,title:"Synthetic",bundles:[],notes:new Map(),families:new Map()});
  const x=new ExcelJS.Workbook();await x.xlsx.load(workbook as never);
  assert.ok(x.getWorksheet("Supporting bases"));
  await assert.rejects(() => readReviewWorkbook(Uint8Array.from(workbook).buffer,skill), /No word rows/);
  const target=families[0].words[1], facts=target.facts!;
  const populated=await buildReviewWorkbook({skill,title:"Synthetic whole word",notes:new Map(),families:new Map(),
    bundles:[{wordId:target.canonicalWordId,displayWord:target.word,sourceSenseReviewedAt:"",senseSet:{senses:[{id:facts.senseId,definition:facts.meaning,partOfSpeech:"adjective",pronunciationId:facts.pronunciation.id,dictationSentence:facts.dictationSentence,dictationTargetTokenIndex:facts.dictationTargetTokenIndex}],pronunciations:[facts.pronunciation]},analyses:[{senseId:facts.senseId,parts:facts.parts,joins:[],transformations:[],wordSum:facts.wordSum,familyKey:"better-own-lexical-family",componentPartId:"whole",relationshipKind:"free_base",requestedSkillKeys:[]}]}],
    requestedSenses:new Map([[target.canonicalWordId,facts.senseId]]),dictionaryDivisions:new Map([[target.canonicalWordId,"better"]]),
    comparativeFacts:new Map([[target.canonicalWordId,{comparison_base:"good",comparison_base_sense:"",comparison_eligibility:"Reviewed irregular comparison group",comparison_paired_sentence:"This is better and that is the best.",comparison_paired_sentence_est_first:"That is the best and this is better."}]])});
  const roundTrip=await readReviewWorkbook(Uint8Array.from(populated).buffer,skill);
  assert.equal(roundTrip.comparativeFacts.get(4)?.comparison_base,"good");
  assert.ok(roundTrip.csv.includes("free_base"));
  assert.ok(roundTrip.csv.includes("better-own-lexical-family"));
  const roundTripBundle=prepareReviewedCsv(roundTrip.csv)[0].bundle!;
  const resumed=resumeWorkbookFamilies(roundTripBundle,roundTripBundle,new Set([facts.senseId]),new Set(["better-own-lexical-family"]));
  assert.ok(resumed.resolvedSenseIds.has(facts.senseId),"A checkpoint already carrying the approved family must clear the original blank-family task");
  const blank=structuredClone(roundTripBundle);blank.analyses[0].familyKey="";
  assert.ok(resumeWorkbookFamilies(blank,roundTripBundle,new Set([facts.senseId]),new Set(["better-own-lexical-family"])).resolvedSenseIds.has(facts.senseId));
  const changed=structuredClone(roundTripBundle);changed.senseSet.senses[0].definition="A different meaning";
  assert.equal(resumeWorkbookFamilies(changed,roundTripBundle,new Set([facts.senseId]),new Set(["better-own-lexical-family"])).resolvedSenseIds.size,0);
  console.log("Irregular comparison: canonical groups, shared quantity, workbook round trip, frozen activities, Finish/reload/retry and placement regression passed (synthetic only).");
}
if (process.argv[1]?.endsWith("irregular-comparison-regression.ts")) void main();
