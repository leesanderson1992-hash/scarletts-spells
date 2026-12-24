import {requireAdminUser} from '@/lib/admin/access';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {loadIrregularPastPublication} from '@/lib/teaching-dictionary-manager/irregular-past-staging-release';
import {IRREGULAR_PAST_SKILL} from '@/lib/adle/irregular-past/contracts';
import {PublicationForm} from './publication-form';
import {publishIrregularPast} from './irregular-past-actions';
export async function IrregularPastPublishPanel(){
 const actor=await requireAdminUser(),db=createServiceRoleClient();const update=await loadIrregularPastPublication(db),children=update.environment==='staging'?await db.from('children').select('id,first_name').eq('parent_user_id',actor.id).eq('is_archived',false).order('first_name'):{data:[],error:null};if(children.error)throw Error('Could not load test learners.');
 return <section className="space-y-3 rounded-lg border p-4"><h3 className="font-semibold">Publish the irregular past lesson{update.environment==='staging'?' on staging':''}</h3><p>{update.words.length} ready target spellings · {update.blocked.length} blocked. Six words per lesson; one rotating published regular contrast.</p>
 {update.blockers.length>0&&<ul>{update.blockers.map(b=><li key={b}>{b}</li>)}</ul>}
 <PublicationForm action={publishIrregularPast} skill={IRREGULAR_PAST_SKILL} className="space-y-3"><input type="hidden" name="skill" value={IRREGULAR_PAST_SKILL}/><input type="hidden" name="fingerprint" value={update.fingerprint}/>{update.environment==='staging'&&<fieldset className="space-y-2"><legend className="font-semibold">Staging test learners</legend>{children.data.map(c=><label key={c.id} className="flex gap-2"><input name="child_id" type="checkbox" value={c.id}/>{c.first_name}</label>)}</fieldset>}<button disabled={update.blockers.length>0} className="rounded-lg bg-[var(--scarlett)] px-4 py-2 font-semibold text-white disabled:opacity-50">Publish ready words</button></PublicationForm>
 {update.blocked.length>0&&<details><summary>Words still blocked</summary><ul>{update.blocked.map(b=><li key={b.wordId}>{b.word}: {b.reason}</li>)}</ul></details>}</section>;
}
