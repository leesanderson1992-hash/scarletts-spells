/* eslint-disable @typescript-eslint/no-require-imports -- Each environment must initialise the registry in its own process. */
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const probe=String.raw`
require('tsx/cjs');const assert=require('node:assert/strict');
const {getCurriculumRouteDefinition}=require('./lib/adle/curriculum-readiness/route-registry');
const {validateAdleCurriculumReleaseManifestV2}=require('./lib/adle/curriculum-release-authority');
const allowed=process.env.PLURAL_REGISTRATION_EXPECTED==='yes',route=getCurriculumRouteDefinition('plural_s_word_lab','v1');
assert.equal(Boolean(route),allowed,'Cold-start route registration');
const manifest={schemaVersion:2,releaseKey:'fixture-only:plural-route-startup',route:{routeId:'plural_s_word_lab',routeVersion:'v1',activationRouteKey:'plural_s_word_lab:v1',payloadVersion:1},approvalRefs:['fixture-only'],microSkills:[{microSkillKey:'D4_INF_PLURALS_S',dependencies:['plural_s_word_members','teaching_content','teaching_dictionary_closure'].map(type=>({authorityKey:'fixture:'+type,authorityType:type,authoritySchemaVersion:1,semanticFingerprint:'a'.repeat(64)}))}]};
const valid=validateAdleCurriculumReleaseManifestV2(manifest);assert.equal(valid.valid,allowed,valid.errors.join(','));
if(allowed){assert.deepEqual(route.supportedMicroSkillKeys,['D4_INF_PLURALS_S']);assert.equal(route.activationAuthority,'database_route_activation');}
for(const skill of ['D4_INF_PLURALS_ES','D4_INF_PLURALS_IES','D4_INF_PLURALS_VES','D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'])assert.equal(validateAdleCurriculumReleaseManifestV2({...manifest,microSkills:[{...manifest.microSkills[0],microSkillKey:skill}]}).valid,false,skill+' must remain outside the regular-s route');
`;
for(const [name,url,allowed]of [['staging','https://qkpjbajicacbrphthibk.supabase.co',true],['production','https://wwohrqtunajrbwxyssjf.supabase.co',true],['production trailing slash','https://wwohrqtunajrbwxyssjf.supabase.co/',true],['unconfigured database','https://example.invalid',false]]){try{execFileSync(process.execPath,['-e',probe],{cwd:process.cwd(),env:{...process.env,NODE_OPTIONS:((process.env.NODE_OPTIONS??'')+' --conditions=react-server').trim(),NEXT_PUBLIC_SUPABASE_URL:url,PLURAL_REGISTRATION_EXPECTED:allowed?'yes':'no'},stdio:['ignore','pipe','pipe']});}catch(e){throw Error(name+' startup failed: '+e.stderr?.toString().slice(0,1800));}}
assert(true);console.log('Regular-s cold-start registry: staging/Production, unconfigured database, and other plural-skill isolation passed.');
