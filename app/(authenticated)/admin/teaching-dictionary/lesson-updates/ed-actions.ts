'use server';
import {requireAdminUser} from '@/lib/admin/access';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {publishEdStagingLesson} from '@/lib/teaching-dictionary-manager/ed-staging-release';
import {isEdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import {finishDictionaryPublication} from '@/lib/teaching-dictionary-manager/publication-action-response';
export async function publishEdLesson(form:FormData){
 const actor=await requireAdminUser(),skill=String(form.get('skill')),href=`/admin/teaching-dictionary/lesson-updates?skill=${encodeURIComponent(skill)}&view=preview`;
 try{if(!isEdSoundSkill(skill))throw Error('Choose an -ed sound skill.');await publishEdStagingLesson(createServiceRoleClient(),actor.id,String(form.get('fingerprint')),form.getAll('child_id').map(String));}
 catch(error){return finishDictionaryPublication(form,{href,error:error instanceof Error?error.message:'Could not publish the shared lesson.'},[]);}
 return finishDictionaryPublication(form,{href,published:1},['/admin/teaching-dictionary/lesson-updates','/admin/adle-lesson-readiness']);
}
