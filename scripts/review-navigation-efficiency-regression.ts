import assert from "node:assert/strict";
import { resolve } from "node:path";
import { loadTsModule } from "./review-work-vm-loader";
import { findRecommendationCanonicalExactPairMappings } from "../lib/writing-engine/persistence/spelling-canonical-mappings";
import { buildStage2aMicroSkillRecommendationReadModel } from "../lib/writing-engine/persistence/stage2a-micro-skill-recommendation";
import { recommendStage2aMicroSkillForSpellingPair } from "../lib/writing-engine/spelling/stage2a-micro-skill-recommendation";

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {
  micro_skill_catalog: [{ micro_skill_key:"D4_TEST",mastery_domain_key:"D4",skill_family_key:"test",skill_cluster_key:null,practice_route:"spelling",is_active:true,is_assignable:true,display_name:"Test",allowed_template_keys:[],metadata:{} }],
  spelling_canonical_mappings: [
    {id:"valid",misspelling_normalized:"recieve",correct_spelling_normalized:"receive",micro_skill_key:"D4_TEST",mapping_status:"active",resolver_visibility_status:"hidden",dialect_code:"en-GB",normalization_version:"spelling_normalize_v1"},
    {id:"withdrawn",misspelling_normalized:"recieve",correct_spelling_normalized:"receive",micro_skill_key:"D4_WITHDRAWN",mapping_status:"active",resolver_visibility_status:"visible",dialect_code:"en-GB",normalization_version:"spelling_normalize_v1"},
    {id:"cross-pair",misspelling_normalized:"buisness",correct_spelling_normalized:"receive",micro_skill_key:"D4_TEST",mapping_status:"active",resolver_visibility_status:"visible",dialect_code:"en-GB",normalization_version:"spelling_normalize_v1"},
  ],
  canonical_spelling_word_map_words: [{id:"word",normalised_word:"receive",micro_skill_key:"D4_TEST"}],
  canonical_spelling_word_map_diagnostic_examples:[{id:"diagnostic",misspelling_normalised:"recieve",correction_normalised:"receive",micro_skill_key:"D4_TEST",confidence:"high"}],
  parent_verified_spelling_candidate_mappings:[],writing_issues:[],misspelling_instances:[],
};
function fakeClient() {
  const calls: string[] = [];
  return { calls, from(table: string) {
    let filters: Array<(row: Row) => boolean> = [], from = 0, to = Infinity;
    const query = {
      select() { return query; },
      eq(key: string,value:unknown) { filters.push(row => row[key] === value); return query; },
      in(key:string,values:unknown[]) { filters.push(row => values.includes(row[key])); return query; },
      order() { return query; },
      range(start:number,end:number) { from=start;to=end;return query; },
      then(resolve: (value:unknown) => unknown) { calls.push(table); return Promise.resolve({data:(tables[table] ?? []).filter(row => filters.every(filter=>filter(row))).slice(from,to+1),error:null}).then(resolve); },
    };
    return query;
  }, rpc(name: string) {
    calls.push(name);
    assert.equal(name,"find_review_deassigned_micro_skills_batch");
    return Promise.resolve({data:[{word:"receive",micro_skill_key:"D4_WITHDRAWN"}],error:null});
  }};
}
async function run() {
  const user = fakeClient(), service = fakeClient();
  const module = loadTsModule<{loadReviewRecommendationBatch: typeof import("../lib/writing-engine/persistence/review-recommendation-batch").loadReviewRecommendationBatch}>(resolve("lib/writing-engine/persistence/review-recommendation-batch.ts"), {
    stubModules: {
      "server-only":{},
      "../../supabase/service-role":{createServiceRoleClient:()=>service},
      "../../adle/morphology/suffix-curriculum":{suffixRuntimeSkillForNewWork:(key:string)=>key},
      "../../adle/route-activation-environment":{resolveAdleRouteActivationEnvironment:()=>"staging"},
      "./spelling-canonical-mappings":{findRecommendationCanonicalExactPairMappings},
    },
  });
  const input = {supabase:user as never,parentUserId:"parent",childId:"child",pairs:[{observed:"recieve",correction:"receive"},{observed:"buisness",correction:"business"}]};
  const batch = await module.loadReviewRecommendationBatch(input);
  const twoWordRequests = user.calls.length + service.calls.length;
  assert.equal(twoWordRequests,11);
  const pair = {misspellingNormalized:"recieve",correctSpellingNormalized:"receive"};
  const batched = await batch.exactPairLookup(pair);
  const legacy = await findRecommendationCanonicalExactPairMappings({...pair,supabase:service as never,deassignedMicroSkillKeys:new Set(["D4_WITHDRAWN"])});
  assert.deepEqual(batched,legacy);
  assert.deepEqual(batched.map(row=>row.mappingId),["valid"]);
  assert.deepEqual(await batch.exactPairLookup({misspellingNormalized:"recieve",correctSpellingNormalized:"business"}),[]);
  const modelInput = {supabase:user as never,misspelling:"recieve",correction:"receive",parentUserId:"parent",childId:"child"};
  const oldModel = await buildStage2aMicroSkillRecommendationReadModel(modelInput);
  const newModel = await buildStage2aMicroSkillRecommendationReadModel({...modelInput,batchRows:batch.recommendationRows});
  assert.deepEqual(recommendStage2aMicroSkillForSpellingPair(newModel),recommendStage2aMicroSkillForSpellingPair(oldModel));
  user.calls.length=0;service.calls.length=0;
  await module.loadReviewRecommendationBatch({...input,pairs:Array.from({length:40},(_,index)=>({observed:`mistake${index}`,correction:`word${index}`}))});
  assert.equal(user.calls.length+service.calls.length,twoWordRequests,"query count must not grow with words");
  console.log("review-navigation-efficiency-regression: passed; 11 batch reads for both 2 and 40 words; recommendations and withdrawal veto preserved");
}
run().catch(error => { console.error(error); process.exitCode = 1; });
