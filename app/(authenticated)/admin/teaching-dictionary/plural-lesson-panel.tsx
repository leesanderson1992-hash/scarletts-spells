import {pluralDefinition,type PluralSkill} from '@/lib/adle/plurals/definition';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {loadReviewedMeaningBundles} from '@/lib/teaching-dictionary-manager/multi-sense-export';
import {pluralNativeWorkbookEnabled} from '@/lib/teaching-dictionary-manager/plural-staging-scope';
import {PLURAL_S_SKILL} from '@/lib/adle/plurals/contracts';
import {savePluralLessonChoices} from './plural-lesson-actions';

export async function PluralLessonPanel({wordId,skill=PLURAL_S_SKILL}:{wordId:string;skill?:PluralSkill}){
 if(!pluralNativeWorkbookEnabled(skill))return null;
 const config=pluralDefinition(skill);
 const db=createServiceRoleClient(),[word]=await loadReviewedMeaningBundles(db,[wordId]);if(!word)return null;
 const choices=await db.from(config.choices).select('sense_id,relationship_id,singular_sort_eligible').eq('environment_key','staging').eq('canonical_word_id',wordId);
 if(choices.error)throw Error('Could not read the plural lesson choices.');
 const baseWord=await db.from('canonical_teaching_dictionary_words').select('id,display_word').eq('normalised_word',(config.ending==='ies'?word.displayWord.slice(0,-3)+'y':word.displayWord.slice(0,-config.ending.length)).toLowerCase()).eq('dialect_code','en-GB').eq('row_status','active').maybeSingle();
 if(baseWord.error)throw Error('Could not read the complete singular base.');
 const [base]=baseWord.data?await loadReviewedMeaningBundles(db,[baseWord.data.id]):[];
 const nouns=word.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&word.analyses.some(a=>a.senseId===s.id)),bases=base?.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&base.analyses.some(a=>a.senseId===s.id))??[];
 const selected=choices.data.length===1?choices.data[0]:null;
 const relation=selected?await db.from('teaching_dictionary_plural_form_versions').select('base_sense_id').eq('id',selected.relationship_id).single():null;
 return <section className="space-y-3 rounded-lg border p-4"><h2 className="text-lg font-semibold">{config.label} lesson choices</h2>
 <p>Reuse the approved Dictionary facts. Choose the noun partners and whether the singular can be used as a counting example.</p>
 {!base||!bases.length?<p>Review the complete singular noun in the Dictionary before saving these lesson choices.</p>:<form action={savePluralLessonChoices} className="grid gap-3">
 <input type="hidden" name="skill" value={skill}/><input type="hidden" name="word_id" value={wordId}/><input type="hidden" name="source_revision" value={word.sourceSenseReviewedAt}/><input type="hidden" name="base" value={base.displayWord}/>
 <label>Plural noun meaning <select name="sense_id" required defaultValue={selected?.sense_id??(nouns.length===1?nouns[0].id:'')} className="block w-full rounded border p-2"><option value="">Choose the plural noun meaning</option>{nouns.map(s=><option key={s.id} value={s.id}>{s.definition}</option>)}</select></label>
 <label>Complete singular: {base.displayWord}<select name="base_sense" required defaultValue={relation?.data?.base_sense_id??(bases.length===1?bases[0].id:'')} className="block w-full rounded border p-2"><option value="">Choose the singular noun meaning</option>{bases.map(s=><option key={s.id} value={s.id}>{s.definition}</option>)}</select></label>
 <p>Meaning activity: Match singular to plural.</p>
 <label>Use the singular as a counting example <select name="singular_sort" required defaultValue={selected?selected.singular_sort_eligible?'Yes':'No':''} className="block rounded border p-2"><option value="">Choose Yes or No</option><option>Yes</option><option>No</option></select></label>
 <button className="justify-self-start rounded bg-[var(--scarlett)] px-4 py-2 font-semibold">Save plural lesson choices</button></form>}</section>;
}
