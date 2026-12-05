import assert from "node:assert/strict";
import { publishReadyBaseWords } from "../lib/teaching-dictionary-manager/base-word-bulk-publication";
const id = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const a=id(1), b=id(2), c=id(3), d=id(4);
let reads=0, saves=0;
const active = new Set<string>();
const rows = [
  {id:a,note:"Ready",choices:[{id:"one"}]},
  {id:b,note:"Choose",choices:[{id:"first"},{id:"second"}]},
  {id:c,note:"Base approval is missing",choices:[]},
];
const ports = {
  load: async () => { reads++; return { current:[...active].map(canonicalWordId=>({canonicalWordId})),rows }; },
  save: async (choices:{wordId:string;senseId:string}[]) => {
    saves++; assert.deepEqual(choices,[{wordId:a,senseId:"one"},{wordId:b,senseId:"second"}]);
    choices.forEach(choice=>active.add(choice.wordId)); return {ok:true,blocked:[]};
  },
};
assert((await publishReadyBaseWords(Array.from({length:26},(_,n)=>({wordId:id(n+1),senseId:"one"})),ports)).error);
assert((await publishReadyBaseWords([{wordId:a,senseId:"one"},{wordId:a,senseId:"one"}],ports)).error);
assert.equal(reads,0);assert.equal(saves,0);
const published=await publishReadyBaseWords([
  {wordId:a,senseId:""},{wordId:b,senseId:"second"},{wordId:c,senseId:"one"},{wordId:d,senseId:"one"},
],ports);
assert.deepEqual(published.publishedWordIds,[a,b]);assert.deepEqual(published.blocked.map(row=>row.id),[c,d]);
assert.equal(published.blocked[0].reason,"Base approval is missing");assert.equal(saves,1);
const retry=await publishReadyBaseWords([{wordId:a,senseId:"old"},{wordId:b,senseId:"second"}],ports);
assert.deepEqual(retry.alreadyActiveWordIds,[a,b]);assert.equal(saves,1,"Retry must not approve facts or repeat the native publication");
active.clear();
const ambiguous=await publishReadyBaseWords([{wordId:b,senseId:""}],ports);
assert.equal(ambiguous.blocked.length,1);assert.equal(saves,1);
const stale=await publishReadyBaseWords([{wordId:a,senseId:"removed"}],ports);
assert.equal(stale.blocked.length,1);assert.equal(saves,1);
let partialActive=false;
const partial=await publishReadyBaseWords([{wordId:a,senseId:"one"},{wordId:b,senseId:"second"}],{
  load:async()=>({current:partialActive?[{canonicalWordId:a}]:[],rows}),
  save:async()=>{partialActive=true;return {ok:false,blocked:[{id:b,reason:"The word was deassigned while publishing."}]};},
});
assert.deepEqual(partial.publishedWordIds,[a]);assert.equal(partial.blocked[0].id,b);
let lost=false, nativeCalls=0;
const lostPorts={
  load:async()=>{if(lost)throw Error("response lost");return {current:[...active].map(canonicalWordId=>({canonicalWordId})),rows};},
  save:async()=>{nativeCalls++;active.add(a);lost=true;return {ok:true,blocked:[]};},
};
await assert.rejects(publishReadyBaseWords([{wordId:a,senseId:"one"}],lostPorts),/response lost/);
lost=false;
const resumed=await publishReadyBaseWords([{wordId:a,senseId:"one"}],lostPorts);
assert.deepEqual(resumed.alreadyActiveWordIds,[a]);assert.equal(nativeCalls,1);
let attempts=0;active.clear();
const transientPorts={load:ports.load,save:async()=>{attempts++;if(attempts===1)return{ok:false,error:"Connection interrupted",blocked:[]};active.add(a);return{ok:true,blocked:[]};}};
const transient=await publishReadyBaseWords([{wordId:a,senseId:"one"}],transientPorts);
assert(transient.error,"A transient native failure must preserve the client selection for Resume");
const recovered=await publishReadyBaseWords([{wordId:a,senseId:"one"}],transientPorts);
assert.deepEqual(recovered.publishedWordIds,[a]);
console.log("Base bulk publication: bounded selection, ambiguity, changed/unready words, partial failure and lost-response retry passed.");
