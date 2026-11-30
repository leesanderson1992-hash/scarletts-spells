/** Produce the owner workbook through the real loader, with all writes blocked. */
import fs from 'node:fs';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {createClient} from '@supabase/supabase-js';
import {loadGreekRootDecisionWorkbookData} from '../lib/teaching-dictionary-manager/greek-root-decision-workbook.ts';
import {buildReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook.ts';
import {greekRootDecisionCatalog} from '../lib/teaching-dictionary-manager/greek-root-decision-choices.ts';
const envPath=process.argv[2];
if(!envPath||!path.isAbsolute(envPath))throw Error('Explicit pinned Production read environment required.');
const env=parseEnv(fs.readFileSync(envPath,'utf8')),url=env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,''),key=env.SB_SERVICE_ROLE_KEY||env.SUPABASE_SERVICE_ROLE_KEY;
if(url!=='https://wwohrqtunajrbwxyssjf.supabase.co'||!key)throw Error('Pinned Dictionary read source unavailable.');
Object.assign(process.env,{NODE_ENV:'production',NEXT_PUBLIC_SUPABASE_URL:url,ADLE_ROUTE_ACTIVATION_ENVIRONMENT:'production'});
let reads=0,stableReads=0,blankUuidQueries=0;
const sources=new Set<string>();
const fetcher:typeof fetch=async(input,init)=>{
 const r=new Request(input,init),u=new URL(r.url),table=u.pathname.split('/').at(-1)!;
 if(u.origin!==url)throw Error('READ_TARGET_REFUSED');
 if(r.method==='POST'&&u.pathname==='/rest/v1/rpc/teaching_dictionary_lesson_review_queue'){
  const args=await r.clone().json();if(args.p_environment!=='production'||args.p_skill!=='D4_MOR_ROOTS_COMMON_GREEK_ROOTS')throw Error('READ_SCOPE_REFUSED');stableReads++;
 }else if(!['GET','HEAD'].includes(r.method))throw Error('MUTATION_REFUSED');
 if(!/^(canonical_teaching_dictionary_|teaching_dictionary_|adle_reviewed_word_skill_|spelling_canonical_|micro_skill_|adle_word_skill_review_controls)/.test(table))throw Error('NON_DICTIONARY_READ_REFUSED');
 for(const [field,value] of u.searchParams)if((field==='id'||field==='canonical_word_id')&&/in\.\((?:""|,|\))|,""|,,|,\)/.test(value)){blankUuidQueries++;throw Error('BLANK_UUID_REFUSED');}
 reads++;sources.add(table);return fetch(r,{signal:AbortSignal.timeout(45000)});
};
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:fetcher}});
const data=await loadGreekRootDecisionWorkbookData(db);
const out=path.resolve(import.meta.dirname,'../outputs/01a22683-4e15-7510-89ac-b6f288293efb/grouped-greek');fs.mkdirSync(out,{recursive:true});
const source={skill:data.skill,title:data.title,greekRootChoices:true,decisionCatalog:greekRootDecisionCatalog,sourceObservedAt:data.sourceObservedAt,bundles:data.bundles,notes:[...data.notes].filter(([id])=>data.bundles.some(b=>(b.wordId||b.displayWord)===id)),families:[...data.families],rootFamilyOptions:data.rootFamilyOptions,wordContext:data.wordContext};
fs.writeFileSync(out+'/greek-root-candidate-source.json',JSON.stringify(source,null,2)+'\n');
fs.writeFileSync(out+'/greek-root-candidate-choices.xlsx',await buildReviewWorkbook(data));
const receipt={status:'passed_live_read_only_grouped_workbook_export',observedAt:data.sourceObservedAt,groups:greekRootDecisionCatalog.groups.length,originalTargetGroups:20,originalOwnerOccurrences:66,choiceRows:greekRootDecisionCatalog.rows.length,distinctWords:data.bundles.length,meaningRows:data.bundles.reduce((n,b)=>n+b.senseSet.senses.length,0),existingCanonicalWords:data.bundles.filter(b=>b.wordId).length,absentWords:data.bundles.filter(b=>!b.wordId).length,reads,stableQueueReads:stableReads,blankUuidQueries,sourceTables:[...sources].sort(),businessWrites:0,learnersRead:0,credentialsExported:false,nativePublisherInvoked:false};
fs.writeFileSync(out+'/read-only-export-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
