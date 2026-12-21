import type { TeachingPageConfig } from "@/components/adle/first-impression/teaching-pages";
import type { IngDictionaryWordV1 } from "./contracts";
import { sharedIngIntroduction } from "./shared-teaching";

export interface DoublingIngTeachingV1 {
  version: 1;
  examples: Pick<IngDictionaryWordV1,"word"|"base"|"facts"|"baseFacts">[];
}
export function reviewedDoublingTeaching(words: readonly IngDictionaryWordV1[]): DoublingIngTeachingV1 {
  return {version:1,examples:["hopping","admitting","travelling"].map(spelling=>{
    const word=words.find(w=>w.word===spelling);
    if(!word?.facts||!word.baseFacts)throw Error("doubling_teaching_examples_missing");
    return {word:word.word,base:word.base,facts:word.facts,baseFacts:word.baseFacts};
  })};
}
export function doublingIngTeachingPages(teaching: DoublingIngTeachingV1): TeachingPageConfig[] {
  if(teaching.version!==1||teaching.examples.length!==3||teaching.examples.some(w=>!w.facts||!w.baseFacts))throw Error("doubling_teaching_facts_missing");
  const common={type:"teaching" as const,ingTeaching:true};
  return [sharedIngIntroduction(),
    {...common,id:"ing-rule",title:"When do we double the consonant?",paragraphs:["When adding -ing to a verb, look at the letters at the end of the base word."],suffixExplanationEmphasis:["-ing"],ingDoublingLayout:"double-v1"},
    {...common,id:"ing-no-double",title:"When do we NOT double the consonant?",paragraphs:["Even when the final syllable is stressed, we must check the letters at the end of the base word before doubling the consonant."],ingDoublingLayout:"keep-v1"},
  ];
}
