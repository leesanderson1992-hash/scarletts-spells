import assert from "node:assert/strict";
import { wordLessonProgress } from "../lib/teaching-dictionary-manager/word-lesson-progress";
import type { MultiSenseCsvBundle } from "../lib/teaching-dictionary-manager/multi-sense-csv";
const bundle: MultiSenseCsvBundle = { wordId: "word", displayWord: "transport", sourceSenseReviewedAt: "reviewed",
  senseSet: { senses: [{ id: "carry", definition: "Carry from one place to another.", partOfSpeech: "verb", pronunciationId: "uk", dictationSentence: "We transport boxes.", dictationTargetTokenIndex: 1 }],
    pronunciations: [{ id: "uk", ipa: "/trænˈspɔːt/", spokenSyllableCount: 2, stressPattern: "unstressed-primary" }] },
  analyses: [{ senseId: "carry", parts: [{ id: "prefix", kind: "prefix", sourceText: "trans", surfaceText: "trans", gloss: "across", displayRange: { start: 0, end: 5 } },
    { id: "root", kind: "root", sourceText: "port", surfaceText: "port", gloss: "carry", displayRange: { start: 5, end: 9 } }],
    joins: [{ afterPartId: "prefix", beforePartId: "root", joinType: "none" }], transformations: [], wordSum: "trans + port → transport",
    familyKey: "port_base_family", componentPartId: "root", relationshipKind: "derived", requestedSkillKeys: [] }] };
const input = { skillKey: "D4_MOR_ROOTS_COMMON_LATIN_ROOTS", senseId: "carry", bundle,
  latinFamilies: [{ familyKey: "port_base_family", revision: 1, rootWordId: "port", rootSenseId: "root", root: "port", meaning: "carry", origin: "Latin", reviewStatus: "approved" }],
  excluded: false, assigned: true, boundSenseIds: ["carry"], activated: true, latinStatus: "already-live" as const };
const live = wordLessonProgress(input);assert.equal(live.status, "already-live");assert(live.steps.every(s=>s.ready));
const noSentence=structuredClone(input);noSentence.bundle.senseSet.senses[0].dictationSentence="We carry boxes.";
const partial=wordLessonProgress({...noSentence,latinStatus:"needs-attention"});assert(!partial.steps.find(s=>s.key==="dictation")!.ready);assert(partial.steps.find(s=>s.key==="family_tree")!.ready);
const wrongTarget=structuredClone(input);wrongTarget.bundle.senseSet.senses[0].dictationTargetTokenIndex=0;assert(!wordLessonProgress(wrongTarget).steps.find(s=>s.key==="sentence")!.ready);
const excluded=wordLessonProgress({...input,excluded:true,assigned:false});assert.equal(excluded.status,"excluded");assert(!excluded.steps.find(s=>s.key==="approval")!.ready);assert(!excluded.steps.find(s=>s.key==="publication")!.ready);
const governed=wordLessonProgress({...input,assigned:false,boundSenseIds:[]});assert(governed.steps.find(s=>s.key==="approval")!.ready);
const unchecked=wordLessonProgress({...input,skillKey:"D4_MOR_BASE_WORDS_IDENTIFY_BASE",route:undefined});assert(unchecked.steps.find(s=>s.key==="activation")!.pending);
const root=structuredClone(input);root.bundle.senseSet.senses[0].partOfSpeech="root";const support=wordLessonProgress(root);assert(support.supportOnly);assert.equal(support.status,"needs-attention");
const differentSense=wordLessonProgress({...input,senseId:"other",latinStatus:undefined});assert.equal(differentSense.status,"needs-attention");assert(!differentSense.steps.find(s=>s.key==="meaning")!.ready);
const badParts=structuredClone(input);badParts.bundle.analyses[0].parts[0].surfaceText="tran";assert(!wordLessonProgress(badParts).steps.find(s=>s.key==="parts")!.ready);
const pending=wordLessonProgress({...input,latinStatus:"ready-to-publish",publicationIssues:["Publish the reviewed family pool."]});assert.equal(pending.status,"ready-to-publish");assert(!pending.steps.find(s=>s.key==="publication")!.ready);
console.log("Word lesson progress: live, independent activity gates, sentence targets, exclusion, root support, meaning isolation, malformed parts and publication checks passed.");
