import {pluralDefinition,type PluralSkill} from '@/lib/adle/plurals/definition';
import {requireAdminUser} from '@/lib/admin/access';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {loadPluralPublication} from '@/lib/teaching-dictionary-manager/plural-staging-release';
import {PLURAL_S_SKILL} from '@/lib/adle/plurals/contracts';
import {PublicationForm} from './publication-form';
import {publishPlural} from './plural-actions';
export async function PluralPublishPanel({skill=PLURAL_S_SKILL}:{skill?:PluralSkill}){
 const config=pluralDefinition(skill);
 const actor=await requireAdminUser(),db=createServiceRoleClient(),update=await loadPluralPublication(db,skill);
 const staging=update.environment==='staging',ids=staging?((skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'?process.env.ADLE_IRREGULAR_PLURAL_STAGING_CHILD_IDS:skill==='D4_INF_PLURALS_VES'?process.env.ADLE_PLURAL_VES_STAGING_CHILD_IDS:skill==='D4_INF_PLURALS_IES'?process.env.ADLE_PLURAL_IES_STAGING_CHILD_IDS:skill==='D4_INF_PLURALS_ES'?process.env.ADLE_PLURAL_ES_STAGING_CHILD_IDS:process.env.ADLE_PLURAL_S_STAGING_CHILD_IDS)??'').split(',').filter(Boolean):[];
 const children=ids.length?await db.from('children').select('id,first_name').in('id',ids).eq('parent_user_id',actor.id).eq('is_archived',false).order('first_name'):{data:[],error:null};
 if(children.error)throw Error('Could not load the configured staging test learners.');
 return <section className="space-y-3 rounded-lg border p-4"><h3 className="font-semibold">Publish {config.label} on {update.environment}</h3>
 <p>{update.words.length} ready target spellings · {update.blocked.length} blocked. Each lesson uses six words through the approved seven-stage sequence.</p>
 {update.blockers.length>0&&<ul>{update.blockers.map(b=><li key={b}>{b}</li>)}</ul>}
 {staging&&!children.data.length&&<p>Configure the disposable staging test learners before Publish.</p>}
 <PublicationForm action={publishPlural} skill={skill} className="space-y-3"><input type="hidden" name="skill" value={skill}/><input type="hidden" name="fingerprint" value={update.fingerprint}/>
 {staging&&<fieldset className="space-y-2"><legend className="font-semibold">Staging test learners</legend>{children.data.map(c=><label key={c.id} className="flex gap-2"><input name="child_id" type="checkbox" value={c.id}/>{c.first_name}</label>)}</fieldset>}
 <button disabled={update.blockers.length>0||(staging&&!children.data.length)} className="rounded-lg bg-[var(--scarlett)] px-4 py-2 font-semibold text-white disabled:opacity-50">Publish ready words</button></PublicationForm>
 {update.blocked.length>0&&<details><summary>Words still blocked</summary><ul>{update.blocked.map(b=><li key={b.wordId}>{b.word}: {b.reason}</li>)}</ul></details>}</section>;
}
