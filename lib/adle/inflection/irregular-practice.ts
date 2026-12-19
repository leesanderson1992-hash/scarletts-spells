import type { MeaningConnectionTarget } from "../meaning-connection-contract";
import type { ComparativeLessonV1, DerivedDegree, DegreeWord } from "./contracts";

export interface IrregularCompareChoice {
  id: string;
  text: string;
  kind: "regular_ending" | "more_most" | "canonical";
}
export interface IrregularCompareChallenge {
  choices: readonly IrregularCompareChoice[];
  correctWordId: string;
  familyForms: readonly string[];
}
export interface IrregularMeaningMatchProgress {
  connected: string[];
  misses: Record<string, number>;
  complete: boolean;
}

/** Distractors are authored quiz choices, never canonical words or spelling evidence. */
export function irregularCompareChallenge(input: {
  base: string; forms: readonly [DegreeWord, DegreeWord]; degree: DerivedDegree; seed: string; index: number;
}): IrregularCompareChallenge {
  const target=input.forms.find(w=>w.degree===input.degree);
  if(!target?.facts)throw new Error("The irregular comparison needs its approved target meaning.");
  const ending=input.degree==="comparative"?"er":"est",modifier=input.degree==="comparative"?"more":"most";
  const wrong:IrregularCompareChoice[]=[
    {id:`comparison-trap:${input.base}:${input.degree}:ending`,text:input.base+ending,kind:"regular_ending"},
    {id:`comparison-trap:${input.base}:${input.degree}:modifier`,text:`${modifier} ${input.base}`,kind:"more_most"},
  ];
  const correct:IrregularCompareChoice={id:target.canonicalWordId,text:target.word,kind:"canonical"};
  const slot=([...input.seed].reduce((n,c)=>n+c.charCodeAt(0),0)+input.index)%3;
  const choices=[...wrong];choices.splice(slot,0,correct);
  return {choices,correctWordId:target.canonicalWordId,familyForms:[input.base,...input.forms.map(w=>w.word)]};
}

export function lessonIrregularCompareChallenge(lesson: ComparativeLessonV1,index:number) {
  const task=lesson.sentenceTasks[index],family=lesson.families.find(f=>f.familyKey===task.familyKey)!;
  return irregularCompareChallenge({base:family.words[0].word,forms:family.words.slice(1) as [DegreeWord,DegreeWord],degree:task.degree,seed:lesson.assignmentKey,index});
}

/** Definitions stay verbatim; the comparison group is grammar, not invented morphology. */
export function irregularMeaningMatchTargets(lesson: ComparativeLessonV1): MeaningConnectionTarget[] {
  return lesson.families.flatMap(f=>f.words.slice(1).map(w=>{
    if(!w.facts?.meaning)throw new Error("Meaning Match needs the published selected meaning.");
    return {canonicalWordId:w.canonicalWordId,word:w.word,definition:w.facts.meaning,
      componentToWholeRelationship:`${w.degree==="comparative"?"Comparative":"Superlative"} · ${f.words[0].word} family`};
  }));
}

export function withIrregularPractice(lesson: ComparativeLessonV1): ComparativeLessonV1 {
  if(lesson.taskSequenceVersion!==2 || lesson.families.some(f=>f.rule!=="irregular" || f.words.some(w=>!w.facts)))
    throw new Error("Review the complete irregular activity facts first.");
  return structuredClone({...lesson,irregularPracticeVersion:2});
}
