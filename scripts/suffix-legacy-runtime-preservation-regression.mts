import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {selectDynamicAffixWordLab,type DynamicAffixProfile} from '../lib/adle/morphology/affix-word-lab';
import {compileDynamicAffixWordLabDecision} from '../lib/adle/morphology/dynamic-affix-compiler-rollout';
const pins=JSON.parse(readFileSync(process.argv[2],'utf8')),baseline=JSON.parse(readFileSync(process.argv[3],'utf8'));
assert.equal(pins.sourceSha,baseline.sourceSha);process.env.ADLE_SUFFIX_CURRICULUM_V2='enabled';process.env.ADLE_SUFFIX_REVIEW_FIRST='enabled';process.env.ADLE_SUFFIX_CURRICULUM_ACTIVE_SKILLS='none';
for(const row of baseline.compiled){const p=pins.pins.find((p:{skill:string})=>p.skill===row.skill).profile;const profile:DynamicAffixProfile={...p,preservedLegacyRuntime:true,wordsByCanonicalId:new Map(p.wordsByCanonicalId)};const selection=selectDynamicAffixWordLab({profiles:[profile],learningItems:[row.item]});assert(selection);const result=compileDynamicAffixWordLabDecision(selection,{mode:'shared_authoritative'});assert(result.ok,JSON.stringify(result));assert.deepEqual(result.payload,row.payload,'Released payload changed for '+row.skill+' '+row.wordId);}
console.log(JSON.stringify({sourceSha:pins.sourceSha,comparedTargets:baseline.compiled.length,currentReleasedPayloadsPreserved:true}));
