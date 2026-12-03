import 'server-only';
import {createHash} from 'node:crypto';
import {cache} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {fingerprintSnapshotValue,canonicalSnapshotJson} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import {buildGreekRootReleasePackage} from '@/lib/adle/morphology/greek-root-release';
import {loadCanonicalGreekRootFacts} from '@/lib/adle/loaders/greek-root-canonical-loader';
import {loadGreekRootLessonBulkReview,greekRootLessonWorkbookData} from './greek-root-lesson-bulk-review';
import {GREEK_ROOT_REVIEW_SKILL} from './greek-root-lesson-review';
import {loadLatinRootBulkReview,latinRootWorkbookData,prepareLatinRootBulkPublication,publishLatinRootBulkReview} from './latin-root-bulk-review';
import type {LatinRootReviewGroup} from './latin-root-review-groups';
import type {RootReviewSkill} from './root-workflow';

type Db=SupabaseClient;
const descriptions={ 'already-live':'Active in the dedicated Greek lesson.', 'ready-to-publish':'Approved facts and the chosen teaching meaning pass the Greek lesson checks.', 'needs-attention':'Resolve the facts or lesson requirements listed beside each word.', excluded:'Excluded words remain out of new lessons and the default review export.' };
function groups(review:Awaited<ReturnType<typeof loadGreekRootLessonBulkReview>>):LatinRootReviewGroup[]{
 return review.groups.map(g=>{const label=g.key==='already-live'?'Active':g.label;return {...g,label,description:descriptions[g.key],rows:g.rows.map(r=>({...r,status:label,nextSteps:r.issues}))};});
}
export async function loadRootBulkReview(db:Db,skill:RootReviewSkill,wordId?:string){
 if(skill!==GREEK_ROOT_REVIEW_SKILL)return loadLatinRootBulkReview(db,wordId,skill);
 const r=await loadGreekRootLessonBulkReview(db);return {...r,reviewGroups:groups(r)};
}
export async function rootWorkbookData(db:Db,skill:RootReviewSkill){
 if(skill!==GREEK_ROOT_REVIEW_SKILL)return latinRootWorkbookData(db,skill);
 const r=await greekRootLessonWorkbookData(db);return {...r,reviewGroups:groups(r)};
}
const prepareGreek=cache(async(db:Db)=>{
 const native=await loadGreekRootLessonBulkReview(db);const review={...native,reviewGroups:groups(native)};
 const head=await db.from('adle_route_activation_heads').select('current_revision_id').eq('environment_key',review.environment).eq('route_id','greek_root_word_lab').eq('route_version','v1').eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).maybeSingle();
 if(head.error)throw Error('Could not read the Greek publication head.');
 let currentReleaseKey='',approvalRefs:string[]=[],headStatus='';
 if(head.data){const revision=await db.from('adle_route_activation_revisions').select('release_manifest_id,activation_status').eq('id',head.data.current_revision_id).single();if(revision.error)throw Error('Could not read the Greek activation.');headStatus=revision.data.activation_status;const release=await db.from('adle_curriculum_release_manifests').select('release_key,approval_refs').eq('id',revision.data.release_manifest_id).single();if(release.error)throw Error('Could not read the Greek release.');currentReleaseKey=release.data.release_key;approvalRefs=release.data.approval_refs as string[];}
 const base={...review,skill:GREEK_ROOT_REVIEW_SKILL as typeof GREEK_ROOT_REVIEW_SKILL,headId:head.data?.current_revision_id??null,currentReleaseKey,headStatus};
 const rows=review.rows.filter(r=>r.ready&&!r.excluded&&r.senseId);
 const roster=rows.flatMap(r=>r.familyComponents.map(l=>({canonicalWordId:r.id,senseId:r.senseId!,familyKey:l.familyKey,componentPartId:l.componentPartId})));
 if(rows.length<5)return {...base,publication:null,publicationError:'The Greek lesson needs five approved, meaning-assigned words across one or two eligible families.'};
 if(headStatus!=='enabled'&&!(review.environment==='staging'&&!head.data))return {...base,publication:null,publicationError:'The dedicated Greek lesson must be enabled before publishing an update.'};
 const closure=await loadCanonicalGreekRootFacts(db,roster);
 // A no-change preview reuses the exact published ordering and approval refs.
 const active=review.activePool;
 const same=active&&canonicalSnapshotJson([...active.roster].sort((a,b)=>canonicalSnapshotJson(a).localeCompare(canonicalSnapshotJson(b))))===canonicalSnapshotJson([...closure.roster].sort((a,b)=>canonicalSnapshotJson(a).localeCompare(canonicalSnapshotJson(b))))&&active.words.every(w=>canonicalSnapshotJson(w)===canonicalSnapshotJson(closure.words.find(c=>c.canonicalWordId===w.canonicalWordId&&c.senseId===w.senseId)));
 const selected=same?active:closure;
 const pkg=buildGreekRootReleasePackage({releaseKey:same?currentReleaseKey:`greek_roots_bulk_${selected.dictionaryFingerprint.slice(0,24)}`,approvalRefs:same?approvalRefs:[`Teaching Dictionary Greek bulk review ${selected.dictionaryFingerprint}`],closure:selected});
 return {...base,publication:{pkg,previewHash:fingerprintSnapshotValue(pkg),wordCount:selected.words.length,familyCount:selected.families.length},publicationError:null};
});
export async function prepareRootBulkPublication(db:Db,skill:RootReviewSkill){return skill===GREEK_ROOT_REVIEW_SKILL?prepareGreek(db):prepareLatinRootBulkPublication(db,skill);}
export async function publishRootBulkReview(db:Db,actor:string,hash:string,headId:string|null,skill:RootReviewSkill,initialChild:string|null=null){
 if(skill!==GREEK_ROOT_REVIEW_SKILL)return publishLatinRootBulkReview(db,actor,hash,headId,skill,initialChild);
 const r=await prepareGreek(db);if(!r.publication||r.publication.previewHash!==hash)throw Error('The Greek facts or publication head changed. Refresh Publish preview.');
 if(r.publication.pkg.manifest.releaseKey===r.currentReleaseKey)return r.publication;
 if(r.headId!==headId)throw Error('The Greek publication head changed. Refresh Publish preview.');
 const result=await db.rpc('publish_adle_greek_bulk_review_v1',{p_package:r.publication.pkg,p_file_sha256:createHash('sha256').update(JSON.stringify(r.publication.pkg)).digest('hex'),p_environment:r.environment,p_expected_head:headId,p_actor:actor,p_initial_child:initialChild});
 if(result.error)throw Error(result.error.message);
 return r.publication;
}
