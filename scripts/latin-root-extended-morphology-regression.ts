import assert from "node:assert/strict";
import { prepareCanonicalLatinRootLesson, latinRootWordBlocker, validateCanonicalLatinRootLesson, type CanonicalLatinRootFamily, type CanonicalLatinRootWord } from "../lib/adle/morphology/latin-root-canonical";
import { latinRootTreeBuildModel } from "../lib/adle/morphology/latin-root-tree-build";
import { orderedBuildTargetIsCorrect } from "../components/adle/activities/shared/ordered-build-engine";
import { initialLatinRootProgress, latinRootTreesComplete } from "../lib/adle/morphology/latin-root-progress";
import type { LearningItemFact } from "../lib/adle/learning-items";

const uuid=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const family:CanonicalLatinRootFamily={familyKey:"synthetic-un",revision:1,rootWordId:uuid(90),rootSenseId:"root",root:"un",meaning:"One",origin:"Latin",reviewStatus:"approved"};
let id=0;
function word(spelling:string,parts:[string,string,string,string][],changes:CanonicalLatinRootWord["transformations"]=[],root="un"):CanonicalLatinRootWord {
  const values=parts.map(([kind,sourceText,surfaceText,gloss],index)=>({id:`part-${index}`,kind,sourceText,surfaceText,gloss}));
  return {canonicalWordId:uuid(++id),spelling,familyKey:family.familyKey,senseId:"meaning",definition:`Reviewed meaning of ${spelling}.`,partOfSpeech:"noun",ipa:"/test/",sentence:`I wrote ${spelling} today.`,targetTokenIndex:2,reviewStatus:"approved_for_first_exposure",reviewedAt:"2026-11-28T00:00:00.000Z",morphologyId:uuid(100+id),componentPartId:values.find(p=>p.sourceText===root)!.id,wordSum:values.map(p=>p.sourceText).join(" + ")+" → "+spelling,parts:values,joins:values.slice(1).map((p,i)=>({afterPartId:values[i].id,beforePartId:p.id,joinType:"none"})),transformations:changes};
}
const one:[string,string,string,string]=["root","un","un","one"],link:[string,string,string,string]=["connector","i","i","linking vowel; no separate meaning"];
const words=[
 word("unicorn",[one,link,["root","corn","corn","horn"]]),
 word("unicycle",[one,link,["root","cycle","cycle","wheel"]]),
 word("universe",[one,link,["root","verse","verse","turn"]]),
 word("universal",[one,link,["root","verse","vers","turn"],["suffix","al","al","relating to"]],[{type:"drop_final_e",sourcePartId:"part-2",sourceText:"verse",surfaceText:"vers",explanation:"Drop final e before al."}]),
 word("unicellular",[one,link,["base","cell","cell","smallest living unit"],["suffix","ular","ular","relating to"]]),
 word("unification",[one,["suffix","ify","ific","make"],["suffix","ation","ation","act or process"]],[{type:"other_reviewed_change",sourcePartId:"part-1",sourceText:"ify",surfaceText:"ific",explanation:"The reviewed ify ending appears as ific before ation."}]),
];
for(const w of words)assert.equal(latinRootWordBlocker(w,family),null,w.spelling);
const target:LearningItemFact={learningItemId:uuid(80),childId:uuid(70),canonicalWordId:words[0].canonicalWordId,microSkillKey:"D4_MOR_ROOTS_COMMON_LATIN_ROOTS",itemStatus:"pending",sourceKind:"verified_misspelling",sourceRef:"synthetic:morphology",sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:"2026-11-28",rowStatus:"active"};
const ready=prepareCanonicalLatinRootLesson({childId:target.childId,assignmentKey:"extended-structures",families:[family],words,learningItems:[target],allowedFamilyKeys:new Set([family.familyKey])});
assert.equal(ready.status,"ready");if(ready.status!=="ready")throw Error("Expected a complete lesson");assert(validateCanonicalLatinRootLesson(ready.lesson));
const f=ready.lesson.content.families[0],model=latinRootTreeBuildModel(f);
assert(model.pieces.some(p=>p.text==="corn"&&p.meaning==="horn"));
assert(model.pieces.some(p=>p.text==="cell"&&p.role==="base"));
assert(model.pieces.some(p=>p.text==="i"&&p.role==="connector"));
assert(model.pieces.some(p=>p.text==="verse"));assert(!model.pieces.some(p=>p.text==="vers"));
assert.equal(f.words.find(w=>w.word==="universal")!.parts.find(p=>p.sourceText==="verse")!.meaning,"turn");
assert(!model.pieces.some(p=>p.text==="un"));
for(const t of model.targets)assert(orderedBuildTargetIsCorrect(t,t.expectedPieceIds));
const progress=initialLatinRootProgress(ready.lesson.content);progress.familyProgress[f.id]={placements:Object.fromEntries(model.targets.map(t=>[t.id,[...t.expectedPieceIds]])),completedTargetIds:model.targets.map(t=>t.id)};
assert(latinRootTreesComplete(progress,ready.lesson.content));
const noSecondRoot=structuredClone(progress);const unicorn=f.words.find(w=>w.word==="unicorn")!;noSecondRoot.familyProgress[f.id].placements[unicorn.id].pop();assert(!latinRootTreesComplete(noSecondRoot,ready.lesson.content));
const changed=words.find(w=>w.spelling==="universal")!;
assert.equal(latinRootWordBlocker({...changed,transformations:[]},family),"reviewed_spelling_change_invalid");
assert.equal(latinRootWordBlocker({...changed,transformations:[{...(changed.transformations[0] as object),sourcePartId:"unknown"}]},family),"reviewed_spelling_change_invalid");
assert.equal(latinRootWordBlocker({...changed,transformations:[{...(changed.transformations[0] as object),explanation:"",type:"other_reviewed_change"}]},family),"reviewed_spelling_change_invalid");
assert.equal(latinRootWordBlocker({...words[0],componentPartId:"part-2"},family),"reviewed_root_component_mismatch");
const tampered=structuredClone(ready.lesson);tampered.content.families[0].words.find(w=>w.word==="universal")!.transformations=[];assert(!validateCanonicalLatinRootLesson(tampered));
const poseFamily={...family,familyKey:"pose",root:"pose",meaning:"Put, place"};
const composer=word("composer",[["prefix","com","com","together"],["root","pose","pos","put"],["suffix","er","er","person who"]],[{type:"drop_final_e",sourcePartId:"part-1",sourceText:"pose",surfaceText:"pos",explanation:"Drop final e before er."}],"pose");
assert.equal(latinRootWordBlocker(composer,poseFamily),null,"The main root may have a reviewed spelling change.");
console.log("PASS: reviewed changes, connectors, multiple roots, root+base, exact main-root identity, independent meanings, underlying tile bank, durable complete builds and malformed-change rejection.");
