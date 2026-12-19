import type { TeachingPageConfig } from "@/components/adle/first-impression/teaching-pages";
import type { ComparativeLessonV1 } from "./contracts";

/** Owner-authored grammar examples are reading copy, not activity-word Dictionary facts. */
function irregularComparisonOverviewPagesV2(): readonly TeachingPageConfig[] {
  return [
    { id:"comparison", type:"teaching", centered:true, title:"Comparative and superlative",
      paragraphs:["A comparative compares two things, people, quantities or distances.", "A superlative picks out the greatest degree in a group."],
      sections:[{tone:"gold", heading:"Helpful sentence clues", paragraphs:["‘Than’ often helps you spot a comparative. ‘The’ often comes before a superlative. These are useful clues in our examples, not rules for every sentence."]}] },
    { id:"irregular-comparison-overview-v2", type:"teaching", centered:true, comparisonTeachingLayout:"overview", title:"Irregular comparatives and superlatives",
      paragraphs:["Most adjectives form the comparative and superlative with -er / -est or more / most."],
      sections:[
        {heading:"Regular patterns", paragraphs:[], comparisonFamilies:[["fast","faster","fastest"],["beautiful","more beautiful","most beautiful"]]},
        {heading:"Irregular comparison families", tone:"gold", paragraphs:["A small group of common words does not follow these regular patterns. These are known as irregular comparatives and superlatives.", "Some of the most important examples are:"],
          comparisonFamilies:[["good","better","best"],["bad","worse","worst"],["far","farther / further","farthest / furthest"],["little","less","least"],["many / much","more","most"]],
          afterParagraphs:["Here, little means a small amount, rather than small in size. Many and much also compare quantities; far and its forms here compare physical distance.", "These forms are extremely common, so they are worth learning as complete comparison families rather than trying to apply the normal comparative rules."]},
      ] },
    { id:"comparison-rules-overview-v2", type:"teaching", centered:true, comparisonTeachingLayout:"rules", title:"Comparative & Superlative rules", paragraphs:[],
      sections:[
        {heading:"Short adjectives", paragraphs:["Most one-syllable adjectives, and some two-syllable adjectives, use -er for the comparative and -est for the superlative:"], comparisonFamilies:[["small","smaller","smallest"],["fast","faster","fastest"],["clever","cleverer","cleverest"]]},
        {heading:"Longer adjectives", tone:"gold", paragraphs:["Most adjectives with three or more syllables, and many two-syllable adjectives, use more and most:"], comparisonFamilies:[["interesting","more interesting","most interesting"],["expensive","more expensive","most expensive"]]},
        {heading:"Common spelling changes", paragraphs:["Some regular adjectives need a spelling change:"], comparisonFamilies:[["nice","nicer","nicest"],["big","bigger","biggest"],["happy","happier","happiest"]],
          comparisonNotes:["Drop a final e.","For these one-syllable adjectives, double the final consonant after one vowel letter representing a short vowel. Final w, x and y do not double.","Change consonant + y to i."]},
      ] },
  ];
}


/** New authored layouts get a new version; existing issued v2 pages remain unchanged. */
export function irregularComparisonOverviewPages(version: 2 | 3 | 4 = 3): readonly TeachingPageConfig[] {
  if(version===4){
    const pages=structuredClone(irregularComparisonOverviewPages(3));
    pages[1].id="irregular-comparison-overview-v4";
    pages[2].id="comparison-rules-overview-v4";
    pages[2].sections=[{heading:"🌟 These are the rule breakers!",comparisonCard:"breaker",paragraphs:[
      "Most comparison words follow a predictable pattern. But these familiar words like to do things their own way!"],
      comparisonFamilies:[["good","better","best"],["bad","worse","worst"]],
      afterParagraphs:["Simply adding -er or -est won’t work here. We learn their special forms as whole words.","Your mission: learn each trio together and become a rule-breaker expert!"]},
      ...pages[2].sections!.map((s,i)=>({...s,comparisonCard:(["rule1","rule2","rule3"] as const)[i]}))];
    return pages;
  }
  const previous=irregularComparisonOverviewPagesV2();
  if(version===2)return previous;
  return [previous[0],
    {id:"irregular-comparison-overview-v3",type:"teaching",centered:true,comparisonTeachingLayout:"overview",comparisonVersionsTable:true,title:"Irregular comparatives and superlatives",
      paragraphs:["Most adjectives form the comparative and superlative with -er / -est (fast → faster → fastest) or more / most (beautiful → more beautiful → most beautiful).",
        "A small group of common words does not follow these regular patterns. These are known as irregular comparatives and superlatives.",
        "These forms are extremely common, so they are worth learning as complete comparison families rather than trying to apply the normal comparative rules."],
      sections:[{heading:"Common irregular comparisons",paragraphs:[],comparisonFamilies:[["good","better","best"],["bad","worse","worst"],["far","farther / further","farthest / furthest"],["little","less","least"],["many / much","more","most"]],
        afterParagraphs:["Here, little means a small amount. Many and much also compare quantities; far and its forms here compare physical distance."]}]},
    {id:"comparison-rules-overview-v3",type:"teaching",centered:true,comparisonTeachingLayout:"rules",comparisonVersionsTable:true,title:"Comparative & Superlative rules",
      paragraphs:["To decide which form to use, there are certain rules that can help you."],
      sections:[
        {heading:"Rule 1: Short adjectives",paragraphs:["Most one-syllable adjectives, and some two-syllable adjectives, use -er for the comparative and -est for the superlative."],comparisonFamilies:[["small","smaller","smallest"],["fast","faster","fastest"],["clever","cleverer","cleverest"]]},
        {heading:"Rule 2: Longer adjectives",paragraphs:["Most adjectives with three or more syllables, and many two-syllable adjectives, use more and most."],comparisonFamilies:[["interesting","more interesting","most interesting"],["expensive","more expensive","most expensive"]]},
        {heading:"Rule 3: Spelling changes",paragraphs:["Some regular adjectives need a spelling change before the ending."],comparisonFamilies:[["nice","nicer","nicest"],["big","bigger","biggest"],["happy","happier","happiest"]],comparisonNotes:["Drop the final e.","For these one-syllable adjectives, double the final consonant after one vowel letter for a short vowel. Final w, x and y do not double.","Change consonant + y to i."]},
      ]},
  ];
}


export function withIrregularComparisonOverview(lesson: ComparativeLessonV1, version: 2 | 3 | 4 = 3): ComparativeLessonV1 {
  if (lesson.families.some(f => f.rule !== "irregular")) throw new Error("The irregular overview belongs to the irregular micro-skill.");
  return structuredClone({...lesson,teaching:{...lesson.teaching,comparisonOverviewVersion:version,pages:irregularComparisonOverviewPages(version)}});
}

/** Validate the frozen page shape; later authored copy must not rewrite issued lessons. */
export function validIrregularComparisonOverviewPages(value: unknown, version: 2 | 3 | 4 = 3): value is readonly TeachingPageConfig[] {
  if (!Array.isArray(value) || value.length !== 3) return false;
  const ids=["comparison",`irregular-comparison-overview-v${version}`,`comparison-rules-overview-v${version}`];
  return value.every((page,i)=>page && page.type==="teaching" && page.id===ids[i] && typeof page.title==="string" && page.title.trim()
    && Array.isArray(page.paragraphs) && page.paragraphs.every((p:unknown)=>typeof p==="string" && p.trim())
    && (page.paragraphs.length || Array.isArray(page.sections) && page.sections.length));
}
