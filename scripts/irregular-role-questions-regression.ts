/** Disposable synthetic facts only. Shared questions require no per-word answer input. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { irregularFixture } from "./irregular-comparison-regression";
import { selectDegreeFamilies } from "../lib/adle/inflection/selection";
import { compileComparativeLesson, validateComparativeLesson } from "../lib/adle/inflection/lesson";
import { withIrregularComparisonOverview } from "../lib/adle/inflection/teaching-overview";
import { withIrregularPractice } from "../lib/adle/inflection/irregular-practice";
import { withIrregularQuestions } from "../lib/adle/inflection/irregular-questions";
import { buildComparativeReleasePackage, comparativeReleasePackageValid } from "../lib/adle/inflection/release";
import { comparativeActivityDeclarations } from "../lib/adle/inflection/snapshot";
import { initialComparativeProgress, comparativeProgressValid, comparativeProgressTransitionValid } from "../lib/adle/inflection/resume";
import { IRREGULAR_COMPARISON_SKILL as skill } from "../lib/adle/inflection/irregular";
import { playInteractionSound } from "../components/adle/activities/shared/sound";

for(const bases of [["good","bad"],["many","far"]])for(const seed of ["synthetic-a","synthetic-b"]){
  const families=bases.map(b=>irregularFixture(b));
  const items=families.map(f=>({learningItemId:randomUUID(),canonicalWordId:f.words[1].canonicalWordId,childId:"synthetic",microSkillKey:skill,itemStatus:"pending" as const,sourceKind:"verified_misspelling" as const,sourceRef:"synthetic",sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:"2026-12-19",rowStatus:"active" as const}));
  const selection=selectDegreeFamilies("synthetic",skill,families,items);assert(selection.ok);
  const legacy=withIrregularPractice(withIrregularComparisonOverview(compileComparativeLesson(selection,seed),4)),copy=structuredClone(legacy);
  const lesson=withIrregularQuestions(legacy);assert(validateComparativeLesson(lesson));assert(validateComparativeLesson(legacy));assert.deepEqual(legacy,copy);
  assert.deepEqual(lesson.words,legacy.words);assert.deepEqual(lesson.queuedTargets,legacy.queuedTargets);
  assert.equal(comparativeActivityDeclarations(lesson).length,comparativeActivityDeclarations(legacy).length);
  assert.equal(lesson.cleaverTasks.length,4);
  for(const index of [0,2]){const t=lesson.cleaverTasks[index];assert.equal(t.question.correctOptionId,t.target.degree);assert(t.question.options.find(o=>o.id===t.target.degree)!.text.includes(t.target.degree));}
  assert.equal(lesson.cleaverTasks[0].target.degree,"comparative");assert.equal(lesson.cleaverTasks[2].target.degree,"superlative");
  const reminder=lesson.cleaverTasks[1].question;assert.equal(reminder.options.find(o=>o.id===reminder.correctOptionId)!.text,"Use the special comparison word we have learnt.");
  const trap=lesson.cleaverTasks[3],base=trap.transformation.base,comparative=lesson.families.find(f=>f.familyKey===trap.target.familyKey)!.words[1].word;
  assert(trap.question.prompt.includes(`more ${base}`));assert.equal(trap.question.correctOptionId,"trap");assert(trap.question.options.find(o=>o.id==="trap")!.text.includes(comparative));assert(!lesson.words.some(w=>w.word===`more ${base}`));
  const forged=structuredClone(lesson);forged.cleaverTasks[0].question.correctOptionId="superlative";assert(!validateComparativeLesson(forged));
  const missing=structuredClone(lesson);delete missing.irregularQuestionVersion;assert(!validateComparativeLesson(missing));
  const p=initialComparativeProgress(lesson);p.meaningMatch={connected:lesson.families.flatMap(f=>f.words.slice(1).map(w=>w.canonicalWordId)),misses:{},complete:true};
  p.stageId="activity:cleaver";p.cleaverProgress[trap.target.canonicalWordId]={revealed:true,questionShown:true,selectedOptionId:"superlative"};assert(comparativeProgressValid(p,lesson));assert(comparativeProgressValid(JSON.parse(JSON.stringify(p)),lesson));
  p.cleaverProgress[trap.target.canonicalWordId].selectedOptionId="trap";assert(comparativeProgressTransitionValid(p,structuredClone(p),lesson));
  const pkg=buildComparativeReleasePackage(families,"synthetic-role-questions",["synthetic-approval"],4,2);assert(comparativeReleasePackageValid(pkg));assert.equal(pkg.authorities.find(a=>a.authorityType==="teaching_content")!.semanticProjection.irregularQuestionVersion,2);
  const altered=structuredClone(pkg);altered.authorities.find(a=>a.authorityType==="teaching_content")!.semanticProjection.irregularQuestionVersion=3;assert(!comparativeReleasePackageValid(altered));
}
// The actual audio engine schedules distinct tones, reuses its context, honours mute,
// and safely tolerates missing browser audio. No microphone or learner data involved.
const frequencies:number[]=[],starts:number[]=[];let contexts=0;
class FakeAudioContext {
  currentTime=0;state="running";destination={};constructor(){contexts++;}
  createOscillator(){return {type:"sine",frequency:{setValueAtTime:(v:number)=>frequencies.push(v),exponentialRampToValueAtTime(){}},connect(){return {connect(){}};},start:(v:number)=>starts.push(v),stop(){}};}
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
}
const original=Object.getOwnPropertyDescriptor(globalThis,"window");
try{
  Object.defineProperty(globalThis,"window",{configurable:true,value:{AudioContext:FakeAudioContext}});
  playInteractionSound("snap");playInteractionSound("resist");assert.deepEqual(frequencies,[440,120]);assert.equal(contexts,1);assert.equal(starts.length,2);
  playInteractionSound("snap",true);playInteractionSound("resist",true);assert.equal(starts.length,2);
  Object.defineProperty(globalThis,"window",{configurable:true,value:{}});assert.doesNotThrow(()=>playInteractionSound("snap"));
}finally{if(original)Object.defineProperty(globalThis,"window",original);else Reflect.deleteProperty(globalThis,"window");}
console.log("Irregular role questions passed: canonical degree, contextual more-base trap, child-facing rule copy, versioned legacy, durable answers and distinct/muted audio scheduling.");
