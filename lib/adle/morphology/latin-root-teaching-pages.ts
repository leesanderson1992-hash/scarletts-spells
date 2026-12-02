import type { TeachingPagesConfig } from "@/components/adle/first-impression/teaching-pages";
import type { LatinRootLessonContent } from "./latin-root-lesson";

export const LATIN_ROOT_SPELL_INTRO_SOURCES = [
  "https://www.open.edu/openlearn/history-the-arts/classical-studies/how-does-jk-rowling-use-latin-and-other-classical-languages-harry-potter",
  "https://www.harrypotter.com/features/the-etymology-of-harry-potter-spells",
] as const;

/** Reading copy used by the six-slide interactive introduction. */
export function latinRootTeachingPages(content: LatinRootLessonContent, language: "Latin"|"Greek" = content.families[0]?.origin.startsWith("Greek")?"Greek":"Latin"): TeachingPagesConfig {
  if(language==="Greek")return {pages:[
    {id:"greek-root-welcome",type:"teaching",title:"Discover Greek roots",paragraphs:["Many English words contain meaningful parts that come from Greek. Recognising a root can help you understand and spell related words."]},
    {id:"greek-root-meaning",type:"teaching",title:"A root carries meaning",paragraphs:["A bound root is a meaningful word part. It usually needs another part to make a whole English word. Its family shares that root and its meaning."]},
    {id:"greek-root-parts",type:"teaching",title:"Build a word from its parts",paragraphs:["Look for the root. Prefixes go before it and suffixes go after it. Some words have more than one root."]},
    {id:"greek-root-connectors",type:"teaching",title:"Joining the parts",paragraphs:["A linking vowel can join word parts. It has no separate meaning. Use each word’s reviewed parts and any spelling change to see how the whole word is formed."]},
    {id:"greek-root-sums",type:"teaching",title:"Read your word sums",paragraphs:["Read the root meaning, then the other parts. Put their meanings together and compare them with the meaning of the whole word."]},
    {id:"greek-root-ready",type:"teaching",title:"Grow your Greek word family",paragraphs:["Use your word parts and their meanings to build the family tree. Keep the root in mind as you practise spelling each word."]},
  ],meetWords:{words:content.families.flatMap(f=>f.words.filter(w=>w.target).map(w=>({id:w.id,word:w.word,detail:w.meaning})))}};
  return {
    pages: [
      {
        id: "latin-root-welcome", type: "teaching", eyebrow: "What is a root word? · Slide 1",
        title: "Welcome to Advanced Spellcraft! 🪄",
        paragraphs: [
          "Did you know that many magical spells in stories are inspired by an ancient language called Latin?",
          "Latin was spoken by the Ancient Romans over 2,000 years ago, but its magic lives on today!",
          "It’s hidden inside thousands of English words, including words you’ve already used in your writing!",
        ],
        highlightFocusWords: ["Latin", "English"],
      },
      {
        id: "latin-root-meaning", type: "teaching", eyebrow: "What is a root word? · Slide 2",
        title: "What is a Latin root word?",
        paragraphs: [
          "A Latin root is a meaningful part of a word that comes from the ancient Latin language.",
          "Think of it as a secret magical ingredient that carries meaning wherever it goes. One root can appear in many different words!",
        ],

      },
    ],
    // The interactive introduction supplies its own spell slides and activity navigation.
    meetWords: { words: content.families.flatMap(group => group.words.filter(word => word.target).map(word => ({ id: word.id, word: word.word, detail: word.meaning }))) },
  };
}
