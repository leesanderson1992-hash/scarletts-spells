import { canonicalSnapshotJson } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import type { SpecialistSnapshotV3ValidationContext } from '@/lib/adle/composable-lesson/specialist-snapshot-v3-validator';
import type { SpecialistSnapshotV3ValidationResult } from '@/lib/adle/composable-lesson/specialist-snapshot-v3-contracts';
import { validateGreekRootSnapshotV3, greekAssignmentItems, type CompiledGreekRootSnapshotV3 } from './greek-root-snapshot';
/** Discriminator only; every consumer must still run the exact validator. */
export function isGreekRootSnapshotV3(value:unknown):value is CompiledGreekRootSnapshotV3{
  return !!value && typeof value==='object' && (value as CompiledGreekRootSnapshotV3).snapshotSchemaVersion===3 && (value as CompiledGreekRootSnapshotV3).route?.routeId==='greek_root_word_lab';
}
export function validateGreekRootRuntimeSnapshotV3(value:unknown,context:SpecialistSnapshotV3ValidationContext={}):SpecialistSnapshotV3ValidationResult{
  const bad=():SpecialistSnapshotV3ValidationResult=>({ok:false,blockers:[{code:'specialist_payload_mismatch'}]});
  try{
    if(context.assignmentGenerationSource!==undefined && context.assignmentGenerationSource!=='adle_composer_v1')return bad();
    const checked=validateGreekRootSnapshotV3(value,{lessonRouteMetadata:context.lessonRouteMetadata});
    if(!checked.ok)return bad();
    const s=checked.snapshot;
    if(context.items!==undefined){
      const expected=greekAssignmentItems(s.payload.resolvedLesson,{childId:s.assignment.childId,parentUserId:s.assignment.parentUserId,date:s.assignment.date}).map(i=>({sourceEntityId:i.sourceEntityId,position:i.position,sectionKey:i.metadata.sectionKey,canonicalWordId:i.metadata.canonicalWordId,templateKey:i.templateKey,targetWord:i.targetWord,promptData:i.promptData,metadata:i.metadata}));
      if(canonicalSnapshotJson(context.items)!==canonicalSnapshotJson(expected))return {ok:false,blockers:[{code:'specialist_item_binding_mismatch'}]};
    }
    return {ok:true,snapshot:s};
  }catch{return bad();}
}
