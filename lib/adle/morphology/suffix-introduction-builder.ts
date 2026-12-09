import type { DynamicAffixProfile, DynamicAffixWord } from "./affix-word-lab";
import { suffixCurriculumDefinition, SUFFIX_CURRICULUM_VERSION } from "./suffix-curriculum";
import { canonicalAtionActivityMeaning } from "./ation-activity-presentation";
import { SUFFIX_TEACHING_EXAMPLES, SUFFIX_TEACHING_REFERENCES } from "./suffix-teaching-examples";

/** Teaching pages never determine exercise-word eligibility. Published pool
 * examples may supply facts; absent examples use the approved lesson copy. */
export function buildSuffixCurriculumIntroduction(profileKey: string, words: ReadonlyMap<string, DynamicAffixWord>): DynamicAffixProfile["introduction"] | undefined {
  const curriculum = suffixCurriculumDefinition(profileKey);
    const canonicalExample = (word: DynamicAffixWord) => ({ source: "published_dictionary" as const, affix: word.affixVariant, base: word.semanticBaseText,
      word: word.displayWord, meaning: word.derivedMeaning,
      ...(profileKey === "D4_MOR_SUFFIXES_ATION" ? { teachingNote: canonicalAtionActivityMeaning(word)?.replace(/^The action of /u, "The act of ") } : {}),
      ...(profileKey === "D4_MOR_SUFFIXES_ABLY_IBLY" ? { adjective: word.semanticBaseText,
        base: word.trueMorphology.parts.slice(0, -2).map(part => part.sourceText).join("") } : {}),
      wordSum: (profileKey === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? [word.semanticBaseText, word.trueMorphology.parts.at(-1)?.sourceText ?? "ian"] : profileKey === "D4_MOR_SUFFIXES_ION_NOUNS" ? [word.semanticBaseText, "ion"] : profileKey === "D4_MOR_SUFFIXES_LY_ALLY" ? [word.semanticBaseText, word.affixVariant] : word.trueMorphology.parts.map(part => part.sourceText)).join(" + ") + " → " + word.displayWord });
    const namedExamples = (names: readonly string[]) => names.flatMap(name => {
      const word = [...words.values()].find(word => word.displayWord === name);
      const note = curriculum && "exampleTeachingNotes" in curriculum
        ? (curriculum.exampleTeachingNotes as Record<string, string>)[name] : undefined;
      const ablyParts = word?.trueMorphology.parts;
      const completeAblyChain = ablyParts && ablyParts.length >= 3 && ablyParts.at(-1)?.role === "suffix"
        && ablyParts.at(-1)?.sourceText === "ly" && ablyParts.at(-2)?.role === "suffix"
        && ["able", "ible"].includes(ablyParts.at(-2)?.sourceText ?? "")
        && word!.semanticBaseText.endsWith(ablyParts.at(-2)!.sourceText)
        && word!.displayWord === word!.semanticBaseText.slice(0, -1) + "y";
      const poolExample = word && profileKey !== "D4_MOR_SUFFIXES_ANT_ENT" && (profileKey !== "D4_MOR_SUFFIXES_ABLY_IBLY" || completeAblyChain) ? canonicalExample(word) : undefined;
      const teachingExamples = SUFFIX_TEACHING_EXAMPLES[profileKey] ?? [];
      const example = poolExample ?? teachingExamples.find(example => example.word === name);
      return example ? [{ ...example, ...(note ? { teachingNote: profileKey === "D4_MOR_SUFFIXES_ANT_ENT" ? `${curriculum && "introductionWordClasses" in curriculum && (curriculum.introductionWordClasses as Record<string, string>)[name] === "noun" ? "Noun" : "Adjective"}: ${note}` : note } : {}) }] : [];
    });
    const spellingReferences = SUFFIX_TEACHING_REFERENCES[profileKey];
    const antEntClue = (word: string) => {
      const target = [...words.values()].find(target => target.displayWord === word);
      const base = SUFFIX_TEACHING_EXAMPLES[profileKey]?.find(example => example.word === word)?.base ?? target?.semanticBaseText;
      return spellingReferences?.find(ref => ref.baseText === base);
    };
    const referenceWords = spellingReferences?.map(reference => reference.displayWord).join(" and ");
    const curriculumIntro = curriculum ? {
      title: curriculum.goal, paragraphs: [curriculum.goal, ...("introductionParagraphs" in curriculum ? curriculum.introductionParagraphs : [])], spellingRules: [...curriculum.rules],
      curriculumVersion: SUFFIX_CURRICULUM_VERSION, meaningStatement: curriculum.goal,
      ...("discoveryTitle" in curriculum ? { discoveryTitle: curriculum.discoveryTitle, discoveryClosing: [...curriculum.discoveryClosing] } : {}),
      ...("discoveryMeaningFocus" in curriculum ? { discoveryMeaningFocus: curriculum.discoveryMeaningFocus } : {}),
      ...("ruleGroups" in curriculum ? { ruleGroups: curriculum.ruleGroups.map(group => ({ heading: group.heading,
        paragraphs: [...group.paragraphs], examples: profileKey === "D4_MOR_SUFFIXES_ANT_ENT" && group.heading.startsWith("Rule 3:")
          ? (spellingReferences ?? []).filter(ref => ["innocent", "intelligent", "frequent"].includes(ref.displayWord)).map(ref => ({ source: "approved_lesson_example" as const, affix: "ent", base: ref.displayWord.slice(0, -3), word: ref.displayWord, meaning: ref.definition }))
          : profileKey === "D4_MOR_SUFFIXES_ANT_ENT" && /Rule [12]:/.test(group.heading)
            ? namedExamples(group.words).flatMap(example => { const clue = antEntClue(example.word); return clue ? [{ ...example, base: clue.displayWord }] : []; })
            : namedExamples(group.words), afterParagraphs: group.afterParagraphs.map(paragraph => paragraph.replace("{spellingReferences}", referenceWords ?? "")) })),
        ruleClosing: [...curriculum.ruleClosing] } : {}),
      ...("ruleExampleWords" in curriculum ? { ruleExamples: namedExamples(curriculum.ruleExampleWords) } : {}),
      examples: "introductionExampleWords" in curriculum ? namedExamples(curriculum.introductionExampleWords) : [...new Set([...words.values()].map(word => word.affixVariant))].map(form => {
        const word = [...words.values()].find(word => word.affixVariant === form)!;
        return { affix: form, base: word.semanticBaseText, word: word.displayWord, meaning: word.derivedMeaning,
          wordSum: (profileKey === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? [word.semanticBaseText, word.trueMorphology.parts.at(-1)?.sourceText ?? "ian"] : profileKey === "D4_MOR_SUFFIXES_ION_NOUNS" ? [word.semanticBaseText, "ion"] : profileKey === "D4_MOR_SUFFIXES_LY_ALLY" ? [word.semanticBaseText, word.affixVariant] : word.trueMorphology.parts.map(part => part.sourceText)).join(" + ") + " → " + word.displayWord };
      }),
    } : undefined;
  return curriculumIntro;
}
