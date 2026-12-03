import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {WordDraftPayload} from './contracts';
import type {PrefixWorkbookDetails} from './prefix-workbook-draft';
import type {PrefixWorkbookSkill} from './prefix-workbook';
import {ingReviewEnvironment} from './ing-staging-scope';
import {loadDynamicPrefixProfiles} from '@/lib/adle/morphology/dynamic-prefix-profile-loader';
import {loadPublishedPrefixPayloads} from './lesson-revalidation-source';
import {revalidateLessonFacts,type LessonRevalidationBundle} from './lesson-fact-revalidation';

/** Load once per workbook/skill. An old draft alone cannot establish Active. */
export async function loadActivePrefixImportPayloads(db:SupabaseClient,skill:PrefixWorkbookSkill){
 const [runtime,raw]=await Promise.all([
  loadDynamicPrefixProfiles(db,'00000000-0000-4000-8000-000000000001',{
   microSkillKeys:[skill],allowStagingProfiles:ingReviewEnvironment()==='staging'}),
  db.from('canonical_teaching_dictionary_prefix_profiles')
   .select('canonical_teaching_dictionary_prefix_members(canonical_word_id,source_metadata)')
   .eq('micro_skill_key',skill).eq('row_status','active').maybeSingle(),
 ]);
 if(raw.error)throw Error('Could not check the current published prefix words. Retry the saved review.');
 const profile=runtime.profiles.find(p=>p.microSkillKey===skill);
 if(!profile)return new Map<string,WordDraftPayload>();
 const published=await loadPublishedPrefixPayloads(db,skill,
  (raw.data?.canonical_teaching_dictionary_prefix_members??[]).map(m=>({
   wordId:m.canonical_word_id,contentVersionId:(m.source_metadata as {contentVersionId?:string}|null)?.contentVersionId,
  })));
 return new Map([...published].filter(([id])=>profile.wordsByCanonicalId.has(id)));
}

/** An unchanged reviewed import does not need another lesson publication.
 * Include incoming level/schwa choices even before those fields are published. */
export function prefixImportAlreadyActive(bundle:LessonRevalidationBundle|undefined,
 skill:PrefixWorkbookSkill,senseId:string,published:WordDraftPayload|undefined,details?:PrefixWorkbookDetails){
 if(!bundle?.sharedLessonFacts||!published)return false;
 const shared=bundle.sharedLessonFacts;
 return revalidateLessonFacts({skill,selectedSenseId:senseId,published,bundle:{...bundle,sharedLessonFacts:{
  ...shared,ageBand:details?.ageBand||shared.ageBand,
  frequencyBand:details?.frequencyBand||shared.frequencyBand,
  complexityBand:details?.complexityBand||shared.complexityBand,
  hasSchwa:details?.hasSchwa??shared.hasSchwa,
 }}}).status==='current';
}
