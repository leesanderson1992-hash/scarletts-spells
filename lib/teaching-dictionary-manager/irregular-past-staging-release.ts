import 'server-only';
import {ROGUE_VERB_READING_PAGES} from '@/lib/adle/irregular-past/rogue-teaching';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadIrregularPastPool} from './irregular-past-reviewed-pool';
import {IRREGULAR_PAST_ROUTE,IRREGULAR_PAST_SKILL} from '@/lib/adle/irregular-past/contracts';
import {buildPastReleasePackage} from '@/lib/adle/irregular-past/release';
import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import {allEligibleActivationReport,childAllowlistActivationReport} from '@/lib/adle/route-activation-scope';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
export async function loadIrregularPastPublication(db:SupabaseClient){
 const environment=resolveAdleRouteActivationEnvironment();if(environment!=='staging'&&environment!=='production')throw Error('Choose a configured irregular past publication environment.');
 const [pool,head]=await Promise.all([loadIrregularPastPool(db),db.from('adle_route_activation_heads').select('current_revision_id').eq('environment_key',environment).eq('route_id',IRREGULAR_PAST_ROUTE).eq('route_version','v1').eq('micro_skill_key',IRREGULAR_PAST_SKILL).maybeSingle()]);if(head.error)throw Error('Could not read the lesson revision.');
 pool.words.sort((a,b)=>a.word.localeCompare(b.word,'en-GB'));pool.contrasts.sort((a,b)=>a.word.localeCompare(b.word,'en-GB'));
 const expectedHeads={[IRREGULAR_PAST_SKILL]:head.data?.current_revision_id??null},fingerprint=fingerprintSnapshotValue({environment,pool,expectedHeads,readingPages:ROGUE_VERB_READING_PAGES});
 return {...pool,environment,expectedHeads,fingerprint,blockers:[...(pool.words.length<6?['At least six published-ready irregular spellings are required.']:[]),...(!pool.contrasts.length?['A published regular -ed contrast is required.']:[])]};
}
export async function publishIrregularPastLesson(db:SupabaseClient,actor:string,fingerprint:string,childIds:string[]){
 const update=await loadIrregularPastPublication(db),report=update.environment==='production'?allEligibleActivationReport():childAllowlistActivationReport(childIds);
 if(update.fingerprint!==fingerprint){const prior=await db.from('adle_curriculum_release_manifests').select('id').eq('release_key',`irregular-past-${update.environment}:${fingerprint}`).maybeSingle();const head=update.expectedHeads[IRREGULAR_PAST_SKILL],revision=head?await db.from('adle_route_activation_revisions').select('release_manifest_id,activation_status,readiness_report').eq('id',head).maybeSingle():null;
  if(prior.error||!revision||revision.error||!revision.data||!prior.data||revision.data.release_manifest_id!==prior.data.id||revision.data.activation_status!=='enabled'||fingerprintSnapshotValue(revision.data.readiness_report)!==fingerprintSnapshotValue(report))throw Error('The preview changed. Review the current words before Publish.');return prior.data.id as string;}
 if(update.blockers.length)throw Error(update.blockers.join(' '));
 const pkg=buildPastReleasePackage(update.words,update.contrasts,`irregular-past-${update.environment}:${fingerprint}`),hash=async(value:unknown)=>{const r=await db.rpc('adle_generic_snapshot_json_sha256_v1',{p_value:value});if(r.error||typeof r.data!=='string')throw Error('Could not validate the immutable lesson package.');return r.data;};
 const hashes=new Map(await Promise.all(pkg.authorities.map(async a=>{a.semanticFingerprint=await hash(a.semanticProjection);return [a.authorityKey,a.semanticFingerprint] as const;})));
 for(const skill of pkg.manifest.microSkills)for(const dependency of skill.dependencies)dependency.semanticFingerprint=hashes.get(dependency.authorityKey)!;
 pkg.packageSha256=await hash({schemaVersion:pkg.schemaVersion,activation:pkg.activation,manifest:pkg.manifest,authorities:pkg.authorities});
 if((await loadIrregularPastPublication(db)).fingerprint!==fingerprint)throw Error('The Dictionary changed during Publish. Review the current preview.');
 const result=await db.rpc('publish_activate_adle_irregular_past_v2',{p_package:pkg,p_package_file_sha256:await hash(pkg),p_expected_heads:update.expectedHeads,p_readiness_report:report,p_actor:actor,p_environment_key:update.environment});if(result.error||!result.data)throw Error('Could not publish the irregular past lesson: '+(result.error?.message??'No release returned.'));return result.data as string;
}
