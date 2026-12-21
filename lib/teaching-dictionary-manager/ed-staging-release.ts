import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadEdReviewedPool} from './ed-reviewed-pool';
import {ED_SOUND_SKILLS,ED_SOUNDS_ROUTE} from '@/lib/adle/ed-sounds/contracts';
import {buildEdSoundsReleasePackage} from '@/lib/adle/ed-sounds/release';
import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import {allEligibleActivationReport,childAllowlistActivationReport} from '@/lib/adle/route-activation-scope';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
export async function loadEdPublication(db:SupabaseClient){
 const environment=resolveAdleRouteActivationEnvironment();if(environment!=='staging'&&environment!=='production')throw Error('Choose a configured -ed publication environment.');
 const [pool,heads]=await Promise.all([loadEdReviewedPool(db),db.from('adle_route_activation_heads').select('micro_skill_key,current_revision_id').eq('environment_key',environment).eq('route_id',ED_SOUNDS_ROUTE).eq('route_version','v1')]);if(heads.error)throw Error('Could not read the shared lesson revision.');
 const expectedHeads=Object.fromEntries(ED_SOUND_SKILLS.map(s=>[s,heads.data.find(h=>h.micro_skill_key===s)?.current_revision_id??null]));
 const fingerprint=fingerprintSnapshotValue({environment,pool,expectedHeads});
 const blockers=[...ED_SOUND_SKILLS.filter(s=>pool.words.filter(w=>w.microSkillKey===s).length<4).map(s=>`At least four published-ready words are required for ${s}.`),...['mist','guest','band','solid'].filter(word=>!pool.contrasts.some(c=>c.word===word)).map(word=>`Review the contrast entry ${word}.`)];
 return {...pool,environment,expectedHeads,fingerprint,blockers};
}
export async function publishEdLessonUpdate(db:SupabaseClient,actor:string,fingerprint:string,childIds:string[]){
 const update=await loadEdPublication(db);
 if(update.fingerprint!==fingerprint){
  const prior=await db.from('adle_curriculum_release_manifests').select('id').eq('release_key',`ed-sounds-${update.environment}:${fingerprint}`).maybeSingle();
  const ids=Object.values(update.expectedHeads).filter((id):id is string=>typeof id==='string');
  const revisions=ids.length===3?await db.from('adle_route_activation_revisions').select('release_manifest_id,activation_status,readiness_report').in('id',ids):null;
  const report=update.environment==='production'?allEligibleActivationReport():childAllowlistActivationReport(childIds);
  if(prior.error||revisions?.error||!prior.data||revisions?.data.length!==3||revisions.data.some(r=>r.release_manifest_id!==prior.data!.id||r.activation_status!=='enabled'||fingerprintSnapshotValue(r.readiness_report)!==fingerprintSnapshotValue(report)))throw Error('The Dictionary preview changed. Review the latest words before Publish.');
  return prior.data.id as string;
 }
 if(update.blockers.length)throw Error(update.blockers.join(' '));
 const pkg=buildEdSoundsReleasePackage(update.words,update.contrasts,`ed-sounds-${update.environment}:${fingerprint}`,[...new Set(update.words.map(w=>w.approvalRef)),...update.contrasts.map(w=>w.approvalRef)]);
 const hash=async(value:unknown)=>{const r=await db.rpc('adle_generic_snapshot_json_sha256_v1',{p_value:value});if(r.error||typeof r.data!=='string')throw Error('Could not validate the reviewed lesson package.');return r.data;};
 const hashes=new Map(await Promise.all(pkg.authorities.map(async a=>{a.semanticFingerprint=await hash(a.semanticProjection);return [a.authorityKey,a.semanticFingerprint] as const;})));
 for(const skill of pkg.manifest.microSkills)for(const dep of skill.dependencies)dep.semanticFingerprint=hashes.get(dep.authorityKey)!;
 pkg.packageSha256=await hash({schemaVersion:pkg.schemaVersion,activation:pkg.activation,manifest:pkg.manifest,authorities:pkg.authorities});
 if((await loadEdPublication(db)).fingerprint!==fingerprint)throw Error('The Dictionary changed during Publish. Review the current preview.');
 const r=await db.rpc('publish_activate_adle_ed_sounds_v2',{p_package:pkg,p_package_file_sha256:await hash(pkg),p_expected_heads:update.expectedHeads,p_readiness_report:update.environment==='production'?allEligibleActivationReport():childAllowlistActivationReport(childIds),p_actor:actor,p_environment_key:update.environment});if(r.error||!r.data)throw Error('Could not publish the shared -ed lesson: '+(r.error?.message??'No release returned.'));return r.data as string;
}

// Retain existing operator imports while both environments use one guarded publisher.
export const loadEdStagingPublication=loadEdPublication;
export const publishEdStagingLesson=publishEdLessonUpdate;
