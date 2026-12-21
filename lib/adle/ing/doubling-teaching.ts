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
  const [short,stressed,british]=teaching.examples;
  const example=(w:typeof short)=>({text:`${w.base} → ${w.word}`,explanation:w.facts!.meaning});
  const common={type:"teaching" as const,ingTeaching:true,suffixExplanationEmphasis:["-ing","final consonant","final syllable is stressed","last base syllable is unstressed","final l"]};
  return [sharedIngIntroduction(),
    {...common,id:"ing-rule",title:"Doubling the final consonant",paragraphs:["Some verbs need an extra copy of their final consonant before we add -ing."],sections:[
      {tone:"gold",heading:"Short stressed bases",paragraphs:["After a short vowel in a one-syllable base ending in one consonant, double the final consonant. Do not double w, x or y."],examples:[example(short)]},
      {tone:"gold",heading:"Longer bases with final stress",paragraphs:["When a longer base ends in one vowel letter followed by one consonant, double the consonant if the final syllable is stressed."],examples:[example(stressed)]},
    ]},
    {...common,id:"ing-british-final-l",title:"British spelling: final l",paragraphs:["In British spelling, we also double the final l in verbs such as travel, even though the last base syllable is unstressed.","Say TRAV-el. Keep that stress when you say travelling."],
      baseWordFeature:{kind:"maths_table",label:"Keep the base and add its spelling change",columns:["Base word","Double the final consonant","Add -ing"],rows:teaching.examples.map(w=>[w.base,w.base+w.base.at(-1),w.word])},
      sections:[{tone:"gold",heading:"Remember",paragraphs:["Find the complete base. Check its spelling and stress. Double the final consonant when the rule applies, then add -ing."],examples:[example(british)]}]},
  ];
}
