import assert from "node:assert/strict";
import { evaluateLessonCandidate } from "../lib/teaching-dictionary-manager/lesson-candidate";
import { canonicalWordSum, type CanonicalPart } from "../lib/teaching-dictionary-manager/canonical-morphology";
import { resolveSeparatedHyphenatedReadingIntroductionV2 } from "../lib/adle/morphology/compound-word-reading-release-v2";
import { compoundLessonParts } from "../lib/teaching-dictionary-manager/compound-lesson-parts";

for (const [word, components, joinType, skill] of [
  ["bedroom", ["bed", "room"], "none", "D4_MOR_COMPOUND_WORDS_CLOSED_COMPOUNDS"],
  ["ice cream", ["ice", "cream"], "space", "D4_MOR_COMPOUND_WORDS_SEPARATED_HYPHENATED"],
  ["part-time", ["part", "time"], "hyphen", "D4_MOR_COMPOUND_WORDS_SEPARATED_HYPHENATED"],
] as const) {
  let start = 0;
  const parts: CanonicalPart[] = components.map((text, index) => {
    if (index && joinType !== "none") start++;
    const offset = start; start += text.length;
    return { id: `part-${index}`, kind: "base", sourceText: text, surfaceText: text, gloss: `Reviewed meaning of ${text}`, displayRange: { start: offset, end: start } };
  });
  const joins = [{ afterPartId: parts[0].id, beforePartId: parts[1].id, joinType }];
  const input = {
    wordId: "00000000-0000-4000-8000-000000000001", displayWord: word, skillKey: skill, senseId: "meaning",
    senseSet: { pronunciations: [{ id: "spoken", ipa: "/test/", spokenSyllableCount: 1, stressPattern: "primary" }],
      senses: [{ id: "meaning", definition: `Reviewed meaning of ${word}`, partOfSpeech: "noun", pronunciationId: "spoken", dictationSentence: `We discussed ${word}.`, dictationTargetTokenIndex: 2 }] },
    morphology: { parts, joins, wordSum: canonicalWordSum(parts, word), analysisStatus: "approved", reviewStatus: "approved_for_first_exposure" },
    familyLinks: [{ sense_id: "meaning", component_part_id: parts[0].id, family_key: "reviewed-family", relationship_kind: "derived" }],
  };
  assert.equal(evaluateLessonCandidate(input).status, "ready", word);
  assert.equal(evaluateLessonCandidate({ ...input, familyLinks: [] }).status, "needs_facts", `${word}: family required`);
  assert.notEqual(evaluateLessonCandidate({ ...input, morphology: { ...input.morphology, joins: [{ ...joins[0], joinType: joinType === "none" ? "space" : "none" }] } }).status, "ready", `${word}: wrong join blocked`);
  assert.equal(evaluateLessonCandidate({ ...input, skillKey: skill.endsWith("CLOSED_COMPOUNDS")
    ? "D4_MOR_COMPOUND_WORDS_SEPARATED_HYPHENATED" : "D4_MOR_COMPOUND_WORDS_CLOSED_COMPOUNDS" }).status, "not_match", `${word}: correct lesson only`);
}
assert.equal(resolveSeparatedHyphenatedReadingIntroductionV2({ schemaVersion: 1,
  microSkillKey: "D4_MOR_COMPOUND_WORDS_SEPARATED_HYPHENATED", childFriendlyExplanation: "Historical teaching", ruleExplanation: "Join the components." }), null);
const parts: CanonicalPart[] = [
  {id:"shoe",kind:"base",sourceText:"shoe",surfaceText:"shoe",gloss:"Something worn on a foot.",displayRange:{start:0,end:4}},
  {id:"lace",kind:"base",sourceText:"lace",surfaceText:"lace",gloss:"A cord used to fasten a shoe.",displayRange:{start:4,end:8}},
  {id:"plural",kind:"suffix",sourceText:"s",surfaceText:"s",gloss:"More than one.",displayRange:{start:8,end:9}},
];
const joins = [{afterPartId:"shoe",beforePartId:"lace",joinType:"none" as const},{afterPartId:"lace",beforePartId:"plural",joinType:"none" as const}];
const before = JSON.stringify(parts);
assert.deepEqual(compoundLessonParts(parts,joins,"noun"),{
  components:[{id:"shoe",sourceText:"shoe",surfaceText:"shoe",gloss:parts[0].gloss},{id:"lace",sourceText:"lace",surfaceText:"laces",gloss:parts[1].gloss}],joins:["none"],
});
assert.equal(JSON.stringify(parts),before,"canonical plural suffix is preserved");
assert.equal(compoundLessonParts(parts,joins,"verb"),null,"a present-tense verb ending is not a noun plural");
assert.equal(compoundLessonParts(parts.map((p,i)=>i===2?{...p,sourceText:"ness",surfaceText:"ness"}:p),joins,"noun"),null,"derivational suffixes stay excluded");
assert.equal(compoundLessonParts(parts,[joins[0],{...joins[1],joinType:"hyphen"}],"noun"),null,"plural ending cannot be separated");
assert.equal(compoundLessonParts(parts.slice(1),joins.slice(1),"noun"),null,"a single base with a suffix is not a compound");
assert.equal(compoundLessonParts(parts.map((p,i)=>i===0?{...p,kind:"root"}:p),joins,"noun"),null,"bound roots stay excluded");
const pluralInput={wordId:"00000000-0000-4000-8000-000000000001",displayWord:"shoelaces",skillKey:"D4_MOR_COMPOUND_WORDS_CLOSED_COMPOUNDS",senseId:"meaning",senseSet:{pronunciations:[{id:"spoken",ipa:"/ˈʃuːleɪsɪz/",spokenSyllableCount:3,stressPattern:"primary-unstressed-unstressed"}],senses:[{id:"meaning",definition:"Strings used to fasten shoes.",partOfSpeech:"noun",pronunciationId:"spoken",dictationSentence:"I tied my shoelaces tightly.",dictationTargetTokenIndex:3}]},morphology:{parts,joins,wordSum:canonicalWordSum(parts,"shoelaces"),analysisStatus:"approved",reviewStatus:"approved_for_first_exposure"},familyLinks:[{sense_id:"meaning",component_part_id:"shoe",family_key:"shoe",relationship_kind:"derived"}]};
assert.equal(evaluateLessonCandidate(pluralInput).status,"ready","regular plural compound can qualify");
assert.equal(evaluateLessonCandidate({...pluralInput,familyLinks:[]}).status,"needs_facts","plural compound still needs its teaching family");
for (const [word, stem, visible, final, boundary, pos] of [
  ["living room", "live", "liv", "room", "space", "noun"],
  ["mouth-watering", "water", "water", "mouth", "hyphen", "adjective"],
] as const) {
  const base={id:"stem",kind:"base",sourceText:stem,surfaceText:visible,gloss:`Reviewed ${stem}`};
  const ing={id:"ing",kind:"suffix",sourceText:"ing",surfaceText:"ing",gloss:"Reviewed -ing"};
  const other={id:"other",kind:"base",sourceText:final,surfaceText:final,gloss:`Reviewed ${final}`};
  const p=word==="living room"?[base,ing,other]:[other,base,ing];
  const j=p.slice(1).map((part,i)=>({afterPartId:p[i].id,beforePartId:part.id,joinType:part===ing?"none":boundary}));
  const snapshot=JSON.stringify(p);
  const projection=compoundLessonParts(p,j,pos);
  assert(projection,word);
  assert.deepEqual(projection.components.map(c=>c.surfaceText),word==="living room"?["living","room"]:["mouth","watering"]);
  assert.deepEqual(projection.joins,[boundary]);
  assert.equal(JSON.stringify(p),snapshot,"projection preserves the approved morphology");
  assert.equal(compoundLessonParts(p,j.map(join=>join.beforePartId==="ing"?{...join,joinType:"space"}:join),pos),null,"suffix cannot be separated");
  assert.equal(compoundLessonParts(p.map(part=>part.id==="stem"?{...part,surfaceText:"wrong"}:part),j,pos),null,"arbitrary stem changes fail closed");
}
console.log("PASS: closed, open and hyphenated compounds, family requirement, wrong joins, lesson matching and historical teaching fallback");
