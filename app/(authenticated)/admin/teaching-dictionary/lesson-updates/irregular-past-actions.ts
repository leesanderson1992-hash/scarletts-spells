'use server';
import {requireAdminUser} from '@/lib/admin/access';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {publishIrregularPastLesson} from '@/lib/teaching-dictionary-manager/irregular-past-staging-release';
import {isIrregularPastSkill} from '@/lib/adle/irregular-past/contracts';
import {finishDictionaryPublication} from '@/lib/teaching-dictionary-manager/publication-action-response';
export async function publishIrregularPast(form:FormData){
 const actor=await requireAdminUser(),skill=String(form.get('skill')),href=`/admin/teaching-dictionary/lesson-updates?skill=${encodeURIComponent(skill)}&view=preview`;
 try{if(!isIrregularPastSkill(skill))throw Error('Choose the irregular past lesson.');await publishIrregularPastLesson(createServiceRoleClient(),actor.id,String(form.get('fingerprint')),form.getAll('child_id').map(String));}
 catch(error){return finishDictionaryPublication(form,{href,error:error instanceof Error?error.message:'Could not publish this lesson.'},[]);}
 return finishDictionaryPublication(form,{href,published:1},['/admin/teaching-dictionary/lesson-updates','/admin/adle-lesson-readiness']);
}
