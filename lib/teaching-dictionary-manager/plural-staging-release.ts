import {pluralDefinition,type PluralSkill} from '@/lib/adle/plurals/definition';
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadPluralPool} from './plural-reviewed-pool';
import {PLURAL_S_SKILL} from '@/lib/adle/plurals/contracts';
import {buildPluralReleasePackage,pluralTeachingContent} from '@/lib/adle/plurals/release';
import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import {allEligibleActivationReport,childAllowlistActivationReport} from '@/lib/adle/route-activation-scope';
import {requirePluralReviewEnvironment} from './plural-staging-scope';

export async function loadPluralPublication(db:SupabaseClient,skill:PluralSkill=PLURAL_S_SKILL){
 const config=pluralDefinition(skill);
 const environment=requirePluralReviewEnvironment();
 const [pool,head]=await Promise.all([loadPluralPool(db,skill),db.from('adle_route_activation_heads').select('current_revision_id').eq('environment_key',environment).eq('route_id',config.route).eq('route_version','v1').eq('micro_skill_key',skill).maybeSingle()]);
 if(head.error)throw Error('Could not read the regular plural activation revision.');
 const expectedHeads={[skill]:head.data?.current_revision_id??null};
 const fingerprint=fingerprintSnapshotValue({environment,pool,expectedHeads,teaching:pluralTeachingContent(skill)});
 return {...pool,environment,expectedHeads,fingerprint,blockers:pool.words.length<6?['At least six published-ready regular plural spellings are required.']:[]};
}
export async function publishPluralLesson(db:SupabaseClient,actor:string,fingerprint:string,childIds:string[],skill:PluralSkill=PLURAL_S_SKILL){
 const config=pluralDefinition(skill);
 const update=await loadPluralPublication(db,skill),report=update.environment==='production'?allEligibleActivationReport():childAllowlistActivationReport(childIds);
 if(update.fingerprint!==fingerprint){
  const prior=await db.from('adle_curriculum_release_manifests').select('id').eq('release_key',`plural-${config.ending}-${update.environment}:`+fingerprint).maybeSingle();
  const head=update.expectedHeads[skill],revision=head?await db.from('adle_route_activation_revisions').select('release_manifest_id,activation_status,readiness_report').eq('id',head).maybeSingle():null;
  if(prior.error||!revision||revision.error||!revision.data||!prior.data||revision.data.release_manifest_id!==prior.data.id||revision.data.activation_status!=='enabled'||fingerprintSnapshotValue(revision.data.readiness_report)!==fingerprintSnapshotValue(report))throw Error('The preview changed. Review the current ready words before Publish.');
  return prior.data.id as string;
 }
 if(update.blockers.length)throw Error(update.blockers.join(' '));
 const pkg=buildPluralReleasePackage(update.words,`plural-${config.ending}-${update.environment}:`+fingerprint,skill);
 const hash=async(value:unknown)=>{const result=await db.rpc('adle_generic_snapshot_json_sha256_v1',{p_value:value});if(result.error||typeof result.data!=='string')throw Error('Could not validate the immutable plural lesson package.');return result.data;};
 const hashes=new Map(await Promise.all(pkg.authorities.map(async a=>{a.semanticFingerprint=await hash(a.semanticProjection);return [a.authorityKey,a.semanticFingerprint] as const;})));
 for(const skill of pkg.manifest.microSkills)for(const dependency of skill.dependencies)dependency.semanticFingerprint=hashes.get(dependency.authorityKey)!;
 pkg.packageSha256=await hash({schemaVersion:pkg.schemaVersion,activation:pkg.activation,manifest:pkg.manifest,authorities:pkg.authorities});
 if((await loadPluralPublication(db,skill)).fingerprint!==fingerprint)throw Error('The Dictionary changed during Publish. Review the current preview.');
 const result=await db.rpc(`publish_activate_adle_plural_${config.ending}_v2`,{p_package:pkg,p_package_file_sha256:await hash(pkg),p_expected_heads:update.expectedHeads,p_readiness_report:report,p_actor:actor,p_environment_key:update.environment});
 if(result.error||!result.data)throw Error('Could not publish the regular plural lesson: '+(result.error?.message??'No release returned.'));return result.data as string;
}
