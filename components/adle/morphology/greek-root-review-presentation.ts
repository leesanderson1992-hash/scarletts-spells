import type { GreekRootReviewContent } from "@/components/adle/morphology/greek-root-review-content";
import type { LatinRootLessonFamily } from "@/lib/adle/morphology/latin-root-lesson";
import type { LatinRootPartRole } from "@/lib/adle/morphology/latin-root-morphology";
import type { TeachingPagesConfig } from "@/components/adle/first-impression/teaching-pages";

export const PHASES = ["Oracle", "Tree", "Javelin", "Discus", "Forge", "Archery", "Trial"];
export const TITLES = ["The Oracle’s Prophecy", "Athena’s Sacred Olive Tree", "Javelin Throw", "Discus Throw", "Hephaestus’s Forge", "Apollo’s Archery", "The Trial of Olympus"];
export const CUES = ["Explore roots and meanings", "Build a word. Grow a branch.", "Throw the javelin to sever the root", "Connect words and meanings", "Choose blocks. Strike the hammer!", "Aim, then shoot the correct spelling", "Remember, write and reflect"];
export function reviewPresentation(content: GreekRootReviewContent) {
  const WORDS = content.words;
const FAMILIES: LatinRootLessonFamily[] = content.families.map(family => ({
  id: family.id, root: family.root, meaning: family.meaning, origin: "Greek",
  words: WORDS.filter(word => word.familyId === family.id).map(word => ({
    id: word.id, word: word.word, meaning: word.definition, sentence: word.sentence,
    familyRootPartId: word.targetFamilyComponent.partId, wordSum: word.wordSum,
    parts: (word.treeParts??word.parts).map(part => ({ id: part.id, text: part.surfaceText, sourceText: part.sourceText, meaning: part.gloss, role: part.kind as LatinRootPartRole })),
  })),
}));
const TEACHING: TeachingPagesConfig = {
  pages: [
    { id: "greek-oracle-welcome", type: "teaching", eyebrow: "The Oracle’s Prophecy", title: "Discover the roots of words", paragraphs: ["Join ADIE in ancient Greece. Explore meaningful word parts that help us understand and spell English words today.", "BIO means life. GEO means Earth. These roots connect the words in our two families."], examples: [{ text: "bio + log + y → biology", explanation: "Life + study/science + a noun-forming suffix: the study of living things." }, { text: "geo + therm + al → geothermal", explanation: "Earth + heat + relating to: connected with heat from inside Earth." }] },
    { id: "greek-oracle-parts", type: "teaching", title: "Read each meaningful part", paragraphs: ["A word can have more than one root. Roots bring meanings; suffixes help form the whole word.", "Read the parts in order. Then read the whole-word meaning."], baseWordFeature: { kind: "maths_table", columns: ["Word parts", "Whole word", "Meaning"], rows: WORDS.map(word => [word.parts.map(part => part.surfaceText).join(" + "), word.word, word.definition]) } },
  ], meetWords: { words: WORDS.map(word => ({ id: word.id, word: word.word, wordParts: word.parts.map(part => part.surfaceText), wordPartMeanings: word.parts.map(part => part.gloss), detail: word.definition })) },
};

  const fixedPilot=WORDS.map(w=>w.word).join('|')==='biology|biography|geography|geology|geothermal' && content.families.map(f=>f.root).join('|')==='bio|geo';
  if(!fixedPilot){
    const welcome=TEACHING.pages[0];
    if(welcome.type==='teaching'){
      welcome.paragraphs=["Join ADIE in ancient Greece. Explore meaningful word parts that help us understand and spell English words today.",content.families.map(f=>`${f.root.toUpperCase()} means ${f.meaning}.`).join(' ')];
      welcome.examples=WORDS.slice(0,2).map(w=>({text:w.wordSum,explanation:w.definition}));
    }
  }
  return { WORDS, FAMILIES, TEACHING };
}

