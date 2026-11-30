import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AssignmentHeaderDraft } from '@/lib/adle/assignment-persistence';
import type { IsoDate } from '@/lib/adle/review-scheduler';
import type { LearningItemFact } from '@/lib/adle/learning-items';
import { canonicalSnapshotJson } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import { GREEK_ROOT_SKILL, prepareCanonicalGreekRootLesson } from '@/lib/adle/morphology/greek-root-canonical';
import { compileGreekRootSnapshotV3, type GreekReleaseBinding } from '@/lib/adle/morphology/greek-root-snapshot';
import type { GreekDictionaryClosure } from './greek-root-canonical-loader';
/** Read/compile/preflight only. Does not create an assignment or activate a route. */
export async function prepareGreekRootAssignment(input:{client:SupabaseClient;childId:string;parentUserId:string;date:string;environmentKey:string;microSkillKey:string;learningItems:readonly LearningItemFact[]}){
  const blocked=(reason:string)=>({status:'blocked' as const,reason});
  if(input.microSkillKey!==GREEK_ROOT_SKILL)return blocked('greek_skill_mismatch');
  const context=await input.client.rpc('adle_greek_assignment_context_v1',{p_child:input.childId,p_parent:input.parentUserId,p_environment:input.environmentKey});
  if(context.error)return blocked('greek_release_context_unavailable');
  const value=context.data as {status:string;reason?:string;closure:GreekDictionaryClosure;teaching:unknown;release:GreekReleaseBinding};
  if(value?.status!=='ready')return blocked(value?.reason??'greek_release_context_invalid');
  try{
    const c=value.closure;
    const prepared=prepareCanonicalGreekRootLesson({sourceClass:c.sourceClass,assignmentKey:`greek-root:${input.childId}:${input.date}`,childId:input.childId,families:c.families,words:c.words,roster:c.roster,learningItems:input.learningItems});
    if(prepared.status!=='ready')return prepared;
    const compiled=compileGreekRootSnapshotV3({lesson:prepared.lesson,assignment:{childId:input.childId,parentUserId:input.parentUserId,date:input.date},release:value.release});
    if(canonicalSnapshotJson(value.teaching)!==canonicalSnapshotJson(compiled.snapshot.payload.teaching))return blocked('greek_frozen_teaching_changed');
    const checked=await input.client.rpc('assert_adle_greek_assignment_v1',{p_snapshot:compiled.snapshot,p_metadata:compiled.lessonRouteMetadata,p_items:compiled.items,p_child:input.childId,p_parent:input.parentUserId,p_date:input.date});
    if(checked.error)return blocked('greek_assignment_authority_changed');
    const header:AssignmentHeaderDraft={childId:input.childId,parentUserId:input.parentUserId,assignmentDate:input.date as IsoDate,title:'ADLE Daily Plan',status:'pending',targetWords:compiled.snapshot.words.map(w=>w.displayWord),reviewWords:[],assignmentGenerationSource:'adle_composer_v1',lessonRouteMetadata:compiled.lessonRouteMetadata};
    return {status:'ready' as const,header,...compiled};
  }catch{return blocked('greek_assignment_context_invalid');}
}
