import 'server-only';
import { canonicalSnapshotJson } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadCanonicalGreekRootFacts, type GreekDictionaryClosure } from '@/lib/adle/loaders/greek-root-canonical-loader';
import type { GreekRootRosterBinding } from '@/lib/adle/morphology/greek-root-canonical';
import type { GreekCompilerAssessment, GreekRootLessonRow } from '@/lib/teaching-dictionary-manager/greek-root-lesson-review';

/** Read-only reviewed pool readiness. Publication and activation require their own ledgers. */
export async function assessNativeGreekRootPool(db: SupabaseClient, rows: readonly GreekRootLessonRow[], morphologyIds: ReadonlyMap<string,string>, environment?:'local'|'staging'|'production',publishedPool?:GreekDictionaryClosure|null) {
 const compiler=new Map<string,GreekCompilerAssessment>();
 const candidates=rows.filter(r=>r.canonicalVerified&&r.effectiveMeaningAssigned&&!r.excluded&&r.families.length>0&&r.senseId);
 const roster:GreekRootRosterBinding[]=[];
 for(const row of candidates){
  for(const link of row.familyComponents)if(row.families.some(f=>f.approved&&f.familyKey===link.familyKey))roster.push({canonicalWordId:row.id,senseId:row.senseId!,familyKey:link.familyKey,componentPartId:link.componentPartId});
 }
 let observedClosure:GreekDictionaryClosure|undefined;
 let issue='';let eligibleKeys=new Set<string>();
 if(candidates.length<5||roster.length<5)issue='The lesson needs five verified, meaning-assigned words across one or two reviewed families.';
 else try{
  const c=await loadCanonicalGreekRootFacts(db,roster);
  if(c.words.some(word=>{
   const row=candidates.find(r=>r.id===word.canonicalWordId&&r.senseId===word.senseId);if(!row)return true;
   const sense=row.bundle?.senseSet.senses.find(s=>s.id===row.senseId),pronunciation=row.bundle?.senseSet.pronunciations.find(p=>p.id===sense?.pronunciationId),analysis=row.bundle?.analyses.find(a=>a.senseId===row.senseId);
   const saved={definition:word.definition,partOfSpeech:word.partOfSpeech,pronunciationId:word.pronunciationId,ipa:word.ipa,spokenSyllableCount:word.spokenSyllableCount,stressPattern:word.stressPattern,sentence:word.sentence,targetTokenIndex:word.targetTokenIndex,parts:word.parts,joins:word.joins,transformations:word.transformations,wordSum:word.wordSum,...(word.rootAncestry?{rootAncestry:word.rootAncestry}:{}),...(word.rootWrittenForms?{rootWrittenForms:word.rootWrittenForms}:{})};
   const observed={definition:sense?.definition,partOfSpeech:sense?.partOfSpeech,pronunciationId:sense?.pronunciationId,ipa:pronunciation?.ipa,spokenSyllableCount:pronunciation?.spokenSyllableCount,stressPattern:pronunciation?.stressPattern,sentence:sense?.dictationSentence,targetTokenIndex:sense?.dictationTargetTokenIndex,parts:analysis?.parts,joins:analysis?.joins,transformations:analysis?.transformations,wordSum:analysis?.wordSum,...(row.rootAncestry.length?{rootAncestry:row.rootAncestry}:{}),...(row.rootWrittenForms.length?{rootWrittenForms:row.rootWrittenForms}:{})};
   return word.spelling!==row.word||word.morphologyId!==morphologyIds.get(`${row.id}:${row.senseId}`)||Date.parse(word.reviewedAt)!==Date.parse(row.bundle?.sourceSenseReviewedAt??'')||canonicalSnapshotJson(saved)!==canonicalSnapshotJson(observed);
  })||c.families.some(f=>!candidates.some(r=>r.families.some(observed=>observed.familyKey===f.familyKey&&observed.revision===f.revision&&observed.rootWordId===f.rootWordId&&observed.rootSenseId===f.rootSenseId&&observed.meaning===f.meaning&&observed.root===f.root&&observed.origin===f.origin))))issue='The saved source changed during the lesson check. Refresh before preparing a release.';
  else{
   observedClosure=c;
   const eligible=c.families.filter(f=>new Set(c.roster.filter(r=>r.familyKey===f.familyKey).map(r=>r.canonicalWordId)).size>=1);
   eligibleKeys=new Set(eligible.filter(a=>eligible.some(b=>new Set(c.roster.filter(r=>r.familyKey===a.familyKey||r.familyKey===b.familyKey).map(r=>r.canonicalWordId)).size>=5)).map(f=>f.familyKey));
  }
 }catch{issue='The native lesson dictionary check is unavailable or its saved source has changed. Refresh after lesson setup is installed.';}
 const active=environment&&observedClosure?(publishedPool===undefined?await readActiveGreekPool(db,environment):publishedPool):null;
 for(const row of rows){
  const ready=!issue&&candidates.includes(row)&&row.familyKeys.some(k=>eligibleKeys.has(k));
  compiler.set(row.id,{status:ready?'ready':'blocked',issues:ready?[]:[issue||(candidates.includes(row)?'This exact root family needs a suitable five-word lesson pool.':'Save and verify this meaning and its exact current root-family links before lesson admission.')],sourceFingerprint:row.sourceFingerprint,compilerRevision:'greek_root_word_lab:v1:reviewed-root-pool',publishedSourceFingerprint:ready&&active&&observedClosure&&active.roster.some(r=>r.canonicalWordId===row.id&&r.senseId===row.senseId&&row.familyKeys.includes(r.familyKey))&&canonicalSnapshotJson(active.words.find(w=>w.canonicalWordId===row.id&&w.senseId===row.senseId))===canonicalSnapshotJson(observedClosure.words.find(w=>w.canonicalWordId===row.id&&w.senseId===row.senseId))?row.sourceFingerprint:null});
 }
 return compiler;
}

/** Observe actual enabled, current activation plus fresh governed package; no inferred publication. */
export async function readActiveGreekPool(db:SupabaseClient,environment:'local'|'staging'|'production'):Promise<GreekDictionaryClosure|null>{
 try{
  const head=await db.from('adle_route_activation_heads').select('current_revision_id').eq('environment_key',environment).eq('route_id','greek_root_word_lab').eq('route_version','v1').eq('micro_skill_key','D4_MOR_ROOTS_COMMON_GREEK_ROOTS').maybeSingle();
  if(head.error||!head.data?.current_revision_id)return null;
  const revision=await db.from('adle_route_activation_revisions').select('id,release_manifest_id,release_manifest_sha256,dependency_fingerprint,activation_status').eq('id',head.data.current_revision_id).maybeSingle();
  if(revision.error||revision.data?.activation_status!=='enabled')return null;
  const r=revision.data;
  const context=await db.rpc('adle_greek_release_context_v1',{p_release_id:r.release_manifest_id,p_require_fresh:true});
  if(context.error||!context.data?.closure)return null;
  const current=await db.rpc('adle_route_activation_revision_is_current_v2',{p_activation_revision_id:r.id,p_release_manifest_id:r.release_manifest_id,p_release_manifest_sha256:r.release_manifest_sha256,p_dependency_fingerprint:r.dependency_fingerprint});
  return !current.error&&current.data===true?context.data.closure as GreekDictionaryClosure:null;
 }catch{return null;}
}
