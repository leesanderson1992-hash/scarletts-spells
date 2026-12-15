import assert from "node:assert/strict";
import { resolve } from "node:path";
import { loadTsModule } from "./review-work-vm-loader";
import { adleReviewWorkCacheTag } from "../lib/adle/review-work/cache-tag";

async function run() {
  const values = new Map<string,unknown>();
  const tags = new Map<string,string[]>();
  let reads=0;
  const module = loadTsModule<{ loadOwnedChildAdleReviewSummaries:(parent:string,child:string)=>Promise<Array<{parent:string;child:string;read:number}>> }>(resolve("lib/adle/review-work/cached-summaries.ts"),{
    stubModules:{
      "server-only":{},
      "next/cache":{unstable_cache:(read:()=>Promise<unknown>,keyParts:string[],options:{revalidate:number;tags:string[]})=>async()=>{
        assert.equal(options.revalidate,300);
        const key=JSON.stringify(keyParts);
        if(!values.has(key)){values.set(key,await read());tags.set(key,options.tags);}
        return values.get(key);
      }},
      "../../supabase/service-role":{createServiceRoleClient:()=>({})},
      "./read-model":{loadAdleReviewWorkSummaries:async({parentUserId,childId}:{parentUserId:string;childId:string})=>[{parent:parentUserId,child:childId,read:++reads}]},
    },
  });
  const first=await module.loadOwnedChildAdleReviewSummaries("parent-a","child-a");
  assert.equal((await module.loadOwnedChildAdleReviewSummaries("parent-a","child-a"))[0].read,first[0].read);
  assert.equal((await module.loadOwnedChildAdleReviewSummaries("parent-b","child-a"))[0].parent,"parent-b");
  assert.equal((await module.loadOwnedChildAdleReviewSummaries("parent-a","child-b"))[0].child,"child-b");
  assert.equal(reads,3,"cache must isolate both account and child");
  const invalidated=adleReviewWorkCacheTag("parent-a","child-a");
  for(const[key,value]of tags)if(value.includes(invalidated))values.delete(key);
  assert.equal((await module.loadOwnedChildAdleReviewSummaries("parent-a","child-a"))[0].read,4);
  assert.equal((await module.loadOwnedChildAdleReviewSummaries("parent-b","child-a"))[0].read,2,"invalidation must not affect another account");
  console.log("review-summary-cache-regression: reuse, account/child isolation and targeted invalidation passed");
}
run().catch(error=>{console.error(error);process.exitCode=1;});
