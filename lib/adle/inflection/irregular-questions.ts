import type { ComparativeLessonV1, DegreeQuestion } from "./contracts";

/** Shared grammar templates use the reviewed comparison group, never lexical ancestry. */
export function withIrregularQuestions(lesson: ComparativeLessonV1): ComparativeLessonV1 {
  if(lesson.irregularPracticeVersion!==2 || lesson.cleaverTasks.length!==4 || lesson.families.some(f=>f.rule!=="irregular" || f.words.some(w=>!w.facts)))
    throw new Error("Review the irregular comparison facts before generating questions.");
  const cleaverTasks=lesson.cleaverTasks.map((task,index)=>{
    const family=lesson.families.find(f=>f.familyKey===task.target.familyKey)!;
    const base=family.words[0].word,word=task.target.word,degree=task.target.degree;
    const id=`irregular-question-v2:${index}:${task.target.canonicalWordId}`;
    let question:DegreeQuestion;
    if(index===1)question={id,kind:"when",prompt:"When choosing an irregular comparison form, we…",
      options:[{id:"ending-er",text:"Always add -er."},{id:"special-word",text:"Use the special comparison word we have learnt."},{id:"ending-est",text:"Always add -est."}],
      correctOptionId:"special-word",explanation:`Use the special word ${word}. We learn these comparison words together.`};
    else if(index===3){
      const comparative=family.words.find(w=>w.degree==="comparative")!.word;
      question={id,kind:"why",prompt:`How is “more ${base}” related to “${base}” here?`,options:[
        {id:"comparative",text:`It is the comparative of ${base}.`},
        {id:"superlative",text:`It is the superlative of ${base}.`},
        {id:"trap",text:`Not right here—we say ${comparative}.`},
      ],correctOptionId:"trap",explanation:`When comparing two using this lesson’s meaning, we say ${comparative}, not “more ${base}”.`};
    }else question={id,kind:"why",prompt:`How is ${word} related to ${base}?`,options:[
      {id:"comparative",text:`It is the comparative of ${base}.`},
      {id:"superlative",text:`It is the superlative of ${base}.`},
      {id:"base",text:"It is the base word."},
    ],correctOptionId:degree,explanation:`${word[0].toUpperCase()+word.slice(1)} is the ${degree} of ${base}. ${degree==="comparative"?"It compares two.":"It picks one from a group."}`};
    return {...task,question};
  });
  return structuredClone({...lesson,irregularQuestionVersion:2,cleaverTasks});
}
