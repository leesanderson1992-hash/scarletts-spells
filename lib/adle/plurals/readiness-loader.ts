import {pluralDefinition,type PluralSkill} from './definition';
import {pluralReviewEnvironment} from '@/lib/teaching-dictionary-manager/plural-staging-scope';
import {loadTeachingDictionaryEvidenceAuthorityForWords} from '@/lib/teaching-dictionary-manager/evidence-authority';
import {managerAssignedPairs} from '@/lib/teaching-dictionary-manager/bulk-review';
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {LearningItemFact} from '../learning-items';
import {type PluralWord} from './contracts';
import {selectPluralLesson} from './selection';
import {compilePluralSnapshotV3} from './snapshot';
import {activationAllowsChild} from '../route-activation-scope';
import {fingerprintSnapshotValue} from '../composable-lesson/canonical-fingerprint';
import type {SpecialistSnapshotAuthorityV3} from '../composable-lesson/specialist-snapshot-v3-contracts';

export async function loadPluralRelease(input:{client:SupabaseClient;environmentKey:'local'|'staging'|'production';childId?:string;microSkillKey?:PluralSkill}){
 const config=pluralDefinition(input.microSkillKey);
 if(input.environmentKey!==pluralReviewEnvironment()||(config.ending==='es'&&input.environmentKey!=='staging'))return null;
 const read=async <T>(q:PromiseLike<{data:T;error:{message:string}|null}>):Promise<NonNullable<T>>=>{const r=await q;if(r.error)throw Error('plural_release_read:'+r.error.message);if(r.data===null)throw Error('plural_release_read:missing_data');return r.data as NonNullable<T>;};
 const heads=await read(input.client.from('adle_route_activation_heads').select('micro_skill_key,current_revision_id').eq('environment_key',input.environmentKey).eq('route_id',config.route).eq('route_version','v1').in('micro_skill_key',[config.skill]));
 if(heads.length!==1)return null;
 const revisions=await read(input.client.from('adle_route_activation_revisions').select('*').in('id',heads.map(h=>h.current_revision_id)));
 if(revisions.length!==1||revisions.some(r=>r.activation_status!=='enabled'||r.activation_route_key!==config.routeKey||(input.childId&&!activationAllowsChild(r.readiness_report,input.childId))))return null;
 const releaseIds=[...new Set(revisions.map(r=>r.release_manifest_id))];if(releaseIds.length!==1)return null;
 const release=await read(input.client.from('adle_curriculum_release_manifests').select('*').eq('id',releaseIds[0]).maybeSingle());if(!release||release.route_id!==config.route)return null;
 const current=await Promise.all(revisions.map(r=>read(input.client.rpc('adle_route_activation_revision_is_current_v2',{p_activation_revision_id:r.id,p_release_manifest_id:release.id,p_release_manifest_sha256:release.release_manifest_sha256,p_dependency_fingerprint:release.dependency_fingerprint}))));if(current.some(c=>c!==true))return null;
 const dependencies=await read(input.client.from('adle_curriculum_release_dependencies').select('*').eq('release_manifest_id',release.id));
 if(dependencies.length!==3||[config.skill].some(skill=>[config.members,'teaching_content','teaching_dictionary_closure'].some(kind=>dependencies.filter(d=>d.micro_skill_key===skill&&d.authority_type===kind).length!==1)))return null;
 const authorities=await read(input.client.from('adle_curriculum_dependency_authorities').select('*').in('id',dependencies.map(d=>d.authority_id)));if(authorities.length!==3)return null;
 for(const a of authorities){const hash=await read(input.client.rpc('adle_generic_snapshot_json_sha256_v1',{p_value:a.semantic_projection}));if(hash!==a.semantic_fingerprint||!dependencies.some(d=>d.authority_id===a.id&&d.semantic_fingerprint===hash))return null;}
 const words:PluralWord[]=authorities.filter(a=>a.authority_type===config.members).flatMap(a=>a.semantic_projection.words);
 const teaching=authorities.find(a=>a.authority_type==='teaching_content')!.semantic_projection;
 if(teaching.readingContentVersion!==config.reading)return null;
 const rows=await read(input.client.from('canonical_teaching_dictionary_words').select('id,display_word,row_status,review_status,dialect_code').in('id',words.map(w=>w.canonicalWordId)));
 const assigned=new Set(managerAssignedPairs((await loadTeachingDictionaryEvidenceAuthorityForWords(input.client,input.environmentKey,words.map(w=>w.canonicalWordId),config.skill)).relationships).map(p=>p.wordId));
 const currentWords=words.filter(w=>assigned.has(w.canonicalWordId)&&rows.some(r=>r.id===w.canonicalWordId&&r.display_word===w.word&&r.row_status==='active'&&r.review_status==='approved_for_first_exposure'&&r.dialect_code==='en-GB'));
 return {release,revisions,dependencies,authorities,words:currentWords,teaching};
}
export async function preparePluralAssignment(input:{client:SupabaseClient;childId:string;parentUserId:string;date:string;microSkillKey:PluralSkill;learningItems:readonly LearningItemFact[];environmentKey:'local'|'staging'|'production';allowOneWordBackup:boolean}){
 const config=pluralDefinition(input.microSkillKey);
 const loaded=await loadPluralRelease(input);if(!loaded)return {status:'blocked' as const,reason:'plural_s_release_not_ready'};
 let lesson;try{lesson=selectPluralLesson({childId:input.childId,assignmentKey:`adle:${input.childId}:${input.date}:plurals`,pool:loaded.words,date:input.date,learningItems:input.learningItems,allowOneWordBackup:input.allowOneWordBackup,microSkillKey:input.microSkillKey});}catch(error){return {status:'blocked' as const,reason:error instanceof Error?error.message:'plural_selection_blocked'};}
 const revision=loaded.revisions.find(r=>r.micro_skill_key===lesson.microSkillKey)!;
 const refs={activationRevisionId:revision.id,releaseManifestId:loaded.release.id,releaseKey:loaded.release.release_key,releaseManifestSha256:loaded.release.release_manifest_sha256,dependencyFingerprint:loaded.release.dependency_fingerprint};
 const primary=loaded.authorities.filter(a=>a.semantic_projection.microSkillKey===lesson.microSkillKey||a.authority_type===config.members);
 const contentAuthorities:SpecialistSnapshotAuthorityV3[]=[{authorityType:'release_manifest',authorityId:loaded.release.id,version:'2',sourceHash:loaded.release.release_manifest_sha256},{authorityType:'activation_revision',authorityId:revision.id,version:'2',sourceHash:fingerprintSnapshotValue(revision)},{authorityType:'dependency_set',authorityId:loaded.release.id,version:'2',sourceHash:loaded.release.dependency_fingerprint},...primary.map(a=>({authorityType:a.authority_type as SpecialistSnapshotAuthorityV3['authorityType'],authorityId:a.id,version:'1',sourceHash:a.semantic_fingerprint})),{authorityType:'recipe_content',authorityId:primary.find(a=>a.authority_type==='teaching_content')!.id,version:'1',sourceHash:primary.find(a=>a.authority_type==='teaching_content')!.semantic_fingerprint}];
 const evidence=[{source:'adle_curriculum_release_manifests',id:loaded.release.id},{source:'plural_s_word_selection:v1',id:lesson.assignmentKey,field:'distinctWords',observed:lesson.words.length,required:6}];
 return {status:'ready' as const,...compilePluralSnapshotV3({lesson,release:refs,contentAuthorities,childId:input.childId,parentUserId:input.parentUserId,date:input.date}),routeContent:lesson.targets.map(t=>({microSkillKey:config.skill,routeId:config.route,routeVersion:'v1',ready:true,canonicalWordId:t.canonicalWordId,dependencyFingerprint:refs.dependencyFingerprint,blockers:[],evidence})),routeSelections:lesson.targets.map(t=>({childId:input.childId,microSkillKey:config.skill,routeId:config.route,routeVersion:'v1',ready:true,canonicalWordId:t.canonicalWordId,selectorBlockers:[],evidence}))};
}
