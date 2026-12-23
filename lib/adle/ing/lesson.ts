import {yToIEdTeachingPages} from "./y-to-i-ed-teaching";
import {doublingEdTeachingPages} from "@/lib/adle/ing/doubling-ed-teaching";
import {dropEEdTeachingPages} from "./drop-e-ed-teaching";
import {regularEdTeachingPages} from "./regular-ed-teaching";
import { regularIngTeachingPages, type RegularIngTeachingV2 } from "./regular-teaching";
import { dropEIngTeachingPages, ieToYIngTeachingPages, sharedIngIntroduction } from "./shared-teaching";
import { doublingIngTeachingPages, type DoublingIngTeachingV1 } from "./doubling-teaching";
import { ingDoublingExplanation } from "./doubling";
import { validTeachingPageCount } from "../teaching-page-policy";
import { selectableLearningItems, type LearningItemFact } from "../learning-items";
import { COMPARATIVE_REFLECTION_PROMPT } from "../inflection/content";
import { semanticJson } from "../inflection/semantic-json";
import { ED_Y_TO_I_SKILL, ED_DOUBLING_SKILL, ED_DROP_E_SKILL, isEdEndingSkill, ED_REGULAR_SKILL, wordEnding, ENDING_MICRO_SKILLS, ING_ROUTE_KEY, ING_RULE_FOR_SKILL, ingStem, ingWordBlockers, type IngDictionaryWordV1, type IngLessonV1, type IngMicroSkill, type IngRule, type IngSelectionResult } from "./contracts";

export const ING_RULE_COPY: Record<IngRule, { title: string; explanation: string; example: string }> = {
  y_to_i: { title: "Change y to i", explanation: "When the complete base ends in a consonant followed by y, change y to i and add -ed.", example: "copy → copi + ed → copied" },
  regular: { title: "Keep the base word", explanation: "These verbs keep every letter. Add -ing to the end.", example: "jump + ing = jumping" },
  drop_e: { title: "Drop the final e", explanation: "When this verb ends in a silent e, drop the e before adding -ing.", example: "make → mak + ing = making" },
  double_final_consonant: { title: "Double the final consonant", explanation: "There are two times we double before adding -ing: after a short vowel in a short CVC word, or at the end of a longer word when its final syllable is stressed.", example: "hop → hopping · admit → admitting" },
  ie_to_y: { title: "Change ie to y", explanation: "When this verb ends in ie, change ie to y, then add -ing.", example: "lie → ly + ing = lying" },
};

/** Queue priority is the existing ADLE selectable order. Unselected demand stays queued. */
export function selectIngWords(childId: string, microSkillKey: IngMicroSkill, pool: readonly IngDictionaryWordV1[], learningItems: readonly LearningItemFact[], fixture = false, maxTargets: 4 | 6 = 6): IngSelectionResult {
  if (!ENDING_MICRO_SKILLS.includes(microSkillKey)) return { ok: false, blockers: ["unsupported_micro_skill"] };
  const queue = selectableLearningItems(learningItems).filter(item => item.childId === childId && item.microSkillKey === microSkillKey && item.sourceKind !== "stretch_selection");
  if (!queue.length) return { ok: false, blockers: ["no_pending_learning_word"] };
  const approved = pool.filter(word => word.microSkillKey === microSkillKey && ingWordBlockers(word, fixture).length === 0);
  if (new Set(approved.map(word => word.canonicalWordId)).size !== approved.length || new Set(approved.map(word => word.word)).size !== approved.length) return { ok: false, blockers: ["approved_word_pool_not_distinct"] };
  const byId = new Map(approved.map(word => [word.canonicalWordId, word]));
  const selectedQueue = queue.slice(0, maxTargets);
  if (selectedQueue.some(item => !byId.has(item.canonicalWordId))) return { ok: false, blockers: ["queued_word_content_missing"] };
  if (new Set(selectedQueue.map(item => item.canonicalWordId)).size !== selectedQueue.length) return { ok: false, blockers: ["duplicate_queued_word"] };
  const selectedIds = new Set(selectedQueue.map(item => item.canonicalWordId));
  const fill = approved.filter(word => !selectedIds.has(word.canonicalWordId)).sort((a, b) => a.word.localeCompare(b.word, "en-GB") || a.canonicalWordId.localeCompare(b.canonicalWordId)).slice(0, 6 - selectedQueue.length);
  if (selectedQueue.length + fill.length !== 6) return { ok: false, blockers: ["six_approved_words_required"] };
  const words = [...selectedQueue.map(item => ({ ...byId.get(item.canonicalWordId)!, learningItemId: item.learningItemId })), ...fill.map(word => ({ ...word, learningItemId: null }))];
  return { ok: true, words, queuedTargets: selectedQueue.map(item => ({ canonicalWordId: item.canonicalWordId, learningItemId: item.learningItemId })), deferredLearningItemIds: queue.slice(maxTargets).map(item => item.learningItemId) };
}

export function compileIngLesson(selection: Extract<IngSelectionResult, { ok: true }>, assignmentKey: string, authority: IngLessonV1["authority"] = "reviewed_content", regularTeaching?: RegularIngTeachingV2, teachingPagesVersion?: 3, ieToYTeachingVersion?: 1, doublingTeaching?: DoublingIngTeachingV1, sixWordPracticeVersion?: 1 | 2, yToIQuestionVersion?: 1): IngLessonV1 {
  if (!assignmentKey || selection.words.length !== 6 || !selection.queuedTargets.length) throw new Error("ing_lesson_selection_invalid");
  const microSkillKey = selection.words[0].microSkillKey;
  const rule = ING_RULE_FOR_SKILL[microSkillKey];
  const canonical = selection.words.every(word=>word.facts&&word.baseFacts);
  if (selection.words.some(word => word.microSkillKey !== microSkillKey || ingWordBlockers(word, authority === "dev_fixture").length)) throw new Error("ing_lesson_content_invalid");
  const teaching: IngLessonV1["teaching"] = {
    pages: [
      { id: "why-ing", type: "teaching", title: "Why do we add -ing to words?", paragraphs: ["A verb is an action word, like jump or play. Add -ing to talk about an action happening now or continuing at a particular time.", "We often use an -ing word after am, is, are, was or were. Was and were can describe an action that was happening in the past."], callout: "I am jumping. She is reading. They are playing.", sections: [{ tone: "gold", heading: "Notice the helper word", paragraphs: ["‘I jumping’ is missing am. ‘I jump’ can be correct, but it does not say I am jumping right now."] }] },
      rule === "double_final_consonant"
        ? { id: "ing-rule", type: "teaching", title: "When do we double the final consonant?", paragraphs: ["There are two spelling patterns for doubling before -ing. Look at both before you build the new word."], sections: [
          { tone: "gold", heading: "Doubling rule 1 — short CVC words", paragraphs: ["When a short word ends consonant + vowel + consonant, double its final consonant before adding -ing."], examples: [{ text: "hop → hopping" }, { text: "run → running" }] },
          { tone: "gold", heading: "Doubling rule 2 — stressed final syllables", paragraphs: ["In a longer word, double the final consonant before adding -ing when the final syllable is stressed."], examples: [{ text: "admit → admitting" }, { text: "forget → forgetting" }] },
        ] }
        : { id: "ing-rule", type: "teaching", title: ING_RULE_COPY[rule].title, paragraphs: [ING_RULE_COPY[rule].explanation], callout: ING_RULE_COPY[rule].example, examples: selection.words.slice(0, 3).map(word => ({ text: `${word.base} → ${word.word}`, explanation: word.meaning })) },
    ],
    meetWords: { title: "Today's six words", introduction: "Read each action word and its base verb.", words: selection.words.map(word => ({ id: word.canonicalWordId, word: word.word, label: `from ${word.base}`, detail: word.facts?.meaning??word.meaning,
      ...(word.facts?{wordParts:word.facts.parts.map(p=>p.sourceText),wordPartMeanings:word.facts.parts.map(p=>p.gloss),audioSelection:{senseId:word.facts.senseId,ipa:word.facts.pronunciation.ipa}}:{}) })) },
  };
  if(canonical){teaching.pages=[{...teaching.pages[0],paragraphs:["Verbs can describe actions or states. Adding -ing makes the -ing form of a verb.","Helper words such as am, is, are, was and were can show that an action is continuing. An -ing form does not tell us the time on its own."],callout:selection.words.slice(0,3).map(w=>w.facts!.dictationSentence).join(" "),sections:[]},
    {...teaching.pages[1],examples:selection.words.slice(0,3).map(w=>({text:`${w.base} → ${w.word}`,explanation:w.facts!.meaning}))}];}
  if (regularTeaching) { if (!canonical || rule !== "regular") throw Error("regular_ing_teaching_requires_canonical_regular_words"); teaching.pages = regularIngTeachingPages(regularTeaching); }
  if (teachingPagesVersion === 3) {
    teaching.pages = rule === "drop_e" ? dropEIngTeachingPages() : rule === "ie_to_y" && ieToYTeachingVersion === 1 ? ieToYIngTeachingPages() : [sharedIngIntroduction(), ...teaching.pages.slice(1)];
    if (rule === "drop_e") teaching.pageCountPolicy = "four_reading_pages_v1";
  }
  if(doublingTeaching){if(!canonical||rule!=="double_final_consonant"||teachingPagesVersion!==3)throw Error("doubling_teaching_requires_canonical_facts");teaching.pages=doublingIngTeachingPages(doublingTeaching);}
  if (isEdEndingSkill(microSkillKey)) { teachingPagesVersion=3; teaching.pages=microSkillKey===ED_Y_TO_I_SKILL?yToIEdTeachingPages():microSkillKey===ED_DOUBLING_SKILL?doublingEdTeachingPages():microSkillKey===ED_DROP_E_SKILL?dropEEdTeachingPages():regularEdTeachingPages(); teaching.pageCountPolicy=undefined; teaching.meetWords.introduction="Read each word and its complete base."; }
  return JSON.parse(JSON.stringify({ schemaVersion: 1, ...(yToIQuestionVersion ? {yToIQuestionVersion} : {}), ...(sixWordPracticeVersion ? {sixWordPracticeVersion} : {}), ...(doublingTeaching?{doublingTeaching}:{}), ...(ieToYTeachingVersion ? {ieToYTeachingVersion} : {}), ...(teachingPagesVersion ? { teachingPagesVersion } : {}), ...(regularTeaching ? {regularTeaching} : {}), ...(canonical?{canonicalFactsVersion:1}:{}),routeKey: ING_ROUTE_KEY, assignmentKey, authority, microSkillKey, rule, words: selection.words, queuedTargets: selection.queuedTargets, deferredLearningItemIds: selection.deferredLearningItemIds, teaching, reflectionPrompt: COMPARATIVE_REFLECTION_PROMPT })) as IngLessonV1;
}

export function validateIngLesson(value: unknown, fixture = false): value is IngLessonV1 {
  if (!value || typeof value !== "object") return false;
  const lesson = value as IngLessonV1;
  try {
    if (lesson.sixWordPracticeVersion !== undefined && !((lesson.sixWordPracticeVersion === 1 && lesson.microSkillKey === ED_DROP_E_SKILL && lesson.queuedTargets.length <= 4) || (lesson.sixWordPracticeVersion === 2 && (lesson.microSkillKey === ED_DOUBLING_SKILL || lesson.microSkillKey === ED_Y_TO_I_SKILL)))) return false;
    if(lesson.yToIQuestionVersion!==undefined && (lesson.yToIQuestionVersion!==1 || lesson.microSkillKey!==ED_Y_TO_I_SKILL || !lesson.canonicalFactsVersion))return false;
    if (lesson.teachingPagesVersion !== undefined && lesson.teachingPagesVersion !== 3) return false;
    if(lesson.ieToYTeachingVersion!==undefined && (lesson.ieToYTeachingVersion!==1 || lesson.rule!=="ie_to_y" || lesson.teachingPagesVersion!==3))return false;
    if (lesson.schemaVersion !== 1 || lesson.routeKey !== ING_ROUTE_KEY || !lesson.assignmentKey || !ENDING_MICRO_SKILLS.includes(lesson.microSkillKey)
      || lesson.rule !== ING_RULE_FOR_SKILL[lesson.microSkillKey] || !["reviewed_content", ...(fixture ? ["dev_fixture"] : [])].includes(lesson.authority)
      || !Array.isArray(lesson.words) || lesson.words.length !== 6 || new Set(lesson.words.map(w => w.canonicalWordId)).size !== 6 || new Set(lesson.words.map(w => w.word)).size !== 6
      || lesson.words.some(w => w.microSkillKey !== lesson.microSkillKey || ingWordBlockers(w, lesson.authority === "dev_fixture").length)
      || !Array.isArray(lesson.queuedTargets) || lesson.queuedTargets.length < 1 || lesson.queuedTargets.length > 6
      || new Set(lesson.queuedTargets.map(t => t.canonicalWordId)).size !== lesson.queuedTargets.length
      || lesson.queuedTargets.some(t => !t.learningItemId || !lesson.words.some(w => w.canonicalWordId === t.canonicalWordId && w.learningItemId === t.learningItemId))
      || lesson.words.some(w => (w.learningItemId !== null) !== lesson.queuedTargets.some(t => t.canonicalWordId === w.canonicalWordId && t.learningItemId === w.learningItemId))
      || !Array.isArray(lesson.deferredLearningItemIds) || !lesson.teaching || lesson.teaching.pages.length !== (isEdEndingSkill(lesson.microSkillKey) ? 3 : lesson.teachingPagesVersion === 3 && lesson.rule === "drop_e" ? 4 : lesson.regularTeaching || lesson.ieToYTeachingVersion === 1 || lesson.doublingTeaching ? 3 : 2) || lesson.teaching.pages[0]?.id !== (isEdEndingSkill(lesson.microSkillKey)?"why-ed":"why-ing") || lesson.teaching.pages[1]?.id !== "ing-rule" || lesson.teaching.meetWords.words.length !== 6
      || !lesson.reflectionPrompt?.trim()) return false;
    if (!validTeachingPageCount(lesson.teaching.pages.length, lesson.teaching.pageCountPolicy)) return false;
    const selected = { ok: true as const, words: lesson.words, queuedTargets: lesson.queuedTargets, deferredLearningItemIds: lesson.deferredLearningItemIds };
    const expected = compileIngLesson(selected, lesson.assignmentKey, lesson.authority, lesson.regularTeaching, lesson.teachingPagesVersion, lesson.ieToYTeachingVersion, lesson.doublingTeaching, lesson.sixWordPracticeVersion, lesson.yToIQuestionVersion);
    return semanticJson(lesson.teaching.meetWords) === semanticJson(expected.teaching.meetWords)
      && lesson.teaching.pages.every(page => !!page.title?.trim())
      && semanticJson({ ...expected, teaching: lesson.teaching, reflectionPrompt: lesson.reflectionPrompt }) === semanticJson(lesson);
  } catch { return false; }
}

export function ingTransformation(word: IngLessonV1["words"][number]) {
  const rule = ING_RULE_FOR_SKILL[word.microSkillKey];
  return { base: word.base, stem: ingStem(word.base, rule), ending: wordEnding(word.microSkillKey), result: word.word, explanation: ingRuleExplanation(word), ...(word.baseFacts?{baseFacts:word.baseFacts}:{}) };
}

export function ingRuleExplanation(word: IngDictionaryWordV1) {
  if(word.microSkillKey===ED_Y_TO_I_SKILL)return "Change the final y to i in the complete base, then add -ed.";
  if(word.microSkillKey===ED_DOUBLING_SKILL)return ingDoublingExplanation(word.base,word.doublingPattern).replaceAll("-ing","-ed");
  if(word.microSkillKey===ED_DROP_E_SKILL)return "Remove the final e from the complete base, then add -ed.";
  if(word.microSkillKey===ED_REGULAR_SKILL)return "Keep the complete base word unchanged and add -ed.";
  return word.facts&&word.microSkillKey==="D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT"
    ? ingDoublingExplanation(word.base,word.doublingPattern) : ING_RULE_COPY[ING_RULE_FOR_SKILL[word.microSkillKey]].explanation;
}
