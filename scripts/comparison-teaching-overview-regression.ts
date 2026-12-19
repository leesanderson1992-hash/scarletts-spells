/** Synthetic facts only: page changes must not change the lesson's activities or evidence. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { irregularFixture } from "./irregular-comparison-regression";
import { COMPARISON_OVERVIEW_WORDS, comparisonOverviewBlockers, irregularComparisonOverviewPages, withIrregularComparisonOverview, type ComparisonTeachingReference } from "../lib/adle/inflection/teaching-overview";
import { compileComparativeLesson, validateComparativeLesson } from "../lib/adle/inflection/lesson";
import { selectDegreeFamilies } from "../lib/adle/inflection/selection";
import { IRREGULAR_COMPARISON_SKILL as skill } from "../lib/adle/inflection/irregular";
import { comparativeActivityDeclarations } from "../lib/adle/inflection/snapshot";
import { initialComparativeProgress, comparativeProgressValid, comparativeProgressTransitionValid } from "../lib/adle/inflection/resume";
import { buildComparativeReleasePackage, comparativeReleasePackageValid } from "../lib/adle/inflection/release";

export function syntheticComparisonOverviewReferences(): ComparisonTeachingReference[] {
  const template=irregularFixture("good").words[0].facts!;
  return COMPARISON_OVERVIEW_WORDS.map(word=>({canonicalWordId:randomUUID(),word,
    partOfSpeech:["little","less","least","many","much","more","most"].includes(word)?"determiner":["far","farther","further","farthest","furthest"].includes(word)?"adverb":"adjective",
    facts:{...structuredClone(template),senseId:`synthetic:${word}`,meaning:`Synthetic reviewed meaning of ${word}`,spokenDivisions:word,
      pronunciation:{id:`synthetic:${word}`,ipa:"/ˈtest/",spokenSyllableCount:1,stressPattern:"primary"},
      parts:[{id:"whole",kind:"base",sourceText:word,surfaceText:word,gloss:`Synthetic ${word}`,displayRange:{start:0,end:word.length}}],
      joins:[],transformations:[],wordSum:`${word} → ${word}`,dictationSentence:`Choose ${word} here.`,dictationTargetTokenIndex:1}}));
}
function main(){
  const families=[irregularFixture("good"),irregularFixture("bad")];
  const items=families.map(f=>({learningItemId:randomUUID(),canonicalWordId:f.words[1].canonicalWordId,childId:"synthetic",microSkillKey:skill,itemStatus:"pending" as const,sourceKind:"verified_misspelling" as const,sourceRef:"synthetic",sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:"2026-12-19",rowStatus:"active" as const}));
  const selection=selectDegreeFamilies("synthetic",skill,families,items);assert(selection.ok);
  const issued=compileComparativeLesson(selection,"synthetic-overview"),original=structuredClone(issued);
  const references=syntheticComparisonOverviewReferences();assert.deepEqual(comparisonOverviewBlockers(references),[]);
  const pages=irregularComparisonOverviewPages(references);
  assert.equal(pages.length,3);assert.equal(pages[0].callout,undefined);
  assert.equal(pages[1].sections?.[1].comparisonFamilies?.length,5);
  assert.equal(pages[2].sections?.length,3);
  assert.throws(()=>irregularComparisonOverviewPages(references.filter(w=>w.word!=="little")),/little: select one/);
  const wrong=structuredClone(references);wrong.find(w=>w.word==="less")!.partOfSpeech="adjective";
  assert(comparisonOverviewBlockers(wrong).some(b=>b.startsWith("less:")));
  const broken=structuredClone(references);broken.find(w=>w.word==="beautiful")!.facts.parts[0].surfaceText="wrong";
  assert(comparisonOverviewBlockers(broken).some(b=>b.startsWith("beautiful:")));
  const revised=withIrregularComparisonOverview(issued,references);
  assert(validateComparativeLesson(revised));assert(validateComparativeLesson(issued));assert.deepEqual(issued,original);
  assert.deepEqual(comparativeActivityDeclarations(revised).slice(1),comparativeActivityDeclarations(issued).slice(1));
  assert.deepEqual(revised.words,issued.words);assert.deepEqual(revised.queuedTargets,issued.queuedTargets);
  const progress=initialComparativeProgress(revised);progress.teachingPageIndex=3;
  assert(comparativeProgressValid(progress,revised));assert(!comparativeProgressValid(progress,issued));
  assert(comparativeProgressTransitionValid(progress,structuredClone(progress),revised));
  progress.stageId="reflection";progress.finished=true;progress.reflection="Synthetic full completion";progress.sortPreludeComplete=true;progress.sortComplete=true;
  for(const task of revised.sentenceTasks)progress.sentenceProgress[task.id]={rail:{placedIds:[revised.families.find(f=>f.familyKey===task.familyKey)!.words.find(w=>w.degree===task.degree)!.canonicalWordId],completed:true},placed:true};
  for(const task of revised.cleaverTasks)progress.cleaverProgress[task.target.canonicalWordId]={revealed:true,questionShown:true,selectedOptionId:task.question.correctOptionId};
  for(const word of revised.words)progress.coverAttempts[word.canonicalWordId]=word.word;
  for(const task of revised.dictationTasks){progress.dictationValues[task.id]=task.targets.map(w=>w.word) as [string,string];progress.dictationChecked[task.id]=true;}
  assert(comparativeProgressValid(progress,revised));assert(comparativeProgressTransitionValid(progress,structuredClone(progress),revised));
  const pkg=buildComparativeReleasePackage(families,"synthetic-overview",["synthetic-approval"],references);
  assert(comparativeReleasePackageValid(pkg));
  const teaching=pkg.authorities.find(a=>a.authorityType==="teaching_content")!.semanticProjection;
  const closure=pkg.authorities.find(a=>a.authorityType==="teaching_dictionary_closure")!.semanticProjection;
  assert.deepEqual(teaching.overviewReferences,closure.overviewReferences);
  assert.equal((teaching.overviewPages as unknown[]).length,3);
  const tampered=structuredClone(revised);tampered.teachingReferences=tampered.teachingReferences!.filter(w=>w.word!=="less");assert(!validateComparativeLesson(tampered));
  console.log("Comparison overview: complete canonical closure, unchanged activity contracts/targets, old snapshots, fourth-page resume and synthetic Finish/retry passed.");
}
if(process.argv[1]?.endsWith("comparison-teaching-overview-regression.ts"))main();
