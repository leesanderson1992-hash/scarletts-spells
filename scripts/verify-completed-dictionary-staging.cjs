/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS is required for the guarded server-module adapters in this CLI proof. */
/** Real importer/publisher/native writer/Finish proof with all database fixture changes rolled back.
 * Run: node --env-file=.env.staging.local scripts/verify-completed-dictionary-staging.cjs SKILL
 * This is a CLI integration proof, with Next cache/navigation/after and admin actor adapters.
 * It does not verify browser interaction, audible playback, normal parent intake or rewards.
 */
const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs');
assert(process.env.SUPABASE_STAGING_DB_URL?.includes('qkpjbajicacbrphthibk'),'Explicit staging environment required');
assert(process.env.NEXT_PUBLIC_SUPABASE_URL==='https://qkpjbajicacbrphthibk.supabase.co');
const skill=process.argv[2];assert(skill,'Supply one completed micro-skill key');
const family=process.argv.includes('--family-resume');
let file=family&&skill==='D4_INF_ING_ENDINGS_REGULAR'?'family-resume':skill.startsWith('D4_MOR_PREFIXES_')?'prefix':skill.startsWith('D4_MOR_SUFFIXES_')?'suffix':skill.startsWith('D4_SCHWA_')?'schwa':skill==='D4_MOR_BASE_WORDS_IDENTIFY_BASE'?'base':skill.startsWith('D4_MOR_ROOTS_')?'root':skill.startsWith('D4_INF_ING_')?'ing':skill.startsWith('D4_INF_COMPARATIVE_')?'comparison':skill.startsWith('D4_MOR_COMPOUND_WORDS_')?'compound':null;
assert(file,'Homophone/contrast-set additions need the governed roster workflow; this new-word fixture cannot admit arbitrary spellings');
fs.mkdirSync('outputs/completed-canonical-new-word-20261204',{recursive:true});fs.mkdirSync('.tmp',{recursive:true});
const result=cp.spawnSync(process.execPath,['--conditions=react-server','--import','tsx','scripts/helpers/completed-dictionary-staging/'+file+'.cjs',skill],{stdio:'inherit'});
if(result.error)throw result.error;process.exitCode=result.status??1;
