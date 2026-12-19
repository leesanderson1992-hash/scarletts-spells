/** Synthetic canonical facts; no application or database writes. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { irregularFixture } from "./irregular-comparison-regression";
import { selectDegreeFamilies } from "../lib/adle/inflection/selection";
import { compileComparativeLesson, validateComparativeLesson } from "../lib/adle/inflection/lesson";
import { withIrregularComparisonOverview, irregularComparisonOverviewPages } from "../lib/adle/inflection/teaching-overview";
import { withIrregularPractice, lessonIrregularCompareChallenge, irregularMeaningMatchTargets } from "../lib/adle/inflection/irregular-practice";
import { initialComparativeProgress, comparativeProgressValid, comparativeProgressTransitionValid } from "../lib/adle/inflection/resume";
import { comparativeActivityDeclarations } from "../lib/adle/inflection/snapshot";
import { irregularSentencePayloadValid } from "../lib/adle/inflection/activity-contracts";
import { buildComparativeReleasePackage, comparativeReleasePackageValid } from "../lib/adle/inflection/release";
import { IRREGULAR_COMPARISON_SKILL as skill } from "../lib/adle/inflection/irregular";

for(const bases of [["good","bad"],["many","far"]]){
  const families=bases.map(base=>irregularFixture(base));
  const items=families.map(f=>({learningItemId:randomUUID(),canonicalWordId:f.words[1].canonicalWordId,childId:"synthetic",microSkillKey:skill,itemStatus:"pending" as const,sourceKind:"verified_misspelling" as const,sourceRef:"synthetic",sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:"2026-12-19",rowStatus:"active" as const}));
  const selection=selectDegreeFamilies("synthetic",skill,families,items);assert(selection.ok);
  const legacy=compileComparativeLesson(selection,"synthetic-rule-breakers"),original=structuredClone(legacy);
  const lesson=withIrregularPractice(withIrregularComparisonOverview(legacy,4));
  assert(validateComparativeLesson(lesson));assert(validateComparativeLesson(legacy));assert.deepEqual(legacy,original);
  assert.deepEqual(lesson.words,legacy.words);assert.deepEqual(lesson.queuedTargets,legacy.queuedTargets);
  for(const version of [2,3] as const){const old=withIrregularComparisonOverview(legacy,version);assert(validateComparativeLesson(old));assert.equal(old.irregularPracticeVersion,undefined);assert.equal(initialComparativeProgress(old).meaningMatch,undefined);}
  const fake=structuredClone(lesson);fake.teaching.comparisonOverviewVersion=3;assert(!validateComparativeLesson(fake));
  const targets=irregularMeaningMatchTargets(lesson);assert.equal(targets.length,4);
  for(const t of targets){assert.equal(t.definition,lesson.words.find(w=>w.canonicalWordId===t.canonicalWordId)!.facts!.meaning);assert.match(t.componentToWholeRelationship!,/^(Comparative|Superlative) · .+ family$/);}
  const declarations=comparativeActivityDeclarations(lesson);
  assert.equal(declarations.length,comparativeActivityDeclarations(legacy).length);
  assert.deepEqual(declarations.find(d=>d.activityId.startsWith("cleaver:"))!.payload.meaningMatchTargets,targets);
  const slots=new Set<number>();
  for(let i=0;i<4;i++){
    const challenge=lessonIrregularCompareChallenge(lesson,i);slots.add(challenge.choices.findIndex(c=>c.kind==="canonical"));
    const task=lesson.sentenceTasks[i],base=lesson.families.find(f=>f.familyKey===task.familyKey)!.words[0].word;
    assert(challenge.choices.some(c=>c.text===base+(task.degree==="comparative"?"er":"est")));
    assert(challenge.choices.some(c=>c.text===(task.degree==="comparative"?"more":"most")+" "+base));
    const payload=declarations.find(d=>d.activityId===`sentence:${task.id}`)!.payload;assert(irregularSentencePayloadValid(payload));
    const forged=structuredClone(payload);(forged.challenge as typeof challenge).choices[0].text="forged";assert(!irregularSentencePayloadValid(forged));
    const wrong=challenge.choices.find(c=>c.kind!=="canonical")!;assert(!lesson.words.some(w=>w.canonicalWordId===wrong.id));
    const p=initialComparativeProgress(lesson);p.sentenceProgress[task.id]={rail:{placedIds:[wrong.id],completed:false},placed:false};assert(comparativeProgressValid(p,lesson));assert(comparativeProgressValid(JSON.parse(JSON.stringify(p)),lesson));
    p.sentenceProgress[task.id].placed=true;p.sentenceProgress[task.id].rail.completed=true;assert(!comparativeProgressValid(p,lesson));
    p.sentenceProgress[task.id]={rail:{placedIds:[challenge.correctWordId],completed:true},placed:true};assert(comparativeProgressValid(p,lesson));
    const reset=initialComparativeProgress(lesson);assert(!comparativeProgressTransitionValid(p,reset,lesson));
  }
  assert.equal(slots.size,3);
  const p=initialComparativeProgress(lesson);assert(comparativeProgressValid(p,lesson));
  p.meaningMatch!.complete=true;assert(!comparativeProgressValid(p,lesson));p.meaningMatch!.complete=false;
  p.meaningMatch!.connected=[targets[0].canonicalWordId];p.meaningMatch!.misses[targets[1].canonicalWordId]=1;assert(comparativeProgressValid(p,lesson));assert(comparativeProgressValid(JSON.parse(JSON.stringify(p)),lesson));
  assert(!comparativeProgressTransitionValid(p,initialComparativeProgress(lesson),lesson));
  const duplicate=structuredClone(p);duplicate.meaningMatch!.connected.push(targets[0].canonicalWordId);assert(!comparativeProgressValid(duplicate,lesson));
  const invalid=structuredClone(p);invalid.meaningMatch!.misses.forged=1;assert(!comparativeProgressValid(invalid,lesson));
  p.cleaverProgress[lesson.cleaverTasks[0].target.canonicalWordId]={revealed:true,questionShown:true,selectedOptionId:null};assert(!comparativeProgressValid(p,lesson));p.cleaverProgress={};
  p.meaningMatch!.connected=targets.map(t=>t.canonicalWordId);p.meaningMatch!.complete=true;assert(comparativeProgressValid(p,lesson));
  p.stageId="reflection";p.reflection="Synthetic reminder";p.sortComplete=true;p.sortPreludeComplete=true;
  lesson.sentenceTasks.forEach((t,i)=>{p.sentenceProgress[t.id]={rail:{placedIds:[lessonIrregularCompareChallenge(lesson,i).correctWordId],completed:true},placed:true};});
  lesson.cleaverTasks.forEach(t=>{p.cleaverProgress[t.target.canonicalWordId]={revealed:true,questionShown:true,selectedOptionId:t.question.correctOptionId};});
  lesson.words.forEach(w=>{p.coverAttempts[w.canonicalWordId]=w.word;});
  lesson.dictationTasks.forEach(t=>{p.dictationValues[t.id]=t.targets.map(w=>w.word) as [string,string];p.dictationChecked[t.id]=true;});
  p.finished=true;assert(comparativeProgressValid(p,lesson));assert(comparativeProgressTransitionValid(p,structuredClone(p),lesson));
  const unfinished=structuredClone(p);unfinished.meaningMatch!.complete=false;assert(!comparativeProgressValid(unfinished,lesson));
  const missingQuestion=structuredClone(p);missingQuestion.cleaverProgress[lesson.cleaverTasks[3].target.canonicalWordId].selectedOptionId=null;assert(!comparativeProgressValid(missingQuestion,lesson));
  const pkg=buildComparativeReleasePackage(families,"synthetic-rule-breaker-release",["synthetic-approval"],4);assert(comparativeReleasePackageValid(pkg));assert.equal(pkg.authorities.find(a=>a.authorityType==="teaching_content")!.semanticProjection.irregularPracticeVersion,2);
}
const pages=irregularComparisonOverviewPages(4);assert.deepEqual(pages[0],irregularComparisonOverviewPages(3)[0]);
assert.deepEqual(pages[2].sections!.map(s=>s.comparisonCard),["breaker","rule1","rule2","rule3"]);
assert.equal(pages[2].sections![0].heading,"🌟 These are the rule breakers!");assert.equal(pages[2].sections![0].afterParagraphs![1],"Your mission: learn each trio together and become a rule-breaker expert!");
console.log("Irregular rule-breaker regression passed: versioned copy, 3-choice traps, canonical matching, durable resume, Finish guards and immutable legacy lessons.");
