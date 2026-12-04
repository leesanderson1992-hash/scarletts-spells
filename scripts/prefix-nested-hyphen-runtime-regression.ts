import { dynamicPrefixRuntime } from "../lib/adle/morphology/dynamic-prefix-runtime";
import assert from "node:assert/strict";
import { joinedPartSurface, prefixTeachingBoundary } from "../lib/adle/morphology/part-surface";
import { compileDynamicPrefixWordLabDecision } from "../lib/adle/morphology/dynamic-prefix-compiler-rollout";
import { compileDynamicPrefixWordLabPayloadLegacy } from "../lib/adle/morphology/dynamic-prefix-legacy-compiler";
import { selectDynamicPrefixWordLab, type DynamicPrefixProfile, type DynamicPrefixWord } from "../lib/adle/morphology/dynamic-prefix-word-lab";
import { routeBlockers, emptyMetadata, emptyMorphology, type WordDraftPayload } from "../lib/teaching-dictionary-manager/contracts";

function makeWord(word: string, forms: string[], hyphen = false): DynamicPrefixWord {
  let offset = 0;
  const parts = forms.map((text, index) => {
    if (index && hyphen) offset++;
    const start = offset; offset += text.length;
    return { id: "part-" + index, kind: index === 0 || (word === "reconstruct" && index === 1) ? "prefix" : "root",
      sourceText: text, surfaceText: text, gloss: "Reviewed component meaning", displayRange: { start, end: offset } };
  });
  const joins = parts.slice(1).map((part, index) => ({ afterPartId: parts[index].id, beforePartId: part.id, joinType: hyphen ? "hyphen" as const : "none" as const }));
  const boundary = prefixTeachingBoundary(parts, joins, word, forms[0]); assert(boundary);
  assert.equal(joinedPartSurface(parts, joins), word);
  const sentence = "Please write " + word + ".";
  return { canonicalWordId: word, displayWord: word, audioText: sentence, baseWord: forms.at(-1)!, baseMeaning: "Reviewed root meaning",
    derivedMeaning: "Reviewed teaching meaning", effect: forms[0] === "pre" ? "before" : "again_back", prefixText: forms[0], prefixLabel: forms[0]+"-",
    parts: parts.map(p => ({ id:p.id, role:p.kind as "prefix"|"root", text:p.surfaceText, sourceText:p.sourceText, gloss:p.gloss, start:p.displayRange.start,end:p.displayRange.end })),
    joins, ...boundary, dictationSentence:sentence,dictationTargetTokenIndex:2,approvedTransfer:true };
}
for (const target of [makeWord("reconstruct",["re","con","struct"]), ...["elect","enter","escape","examine"].map(base=>makeWord("re-"+base,["re",base],true))]) {
 const words = [target,makeWord("preheat",["pre","heat"]),makeWord("rebuild",["re","build"]),makeWord("predict",["pre","dict"])];
 const profile: DynamicPrefixProfile = {microSkillKey:"D4_MOR_PREFIXES_RE_PRE",productionEnabled:true,
  meaningBins:[{id:"before",label:"Before",description:"before"},{id:"again_back",label:"Again or back",description:"again or back"}],
  wordsByCanonicalId:new Map(words.map(w=>[w.canonicalWordId,w])),transferCanonicalWordIds:words.map(w=>w.canonicalWordId),
  prefixChoices:[{text:"re",label:"re-",outcome:"again",meaning:"again or back",status:"target"},{text:"pre",label:"pre-",outcome:"before",meaning:"before",status:"valid_alternative"}],reflection:{promptKey:"reviewed",promptText:"What did the prefix change?"}};
 const selection=selectDynamicPrefixWordLab({profiles:[profile],learningItems:[{learningItemId:target.canonicalWordId,canonicalWordId:target.canonicalWordId,childId:"synthetic",microSkillKey:profile.microSkillKey,itemStatus:"pending",sourceKind:"verified_misspelling",sourceRef:"synthetic regression",sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:"2026-12-04",rowStatus:"active"}]});assert(selection);
 assert(compileDynamicPrefixWordLabPayloadLegacy(selection),target.displayWord+" legacy compile");
 const compiled=compileDynamicPrefixWordLabDecision(selection,{mode:"shared_authoritative"});assert(compiled.ok,JSON.stringify(compiled));
 assert(dynamicPrefixRuntime(compiled.payload), target.displayWord+" runtime adaptation");
 assert.deepEqual(compiled.payload.words.lesson[0].parts,target.parts,"All approved inner parts survive compilation");
 assert.deepEqual(compiled.payload.words.lesson[0].splitPoints,[2],"The lesson teaches the outer re- boundary");
 const parts=target.parts.map(p=>({id:p.id,kind:p.role,sourceText:p.sourceText,surfaceText:p.text,gloss:p.gloss,displayRange:{start:p.start,end:p.end}}));
 const payload={displayWord:target.displayWord,definition:target.derivedMeaning,dictationSentence:target.dictationSentence,dictationTargetTokenIndex:2,ageBand:"middle_primary",frequencyBand:"medium",complexityBand:"medium",metadata:{...emptyMetadata(),syllables:"3",phoneme_hint:"/test/",stress_pattern:"secondary-primary-unstressed",has_schwa:false,morphemes:"reviewed",morphology_notes:"reviewed"},canonicalMorphology:{...emptyMorphology(),analysisStatus:"approved",parts,joins:target.joins},skillKeys:[profile.microSkillKey],routeContents:[]} as WordDraftPayload;
 const route={routeId:"dynamic_prefix_word_lab",routeVersion:"v2",microSkillKey:profile.microSkillKey,wordMeaning:target.derivedMeaning,wordSum:"reviewed",content:{baseWord:target.baseWord,baseMeaning:target.baseMeaning,prefixVariant:"re",meaningBinKey:"again_back",choiceAudit:{},teachingSplitParts:parts,teachingSplitJoins:target.joins}};
 assert(!routeBlockers(route,payload).includes("Teaching parts must spell the word."),target.displayWord);
 const broken=target.joins.map(j=>({...j,beforePartId:"wrong"}));
 assert.equal(joinedPartSurface(parts,broken),null,"Invalid joins remain rejected");
 assert.equal(prefixTeachingBoundary(parts,broken,target.displayWord,"re"),null);
}
assert.equal(joinedPartSurface([{id:"a",text:"re"},{id:"b",text:"elect"}],[{afterPartId:"a",beforePartId:"b",joinType:"none"}]),"reelect");
console.log("PASS: nested prefixes retain canonical parts; four orthographic hyphens pass route and both compiler checks; invalid joins remain blocked.");
