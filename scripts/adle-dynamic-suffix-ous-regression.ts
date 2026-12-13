/* Reviewed fixture objects are deliberately asserted at runtime. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileDynamicAffixWordLabPayload, validateDynamicAffixWordLabPayload } from "../lib/adle/morphology/affix-word-lab";
import { assertDynamicAffixSharedParity } from "./lib/adle-shared-affix-parity-fixtures";
import { loadReviewedAffixPackageFixture } from "./lib/adle-reviewed-affix-package-fixture";
const pkg=JSON.parse(readFileSync("docs/implementation/seed-data/teaching-dictionary/candidates/2026-07-28-dynamic-suffix-ous/reviewed-staging-package.json","utf8"));
const rule="-ous turns a naming word into a describing word meaning “full of” or “having.”";
assert.equal(pkg.profile.introContent.meaningStatement,rule); assert.equal(JSON.stringify(pkg).split(rule).length-1,1);
assert.deepEqual(pkg.words.map((w:any)=>w.word),["dangerous","poisonous","famous","mysterious"]); assert.equal(pkg.profile.includeMeaningSort,false);
assert.deepEqual(pkg.words.map((w:any)=>w.teaching.parts.map((p:any)=>p.surfaceText).join("|")),["danger|ous","poison|ous","fam|ous","mysteri|ous"]);
assert.match(pkg.words[2].trueMorphology.notes,/drop the final e/); assert.match(pkg.words[3].trueMorphology.notes,/change y to i/);
assert(pkg.profile.introContent.spellingRules.some((x:string)=>x.includes("courage keeps its final e")));
for(const word of pkg.words){assert.equal(word.teaching.parts.map((p:any)=>p.surfaceText).join(""),word.word);assert.equal(word.dictation.audioText,word.dictation.sentence);assert(word.trueMorphology.provenance);}
const fixture = loadReviewedAffixPackageFixture("docs/implementation/seed-data/teaching-dictionary/candidates/2026-07-28-dynamic-suffix-ous/reviewed-staging-package.json");
const payload = compileDynamicAffixWordLabPayload(fixture.selection);
assert(payload && validateDynamicAffixWordLabPayload(payload));
assertDynamicAffixSharedParity(fixture.selection, payload, "OUS reviewed fixture");
console.log("Dynamic suffix -ous package regression passed.");

// The spelling ending can include a stem letter while canonical -ous stays intact.
import { ousSpellingEnding } from "../lib/adle/morphology/ous-activity-presentation";
import { suffixTeachingPattern } from "../lib/adle/morphology/suffix-teaching-pattern";
const canonical = [["ob","prefix"],["vi","root"],["ous","suffix"]].map(([text,kind],i,all)=>{const start=all.slice(0,i).reduce((n,p)=>n+p[0].length,0);return{id:String(i),kind,sourceText:text,surfaceText:text,gloss:"reviewed",displayRange:{start,end:start+text.length}};});
const pattern = suffixTeachingPattern({skill:"D4_MOR_SUFFIXES_OUS_IOUS_EOUS",word:"obvious",partOfSpeech:"adjective",parts:canonical as any});
assert(pattern);
const spellingWord = {...payload!.words.lesson[0],displayWord:"obvious",semanticBaseText:"vi",teachingBaseText:"obv",affixText:pattern.form,affixPosition:"after",parts:pattern.parts.map(p=>({id:p.id,role:p.kind,text:p.surfaceText,sourceText:p.sourceText,gloss:p.gloss,start:p.displayRange.start,end:p.displayRange.end}))} as any;
assert.equal(ousSpellingEnding(spellingWord)?.ending,"ious");
assert.equal(ousSpellingEnding({...spellingWord,affixText:"ment"}),null);
assert.equal(canonical.at(-1)!.sourceText,"ous");
console.log("PASS: prefixed roots retain canonical -ous while spelling activities use -ious.");
