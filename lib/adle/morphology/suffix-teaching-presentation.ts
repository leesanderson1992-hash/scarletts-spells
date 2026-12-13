import { frozenWordPartTexts } from "./frozen-word-part-texts";
import type { TeachingSoundKey } from "@/lib/adle/teaching-sounds";
import type { ResolvedMorphologyTeachingPages } from "./morphology-teaching-pages";
import type { MorphologyWordSnapshot } from "./payload";
import { agentBaseSpellingRule } from "./agent-activity-presentation";
import { agentSuffixChoiceCards, type SuffixChoiceCard } from "./suffix-choice-cards";

type Page = ResolvedMorphologyTeachingPages["pages"][number] & { titleSound?: TeachingSoundKey; sectionSounds?: Readonly<Record<string, TeachingSoundKey>>; suffixTeachingLayout?: "discovery" | "rules"; centered?: boolean; comparisonSuffix?: string; comparisonSuffixes?: readonly string[]; comparisonClueEndings?: readonly string[]; suffixCompact?: "discovery" | "rules";
  suffixChoiceCards?: readonly SuffixChoiceCard[]; suffixRulesStacked?: boolean; suffixColouredRules?: boolean; suffixFitAboveFold?: boolean; suffixDenseIntro?: boolean; suffixExplanationEmphasis?: readonly string[]; suffixMeaningHeading?: string; suffixWise?: boolean; suffixExampleGroups?: Array<{ heading: string; meaning: string; examples: Array<{ text: string; explanation: string }> }> };
type Presentation = Omit<ResolvedMorphologyTeachingPages, "pages"> & { pages: Page[] };
const labels: Readonly<Record<string, string>> = {
  D4_MOR_SUFFIXES_CIAN_PEOPLE: "-cian", D4_MOR_SUFFIXES_ION_NOUNS: "-ion", D4_MOR_SUFFIXES_AGENT_ER_OR_AR: "-er/-or/-ar", D4_MOR_SUFFIXES_ANT_ENT: "-ant/-ent", D4_MOR_SUFFIXES_ATION: "-ation", D4_MOR_SUFFIXES_ABLY_IBLY: "-ably/-ibly", D4_MOR_SUFFIXES_ABLE_IBLE: "-able/-ible", D4_MOR_SUFFIXES_OUS_IOUS_EOUS: "-ous/-ious/-eous", D4_MOR_SUFFIXES_LY_ALLY: "-ly/-ally", D4_MOR_SUFFIXES_ITY: "-ity", D4_MOR_SUFFIXES_AL: "-al", D4_MOR_SUFFIXES_MENT: "-ment", D4_MOR_SUFFIXES_FUL_LESS: "-ful and -less", D4_MOR_SUFFIXES_ADJECTIVE_Y: "-y",
};

/** Reflow frozen facts for display; never alter compiled teaching or assignments. */
export function suffixTeachingPresentation(skill: string, teaching: ResolvedMorphologyTeachingPages, words: readonly MorphologyWordSnapshot[] = []): Presentation {
  if (skill === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && words.some(word => word.meaningActivity)) {
    teaching = { ...teaching, meetWords: { words: teaching.meetWords.words.map(entry => {
      const word = words.find(word => word.canonicalWordId === entry.id);
      return word ? { ...entry, wordParts: frozenWordPartTexts(word) } : entry;
    }) } };
  }
  if (skill === "D4_MOR_SUFFIXES_NESS") return { ...teaching, pages: teaching.pages.map(page => ({ ...page,
    ...(page.id === "today-suffix" && page.title === "Discover the suffix -ness"
      ? { suffixTeachingLayout: "discovery" as const }
      : page.id === "spelling-rules" && page.sections?.some(section => section.comparison)
        ? { suffixTeachingLayout: "rules" as const } : {}),
  })) };
  if (skill === "D4_MOR_SUFFIXES_WISE") return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix" ? {
    ...page, suffixWise: true, suffixTeachingLayout: "discovery" as const, suffixCompact: "discovery" as const,
    suffixMeaningHeading: "Two meanings of -wise",
    paragraphs: page.paragraphs.filter(text => !text.startsWith("The suffix -wise means")),
    sections: page.sections,
    suffixExplanationEmphasis: ["suffix -wise", "base spelling", "hyphen", "sensible or showing good judgement"],
    suffixExampleGroups: [
      { heading: "Meaning 1", meaning: "In a particular way or direction", examples: page.examples.filter(example => !example.text.includes("money-wise") && !example.text.includes("time-wise")) },
      { heading: "Meaning 2", meaning: "When thinking about something", examples: page.examples.filter(example => example.text.includes("money-wise") || example.text.includes("time-wise")) },
    ], examples: [],
  } : page.id === "spelling-rules" ? {
    ...page, suffixWise: true, suffixTeachingLayout: "rules" as const, suffixCompact: "rules" as const,
    suffixColouredRules: true, suffixRulesStacked: true, comparisonSuffix: "wise",
    suffixExplanationEmphasis: ["keep the base spelling", "without a hyphen", "a hyphen", "with s", "remove, change or double"],
    sections: page.sections?.map(section => ({...section, paragraphs: section.paragraphs.flatMap(text => text.startsWith("Correct: ") && text.includes(" Incorrect: ")
      ? text.split(" Incorrect: ").map((part,index) => index ? "Incorrect: " + part : part) : [text])})),
  } : page) };
  const label = labels[skill];
  if (!label) return teaching;
  const discovery = teaching.pages.find(page => page.id === "today-suffix");
  if (!discovery) return teaching;
  const existingRules = teaching.pages.find(page => page.id === "spelling-rules");
  if (skill === "D4_MOR_SUFFIXES_ANT_ENT" && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 4) {
    const emphasis = ["noun (a naming word)", "adjective (a describing word)", "clear a sound", "clear e sound", "soft c", "soft g", "silent e"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true, suffixDenseIntro: true,
        suffixMeaningHeading: "What do -ant and -ent mean?", suffixExplanationEmphasis: emphasis }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixRulesStacked: true,
        comparisonSuffixes: ["ant", "ent"], comparisonClueEndings: ["ation", "ential"], suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => section.heading?.startsWith("Rule 1:") || section.heading?.startsWith("Rule 2:")
          ? { ...section, heading: section.heading.startsWith("Rule 1:") ? "Rule 1: a sound = -ant" : "Rule 2: e sound = -ent", comparison: section.comparison ? { ...section.comparison, columns: ["Word family clue", "New word"] } : undefined }
          : section.heading?.startsWith("Rule 3:") ? { ...section, comparison: section.comparison ? { ...section.comparison, columns: ["Spelling chunk", "New word"] } : undefined }
          : !section.heading && section.paragraphs[0] === "Ready for your challenges?" ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => { const word = words.find(word => word.canonicalWordId === entry.id);
        return word ? { ...entry, wordParts: frozenWordPartTexts(word) } : entry; }) } };
  }
  if (skill === "D4_MOR_SUFFIXES_CIAN_PEOPLE" && discovery.title === "Discover the suffix -cian"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 3) {
    const emphasis = ["a person who specialises in or works with", "nouns", "-cian names a person", "action, process, state or result", "add -ian", "c is already part", "Remove the final s", "-ician"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true, suffixFitAboveFold: true, suffixDenseIntro: true,
        titleSound: "shun", suffixMeaningHeading: "What does -cian mean?", suffixExplanationEmphasis: emphasis }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixRulesStacked: true, suffixColouredRules: true,
        comparisonSuffix: "cian", suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => { const word = words.find(word => word.canonicalWordId === entry.id);
        return word?.semanticBaseText ? { ...entry, wordParts: [word.semanticBaseText, word.parts.at(-1)?.sourceText ?? "ian"] } : entry; }) } };
  }
  if (skill === "D4_MOR_SUFFIXES_ION_NOUNS" && discovery.title === "Discover the suffix -ion"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 3) {
    const emphasis = ["action, process, state or result", "verb (an action word)", "noun (a naming word)", "-tion, -sion and -ssion", "/ʃən/", "/ʒən/", "most common", "final e", "final t with ss", "-d or -de", "Exceptions"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true, suffixFitAboveFold: true, suffixDenseIntro: true,
        titleSound: "shun", suffixMeaningHeading: "What does -ion mean?", suffixExplanationEmphasis: emphasis }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixRulesStacked: true, suffixColouredRules: true,
        comparisonSuffixes: ["ssion", "tion", "sion"], suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => { const word = words.find(word => word.canonicalWordId === entry.id);
        return word ? { ...entry, wordParts: frozenWordPartTexts(word) } : entry; }) } };
  }
  const agentRuleCount = existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length ?? 0;
  if (skill === "D4_MOR_SUFFIXES_AGENT_ER_OR_AR" && discovery.examples.length === 4
    && [4, 5, 7].includes(agentRuleCount)) {
    const emphasis = ["agent suffixes", "verb (an action word)", "noun (a naming word)", "-ate", "final e", "-ar", "vowel", "silent e", "one-syllable", "single short vowel", "single consonant", "consonant followed by y", "y to i"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true, suffixFitAboveFold: true, suffixDenseIntro: true,
        suffixMeaningHeading: "What do -er, -or and -ar mean?", suffixExplanationEmphasis: emphasis }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixRulesStacked: true, suffixColouredRules: true,
        suffixChoiceCards: agentRuleCount === 5 && page.sections?.[0]?.heading === "Rule 1: Choose -er, -or or -ar"
          ? agentSuffixChoiceCards(page.sections[0].comparison?.rows ?? []) : undefined,
        comparisonSuffixes: ["er", "or", "ar"], suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => agentRuleCount === 4 && section.heading?.startsWith("Rule 4:") && section.comparison
          ? { ...section, comparison: { columns: ["Spelling rule", "Base word", "New word"], rows: section.comparison.rows.map(([base, word]) => {
            const ending = ["er", "or", "ar"].find(ending => word.endsWith(ending));
            return [ending ? agentBaseSpellingRule(base, word.slice(0, -ending.length), ending) : "Check the reviewed spelling.", base, word];
          }) } }
          : !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => { const word = words.find(word => word.canonicalWordId === entry.id);
        return word?.semanticBaseText ? { ...entry, wordParts: [word.semanticBaseText, word.affixText ?? ""] } : entry; }) } };
  }
  if (skill === "D4_MOR_SUFFIXES_ATION" && discovery.title === "Discover the suffix -ation"
    && discovery.examples.length === 4 && [3, 4].includes(existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length ?? 0)) {
    const emphasis = ["action, process or result", "verb (an action word)", "noun (a naming word)", "silent e", "replace -ate with -ation", "suffix -ion", "unusual spelling changes"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "What does -ation mean?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true, suffixDenseIntro: true }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixRulesStacked: true, comparisonSuffix: "ation", suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word?.semanticBaseText ? { ...entry, wordParts: [word.semanticBaseText, word.parts.at(-1)?.sourceText ?? "ation"] } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_ABLY_IBLY" && discovery.title === "Discover the endings -ably and -ibly"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 2) {
    const emphasis = ["two suffixes", "able to be", "in a particular way", "adjective (a describing word)", "adverb", "replace the final e with a y", "adjective first"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "How are these endings made?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true, suffixDenseIntro: true }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixRulesStacked: true, suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word?.semanticBaseText ? { ...entry, wordParts: [word.semanticBaseText, "ly"] } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_ABLE_IBLE" && discovery.title === "Discover the suffixes -able and -ible"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 5) {
    const emphasis = ["can be", "able to be", "adjectives (describing words)", "base word", "root", "clue", "not a guaranteed rule", "cannot stand alone", "word family", "silent e", "consonant followed by y", "change to i", "soft sound"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "What do -able and -ible mean?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true, suffixDenseIntro: true }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixRulesStacked: true, suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        if (!word) return entry;
        return { ...entry, wordParts: frozenWordPartTexts(word) };
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && discovery.title === "Discover the suffix -ous"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 5) {
    const emphasis = ["full of", "having the qualities of", "noun (a naming word)", "adjective (a describing word)", "-ous, -ious and -eous", "do not need to change", "silent e", "remove it", "Keep the final e", "soft sound of g", "change the y to an i", "unusual spelling changes", "no clear base word"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        titleSound: "ous", suffixMeaningHeading: "What does -ous mean?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true, suffixDenseIntro: true }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixExplanationEmphasis: emphasis, sectionSounds: { "Rule 3: Keep the e after a soft g": "soft_g" },
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word ? { ...entry, wordParts: word.meaningActivity ? frozenWordPartTexts(word) : word.parts.map(part => part.sourceText) } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_LY_ALLY" && discovery.title === "Discover the suffix -ly"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 5) {
    const emphasis = ["in a particular way", "in a particular manner", "adjective (a describing word)", "adverb", "do not need to change", "two or more syllables", "consonant followed by y", "change the y to an i", "-le", "replace the final e with y", "-ic", "-ally", "silent e", "Exceptions", "Exception"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "What does -ly mean?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true, suffixDenseIntro: true }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word?.semanticBaseText ? { ...entry, wordParts: [word.semanticBaseText, word.affixText ?? "ly"] } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_ITY" && discovery.title === "Discover the suffix -ity"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 3) {
    const emphasis = ["the state or quality of being", "being", "adjective (a describing word)", "noun (a naming word)", "begins with a vowel", "do not need to change", "silent e", "remove the e", "-able", "-ible", "-ability", "-ibility"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "What does -ity mean?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word?.semanticBaseText ? { ...entry, wordParts: [word.semanticBaseText, "ity"] } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_AL" && discovery.title === "Discover the suffix -al"
    && discovery.examples.length === 4 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 2) {
    const emphasis = ["to do with", "connected to", "noun (a naming word)", "adjective (a describing word)", "begins with a vowel", "do not need to change", "silent e", "remove the e"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "What does -al mean?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", suffixExplanationEmphasis: emphasis,
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word ? { ...entry, wordParts: word.parts.map(part => part.sourceText) } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_FUL_LESS" && discovery.title === "Discover the suffixes -ful and -less"
    && discovery.examples.length === 6 && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 3) {
    const groups = ["ful", "less"].map(suffix => ({ heading: `-${suffix}`,
      meaning: discovery.paragraphs.find(paragraph => paragraph.startsWith(`-${suffix}: `))?.slice(suffix.length + 3) ?? "",
      examples: discovery.examples.filter(example => example.text.match(/ \+ (ful|less) → /u)?.[1] === suffix) }));
    if (groups.some(group => !group.meaning || group.examples.length !== 3)) return teaching;
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "What do these suffixes mean?", paragraphs: page.paragraphs.slice(0, 1), examples: [], suffixExampleGroups: groups }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules", comparisonSuffixes: ["ful", "less"],
        sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word ? { ...entry, wordParts: word.parts.map(part => part.sourceText) } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_MENT" && discovery.title === "Discover the suffix -ment" && existingRules?.sections) {
    const comparison = discovery.sections?.find(section => section.comparison)?.comparison;
    const compact = comparison?.rows.length === 4 && existingRules.sections.filter(section => section.heading?.startsWith("Rule ")).length === 3;
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", centered: true, comparisonSuffix: "ment",
        ...(compact ? { suffixCompact: "discovery" as const,
          examples: comparison.rows.map(([base, word, meaning]) => ({ text: `${base} + ment → ${word}`, explanation: meaning })),
          sections: page.sections?.filter(section => !section.comparison) } : {}) }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", comparisonSuffix: "ment",
        ...(compact ? { suffixCompact: "rules" as const,
          sections: page.sections?.map((section, index) => index < 2 && section.comparison
            ? { ...section, comparison: { columns: section.comparison.columns.slice(0, 2),
              rows: section.comparison.rows.map(row => row.slice(0, 2)) } } : section) } : {}) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word ? { ...entry, wordParts: word.parts.map(part => part.sourceText) } : entry;
      }) },
    };
  }
  if (skill === "D4_MOR_SUFFIXES_ADJECTIVE_Y" && discovery.title === "Discover the suffix -y"
    && [4, 6].includes(discovery.examples.length) && existingRules?.sections?.filter(section => section.heading?.startsWith("Rule ")).length === 3) {
    const emphasis = ["full of", "covered with", "having the qualities of", "containing", "like ice", "noun (a naming word)",
      "adjective (a describing word)", "-y acts like a vowel suffix", "no spelling change", "one-syllable", "single short vowel",
      "single consonant", "double the final consonant", "w, x or y", "silent e", "remove the e", "Just add", "Double the consonant", "Drop the e"];
    return { ...teaching, pages: teaching.pages.map(page => page.id === "today-suffix"
      ? { ...page, suffixTeachingLayout: "discovery", suffixCompact: "discovery", centered: true,
        suffixMeaningHeading: "What does -y mean?", suffixExplanationEmphasis: emphasis, suffixFitAboveFold: true,
        examples: page.examples.filter(example => / → (cloudy|dusty|muddy|icy)$/u.test(example.text)) }
      : page.id === "spelling-rules" ? { ...page, suffixTeachingLayout: "rules", suffixCompact: "rules",
        suffixExplanationEmphasis: emphasis, sections: page.sections?.map(section => !section.heading && section.paragraphs[0] === "Ready for your challenges?"
          ? { ...section, heading: section.paragraphs[0], paragraphs: section.paragraphs.slice(1) } : section) } : page),
      meetWords: { words: teaching.meetWords.words.map(entry => {
        const word = words.find(word => word.canonicalWordId === entry.id);
        return word ? { ...entry, wordParts: word.parts.map(part => part.sourceText) } : entry;
      }) },
    };
  }
  let rules: Page;
  if (skill === "D4_MOR_SUFFIXES_ADJECTIVE_Y") {
    if (!existingRules || existingRules.paragraphs.length !== 4 || existingRules.examples.length !== 9) return teaching;
    const headings = ["Rule 1: Just add -y", "Rule 2: Double the final consonant", "Rule 3: Drop the silent e"];
    const groups = [["cloudy", "windy", "dusty"], ["sunny", "muddy", "foggy"], ["icy", "smoky", "shiny"]];
    const sums = existingRules.examples.map(example => example.text.match(/^(.*?) \+ (.*?) → (.*?)$/));
    if (sums.some(sum => !sum) || groups.flat().some(word => !sums.some(sum => sum?.[3] === word))) return teaching;
    rules = { ...existingRules, paragraphs: [], examples: [], suffixTeachingLayout: "rules",
      sections: [...headings.map((heading, index) => ({ heading, paragraphs: [existingRules.paragraphs[index]],
        comparison: { columns: ["Base word", "New word"] as [string, string],
          rows: groups[index].map(word => { const sum = sums.find(sum => sum?.[3] === word)!; return [sum[1], sum[3]] as [string, string]; }) },
      })), { heading: "Ready for your challenges?", paragraphs: [existingRules.paragraphs[3]] }],
    };
  } else {
    if (existingRules || discovery.paragraphs.length !== 3) return teaching;
    const headings = skill === "D4_MOR_SUFFIXES_MENT"
      ? ["Rule 1: Spell -ment", "Rule 2: Check the word family"]
      : ["Rule 1: Choose the ending", "Rule 2: Spell -ful and -less"];
    rules = { id: "spelling-rules", type: "teaching", eyebrow: "Learn", title: "Learn the spelling rules",
      paragraphs: [], examples: [], suffixTeachingLayout: "rules",
      sections: headings.map((heading, index) => ({ heading, paragraphs: [discovery.paragraphs[index + 1]] })),
    };
  }
  return { ...teaching, pages: teaching.pages.flatMap(page => {
    if (page.id === "spelling-rules") return [rules];
    if (page.id !== "today-suffix") return [page];
    const styled: Page = { ...page, title: `Discover the suffix${skill === "D4_MOR_SUFFIXES_FUL_LESS" ? "es" : ""} ${label}`,
      paragraphs: existingRules ? page.paragraphs : page.paragraphs.slice(0, 1), suffixTeachingLayout: "discovery" };
    return existingRules ? [styled] : [styled, rules];
  }) };
}
