/** Synthetic facts only: page changes must not change the lesson's activities or evidence. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { irregularFixture } from "./irregular-comparison-regression";
import { irregularComparisonOverviewPages, withIrregularComparisonOverview, validIrregularComparisonOverviewPages } from "../lib/adle/inflection/teaching-overview";
import { compileComparativeLesson, validateComparativeLesson } from "../lib/adle/inflection/lesson";
import { selectDegreeFamilies } from "../lib/adle/inflection/selection";
import { IRREGULAR_COMPARISON_SKILL as skill } from "../lib/adle/inflection/irregular";
import { comparativeActivityDeclarations } from "../lib/adle/inflection/snapshot";
import { initialComparativeProgress, comparativeProgressValid, comparativeProgressTransitionValid } from "../lib/adle/inflection/resume";
import { buildComparativeReleasePackage, comparativeReleasePackageValid } from "../lib/adle/inflection/release";

function main(){
  const families=[irregularFixture("good"),irregularFixture("bad")];
  const items=families.map(f=>({learningItemId:randomUUID(),canonicalWordId:f.words[1].canonicalWordId,childId:"synthetic",microSkillKey:skill,itemStatus:"pending" as const,sourceKind:"verified_misspelling" as const,sourceRef:"synthetic",sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:"2026-12-19",rowStatus:"active" as const}));
  const selection=selectDegreeFamilies("synthetic",skill,families,items);assert(selection.ok);
  const issued=compileComparativeLesson(selection,"synthetic-overview"),original=structuredClone(issued);
  const pages=irregularComparisonOverviewPages();
  assert.equal(pages.length,3);assert.equal(pages[0].callout,undefined);
  assert.equal(pages[1].sections?.[0].comparisonFamilies?.length,5);
  assert.equal(pages[2].sections?.length,3);
  assert(validIrregularComparisonOverviewPages(pages));
  assert(!validIrregularComparisonOverviewPages(pages.slice(0,2)));
  assert.deepEqual(pages[0],irregularComparisonOverviewPages(2)[0]);
  assert(pages[1].comparisonVersionsTable);assert(pages[2].comparisonVersionsTable);
  assert.deepEqual(pages[2].sections!.map(s=>s.heading),["Rule 1: Short adjectives","Rule 2: Longer adjectives","Rule 3: Spelling changes"]);
  const earlier=withIrregularComparisonOverview(issued,2);assert(validateComparativeLesson(earlier));
  const revised=withIrregularComparisonOverview(issued);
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
  const pkg=buildComparativeReleasePackage(families,"synthetic-overview",["synthetic-approval"],3);
  assert(comparativeReleasePackageValid(pkg));
  const teaching=pkg.authorities.find(a=>a.authorityType==="teaching_content")!.semanticProjection;
  const closure=pkg.authorities.find(a=>a.authorityType==="teaching_dictionary_closure")!.semanticProjection;
  assert.equal(teaching.overviewVersion,3);
  assert.equal(closure.overviewReferences,undefined);
  assert.deepEqual(closure.words,families.flatMap(f=>f.words));
  assert.equal((teaching.overviewPages as unknown[]).length,3);
  const tampered=structuredClone(revised);tampered.teaching.pages=tampered.teaching.pages.slice(0,2);assert(!validateComparativeLesson(tampered));
  const frozenCopy=structuredClone(revised);frozenCopy.teaching.pages[1].paragraphs=["Frozen owner-authored copy"];assert(validateComparativeLesson(frozenCopy));
  console.log("Comparison overview: authored reading examples, unchanged canonical activity closure, unchanged activity contracts/targets, old snapshots, fourth-page resume and synthetic Finish/retry passed.");
}
if(process.argv[1]?.endsWith("comparison-teaching-overview-regression.ts"))main();
