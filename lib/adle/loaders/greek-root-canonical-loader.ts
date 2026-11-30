import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { canonicalSnapshotJson, fingerprintSnapshotValue } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import { validateGreekRootDictionaryFacts, type GreekRootCanonicalLessonV1, type GreekRootFamilyFact, type GreekRootRosterBinding, type GreekRootWordFact } from '@/lib/adle/morphology/greek-root-canonical';
export interface GreekDictionaryClosure {
  sourceClass:'canonical_reviewed'; families:GreekRootFamilyFact[]; words:GreekRootWordFact[]; roster:GreekRootRosterBinding[]; dictionaryFingerprint:string;
}
/** One database statement reads a consistent current closure; never promote draft IDs to authority. */
export async function loadCanonicalGreekRootFacts(client:SupabaseClient,roster:readonly GreekRootRosterBinding[]):Promise<GreekDictionaryClosure>{
  const {data,error}=await client.rpc('adle_greek_dictionary_v1',{p_roster:structuredClone(roster)});
  if(error)throw new Error('greek_dictionary_read_failed');
  const closure=data as GreekDictionaryClosure;
  if(!closure || Object.keys(closure).length!==5 || closure.sourceClass!=='canonical_reviewed' || canonicalSnapshotJson(closure.roster)!==canonicalSnapshotJson(roster) || !validateGreekRootDictionaryFacts(closure))throw new Error('greek_dictionary_closure_incomplete');
  const {dictionaryFingerprint,...body}=closure;
  if(dictionaryFingerprint!==fingerprintSnapshotValue(body))throw new Error('greek_dictionary_closure_hash_mismatch');
  return structuredClone(closure);
}
/** Fresh closure comparison belongs at publication, new assignment and save/Finish gates. */
export function greekLessonMatchesDictionary(lesson:GreekRootCanonicalLessonV1,closure:GreekDictionaryClosure):boolean{
  return lesson.sourceClass==='canonical_reviewed' && canonicalSnapshotJson(lesson.facts)===canonicalSnapshotJson({families:closure.families,words:closure.words}) && canonicalSnapshotJson(lesson.roster)===canonicalSnapshotJson(closure.roster);
}
