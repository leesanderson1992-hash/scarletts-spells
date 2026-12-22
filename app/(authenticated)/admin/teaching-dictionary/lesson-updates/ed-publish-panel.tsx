import {requireAdminUser} from '@/lib/admin/access';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {loadEdPublication} from '@/lib/teaching-dictionary-manager/ed-staging-release';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {PublicationForm} from './publication-form';
import {publishEdLesson} from './ed-actions';
import {scopeEdBulkReview} from '@/lib/teaching-dictionary-manager/ed-bulk-review-scope';
export async function EdPublishPanel({skill}:{skill:string}){
 const actor=await requireAdminUser(),db=createServiceRoleClient();const [update,children]=await Promise.all([loadEdPublication(db),resolveAdleRouteActivationEnvironment()==='staging'?db.from('children').select('id,first_name').eq('parent_user_id',actor.id).eq('is_archived',false).order('first_name'):Promise.resolve({data:[],error:null})]);if(children.error)throw Error('Could not load staging test learners.');
 const selected=scopeEdBulkReview(skill,update);
 return <section className="space-y-3 rounded-lg border p-4"><h3 className="font-semibold">Publish the shared -ed ending sounds lesson</h3><p>This sound: {selected.words.length} ready target spellings · {selected.blocked.length} blocked.</p>
 <p>Publish updates the shared lesson across all three sounds ({update.words.length} ready spellings and {update.contrasts.length} approved contrasts). Each target keeps its own sound micro-skill.</p>
 {update.blockers.length>0&&<ul>{update.blockers.map(b=><li key={b}>{b}</li>)}</ul>}
 <PublicationForm action={publishEdLesson} skill={skill} className="space-y-3"><input type="hidden" name="skill" value={skill}/><input type="hidden" name="fingerprint" value={update.fingerprint}/>
 {update.environment==='staging'&&<fieldset className="space-y-2"><legend className="font-semibold">Staging test learners</legend>{children.data.map(c=><label key={c.id} className="flex gap-2"><input name="child_id" type="checkbox" value={c.id}/>{c.first_name}</label>)}</fieldset>}
 <button disabled={update.blockers.length>0} className="rounded-lg bg-[var(--scarlett)] px-4 py-2 font-semibold text-white disabled:opacity-50">Publish ready words</button></PublicationForm>
 {selected.blocked.length>0&&<details><summary>Words still blocked for this sound</summary><ul>{selected.blocked.map(b=><li key={b.wordId+':'+b.skill}>{b.word}: {b.reason}</li>)}</ul></details>}</section>;
}
