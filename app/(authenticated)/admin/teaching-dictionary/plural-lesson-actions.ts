'use server';
import {redirect} from 'next/navigation';
import {revalidateTag} from 'next/cache';
import {requireAdminUser} from '@/lib/admin/access';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {pluralNativeWorkbookEnabled} from '@/lib/teaching-dictionary-manager/plural-staging-scope';
import {PLURAL_S_SKILL} from '@/lib/adle/plurals/contracts';
import {loadReviewedMeaningBundles} from '@/lib/teaching-dictionary-manager/multi-sense-export';
import {savePluralChoice} from '@/lib/teaching-dictionary-manager/plural-choices';
import {saveBulkSkillApprovalsAsActor} from '@/lib/teaching-dictionary-manager/bulk-approval-service';
import {TEACHING_DICTIONARY_EVIDENCE_TAG} from '@/lib/teaching-dictionary-manager/evidence-authority';

export async function savePluralLessonChoices(form:FormData){
 const actor=await requireAdminUser(),id=String(form.get('word_id')),db=createServiceRoleClient();let error='';
 try{
  const skill=String(form.get('skill')||PLURAL_S_SKILL);
  if(!pluralNativeWorkbookEnabled(skill))throw Error('Regular plural choices are not enabled in this environment.');
  const [word]=await loadReviewedMeaningBundles(db,[id]);
  if(!word||word.sourceSenseReviewedAt!==form.get('source_revision'))throw Error('The approved facts changed. Reload before saving these choices.');
  const senseId=String(form.get('sense_id')),context=(skill==='D4_INF_PLURALS_VES'||skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS')?String(form.get('base_context')??'').split('|'):null,base=context?.[0]??String(form.get('base')),baseSense=context?.[1]??String(form.get('base_sense'));
  await savePluralChoice(db,actor.id,word,senseId,{plural_teaching_base:base,plural_base_sense:baseSense,plural_meaning_activity:'match_only',plural_singular_sort:String(form.get('singular_sort')) as 'Yes'|'No',...(skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'?{plural_accept_regular_variant:String(form.get('accept_regular_variant')) as 'Yes'|'No',plural_number_use:String(form.get('number_use')) as 'Plural only'|'Singular and plural',plural_context_sentence:String(form.get('plural_sentence')),plural_context_target_position:String(form.get('plural_position')),plural_regular_variant:String(form.get('regular_variant')) as 'None'|'Singular + s'|'Singular + es'}:{}),...(skill==='D4_INF_PLURALS_VES'?{plural_accept_s_variant:String(form.get('accept_s_variant')) as 'Yes'|'No'}:{})},skill);
  const result=await saveBulkSkillApprovalsAsActor({microSkillKey:skill,applyWordIds:[id],excludeWordIds:[],clearWordIds:[],deassignWordIds:[],senseIds:{[id]:senseId},requestId:crypto.randomUUID(),sourceKind:'teaching_dictionary_import',allowReassignment:false},actor.id);
  if(!result.ok)throw Error(result.blocked[0]?.reason??result.error??'The current assignment decision blocks this word.');
  revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG,{expire:0});
 }catch(cause){error=cause instanceof Error?cause.message:'Could not save the lesson choices.';}
 redirect(`/admin/teaching-dictionary/${encodeURIComponent(id)}?${new URLSearchParams(error?{error}:{saved:'Plural lesson choices saved'})}`);
}
