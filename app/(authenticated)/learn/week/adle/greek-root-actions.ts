"use server";
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { createGreekSessionService } from '@/lib/adle/morphology/greek-root-session-service';
async function sessionForRequest(){
 const userClient=await createClient();
 return createGreekSessionService({
  currentUser:async()=>{const {data:{user}}=await userClient.auth.getUser();return user?{id:user.id}:null;},
  ownedAssignment:async(userId,assignmentId)=>{
   const {data,error}=await userClient.from('daily_assignments').select('child_id,parent_user_id,assignment_date,compiled_lesson_snapshot,lesson_route_metadata').eq('id',assignmentId).eq('parent_user_id',userId).maybeSingle();
   return !error&&data?{childId:data.child_id,parentUserId:data.parent_user_id,date:data.assignment_date,snapshot:data.compiled_lesson_snapshot,metadata:data.lesson_route_metadata}:null;
  },
  rpc:async(name,args)=>{const {data,error}=await createServiceRoleClient().rpc(name,args);return {data,error};},
 });
}
export async function loadGreekRootSessionAction(assignmentId:string){return (await sessionForRequest()).load(assignmentId);}
export async function persistGreekRootCheckpointAction(request:unknown){return (await sessionForRequest()).save(request);}

export async function completeGreekRootLessonAction(request:unknown){
 const result=await (await sessionForRequest()).finish(request);
 revalidatePath('/learn/week/adle');revalidatePath('/learn/week');
 return result;
}
