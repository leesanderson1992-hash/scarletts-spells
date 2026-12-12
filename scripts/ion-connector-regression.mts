import assert from "node:assert/strict";
import type { CanonicalPart } from "../lib/teaching-dictionary-manager/canonical-morphology";
import { ionFormationEligible, ionConnectorBaseSpelling } from "../lib/adle/morphology/ion-formation";
import { suffixTeachingPattern } from "../lib/adle/morphology/suffix-teaching-pattern";
const part=(id:string,kind:CanonicalPart["kind"],sourceText:string,surfaceText=sourceText,start=0):CanonicalPart=>({id,kind,sourceText,surfaceText,gloss:kind==="connector"?"spelling connector; no standalone meaning":"reviewed meaning",displayRange:{start,end:start+surfaceText.length}});
const skill="D4_MOR_SUFFIXES_ION_NOUNS";
const addition=[part("base","base","add"),part("link","connector","i","i",3),part("suffix","suffix","tion","tion",4)];
const competition=[part("base","base","compete","compet"),part("link","connector","i","i",6),part("suffix","suffix","tion","tion",7)];
for(const [word,parts,base]of [["addition",addition,"add"],["competition",competition,"compete"]]as const){
 assert(ionFormationEligible(word,parts),word+" must accept the reviewed i + tion analysis");
 assert.equal(ionConnectorBaseSpelling(parts),base,"the complete verb must exclude the structural connector");
 const p=suffixTeachingPattern({skill,word,partOfSpeech:"noun",parts});assert(p);assert.equal(p.form,"tion");
 assert.equal(parts.map(p=>p.surfaceText).join(""),word);
 assert.equal(p.parts.map(p=>p.surfaceText).join(""),word);
}
const action=[part("base","base","act"),part("suffix","suffix","ion","ion",3)];
assert(ionFormationEligible("action",action));assert.equal(ionConnectorBaseSpelling(action),undefined);
assert(!ionFormationEligible("addition",[part("base","base","addi"),part("suffix","suffix","tion","tion",4)]),"ending letters alone must not approve an unrelated analysis");
assert(!ionFormationEligible("addition",[part("base","base","add"),part("i","suffix","i","i",3),part("suffix","suffix","tion","tion",4)]));
assert(!ionFormationEligible("addition",addition.map(p=>p.kind==="connector"?{...p,surfaceText:"e"}:p)));
assert(!ionFormationEligible("information",[part("base","base","inform"),part("suffix","suffix","ation","ation",6)]));
assert(!ionFormationEligible("information",[part("base","base","informat"),part("suffix","suffix","ion","ion",8)]));
assert(ionFormationEligible("celebration",[part("base","base","celebrate","celebrat"),part("suffix","suffix","ion","ion",8)]));
const internal=[part("root","root","phot"),part("inside","connector","o","o",4),part("root2","root","graph","graph",5),part("link","connector","i","i",10),part("suffix","suffix","tion","tion",11)];
assert.equal(ionConnectorBaseSpelling(internal),"photograph","internal combining vowels must be preserved");
const al=[part("base","base","music"),part("suffix","suffix","al","al",5)];assert.equal(ionConnectorBaseSpelling(al),undefined);
console.log("PASS: canonical i + tion eligibility, complete teaching verbs, preserved inner connectors and -ation exclusions");
