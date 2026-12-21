import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {LearningItemFact} from '../learning-items';
import type {EdSoundSkill} from './contracts';
import {ED_SOUND_SKILLS,ED_SOUNDS_ROUTE} from './contracts';
import {compileEdLesson,type EdLessonWord,type EdContrastWord} from './lesson';
import {selectEdSoundsLesson} from './selection';
import {compileEdSoundsSnapshotV3} from './snapshot';
import {activationAllowsChild} from '../route-activation-scope';
import {fingerprintSnapshotValue} from '../composable-lesson/canonical-fingerprint';
import type {SpecialistSnapshotAuthorityV3} from '../composable-lesson/specialist-snapshot-v3-contracts';

export async function loadEdSoundsRelease(input:{client:SupabaseClient;environmentKey:'local'|'staging'|'production';childId?:string}){
 const read=async <T>(q:PromiseLike<{data:T;error:{message:string}|null}>):Promise<NonNullable<T>>=>{const r=await q;if(r.error)throw Error('ed_release_read:'+r.error.message);if(r.data===null)throw Error('ed_release_read:missing_data');return r.data as NonNullable<T>;};
 const heads=await read(input.client.from('adle_route_activation_heads').select('micro_skill_key,current_revision_id').eq('environment_key',input.environmentKey).eq('route_id',ED_SOUNDS_ROUTE).eq('route_version','v1').in('micro_skill_key',[...ED_SOUND_SKILLS]));
 if(heads.length!==3)return null;
 const revisions=await read(input.client.from('adle_route_activation_revisions').select('*').in('id',heads.map(h=>h.current_revision_id)));
 if(revisions.length!==3||revisions.some(r=>r.activation_status!=='enabled'||r.activation_route_key!==`${ED_SOUNDS_ROUTE}:v1`||(input.childId&&!activationAllowsChild(r.readiness_report,input.childId))))return null;
 const releaseIds=[...new Set(revisions.map(r=>r.release_manifest_id))];if(releaseIds.length!==1)return null;
 const release=await read(input.client.from('adle_curriculum_release_manifests').select('*').eq('id',releaseIds[0]).maybeSingle());if(!release||release.route_id!==ED_SOUNDS_ROUTE)return null;
 const current=await Promise.all(revisions.map(r=>read(input.client.rpc('adle_route_activation_revision_is_current_v2',{p_activation_revision_id:r.id,p_release_manifest_id:release.id,p_release_manifest_sha256:release.release_manifest_sha256,p_dependency_fingerprint:release.dependency_fingerprint}))));if(current.some(c=>c!==true))return null;
 const dependencies=await read(input.client.from('adle_curriculum_release_dependencies').select('*').eq('release_manifest_id',release.id));
 if(dependencies.length!==9||ED_SOUND_SKILLS.some(skill=>['ed_sound_word_members','teaching_content','teaching_dictionary_closure'].some(kind=>dependencies.filter(d=>d.micro_skill_key===skill&&d.authority_type===kind).length!==1)))return null;
 const authorities=await read(input.client.from('adle_curriculum_dependency_authorities').select('*').in('id',dependencies.map(d=>d.authority_id)));if(authorities.length!==9)return null;
 for(const a of authorities){const hash=await read(input.client.rpc('adle_generic_snapshot_json_sha256_v1',{p_value:a.semantic_projection}));if(hash!==a.semantic_fingerprint||!dependencies.some(d=>d.authority_id===a.id&&d.semantic_fingerprint===hash))return null;}
 const words:EdLessonWord[]=authorities.filter(a=>a.authority_type==='ed_sound_word_members').flatMap(a=>a.semantic_projection.words);
 const teaching=authorities.find(a=>a.authority_type==='teaching_content')!.semantic_projection;
 const contrasts:EdContrastWord[]=teaching.contrasts;
 const rows=await read(input.client.from('canonical_teaching_dictionary_words').select('id,display_word,row_status,review_status,dialect_code').in('id',words.map(w=>w.canonicalWordId)));
 if(words.some(w=>!rows.some(r=>r.id===w.canonicalWordId&&r.display_word===w.word&&r.row_status==='active'&&r.review_status==='approved_for_first_exposure'&&r.dialect_code==='en-GB')))return null;
 return {release,revisions,dependencies,authorities,words,contrasts,teaching};
}
export async function prepareEdSoundsAssignment(input:{client:SupabaseClient;childId:string;parentUserId:string;date:string;microSkillKey:EdSoundSkill;learningItems:readonly LearningItemFact[];environmentKey:'local'|'staging'|'production';allowOneWordBackup:boolean}){
 const loaded=await loadEdSoundsRelease(input);if(!loaded)return {status:'blocked' as const,reason:'ed_shared_release_not_ready'};
 const varied=loaded.words.map((word,index)=>{const variants=[word,...word.meaningVariants??[]];const seed=[...input.childId+input.date].reduce((n,c)=>n+c.charCodeAt(0),index);return variants[seed%variants.length];});
 const selection=selectEdSoundsLesson({childId:input.childId,assignmentKey:`adle:${input.childId}:${input.date}:ed-sounds`,pool:varied,learningItems:input.learningItems,allowOneWordBackup:input.allowOneWordBackup});if(!selection.ok)return {status:'blocked' as const,reason:selection.blockers.join(',')};
 const lesson=compileEdLesson({selection:selection.lesson,pool:loaded.words,contrasts:loaded.contrasts});
 const revision=loaded.revisions.find(r=>r.micro_skill_key===lesson.microSkillKey)!;
 const refs={activationRevisionId:revision.id,releaseManifestId:loaded.release.id,releaseKey:loaded.release.release_key,releaseManifestSha256:loaded.release.release_manifest_sha256,dependencyFingerprint:loaded.release.dependency_fingerprint};
 const primary=loaded.authorities.filter(a=>a.semantic_projection.microSkillKey===lesson.microSkillKey||a.authority_type==='ed_sound_word_members');
 const contentAuthorities:SpecialistSnapshotAuthorityV3[]=[{authorityType:'release_manifest',authorityId:loaded.release.id,version:'2',sourceHash:loaded.release.release_manifest_sha256},{authorityType:'activation_revision',authorityId:revision.id,version:'2',sourceHash:fingerprintSnapshotValue(revision)},{authorityType:'dependency_set',authorityId:loaded.release.id,version:'2',sourceHash:loaded.release.dependency_fingerprint},...primary.map(a=>({authorityType:a.authority_type as SpecialistSnapshotAuthorityV3['authorityType'],authorityId:a.id,version:'1',sourceHash:a.semantic_fingerprint})),{authorityType:'recipe_content',authorityId:primary.find(a=>a.authority_type==='teaching_content')!.id,version:'1',sourceHash:primary.find(a=>a.authority_type==='teaching_content')!.semantic_fingerprint}];
 const evidence=[{source:'adle_curriculum_release_manifests',id:loaded.release.id},{source:'ed_shared_word_selection:v1',id:lesson.assignmentKey,field:'distinctWords',observed:lesson.words.length,required:6}];
 return {status:'ready' as const,...compileEdSoundsSnapshotV3({lesson,release:refs,contentAuthorities,childId:input.childId,parentUserId:input.parentUserId,date:input.date}),routeContent:lesson.targets.map(t=>({microSkillKey:t.microSkillKey,routeId:ED_SOUNDS_ROUTE,routeVersion:'v1',ready:true,canonicalWordId:t.canonicalWordId,dependencyFingerprint:refs.dependencyFingerprint,blockers:[],evidence})),routeSelections:lesson.targets.map(t=>({childId:input.childId,microSkillKey:t.microSkillKey,routeId:ED_SOUNDS_ROUTE,routeVersion:'v1',ready:true,canonicalWordId:t.canonicalWordId,selectorBlockers:[],evidence}))};
}
