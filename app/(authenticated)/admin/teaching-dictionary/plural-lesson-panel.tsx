import {pluralDefinition,type PluralSkill} from '@/lib/adle/plurals/definition';
import {createServiceRoleClient} from '@/lib/supabase/service-role';
import {loadReviewedMeaningBundles} from '@/lib/teaching-dictionary-manager/multi-sense-export';
import {pluralNativeWorkbookEnabled,requirePluralReviewEnvironment} from '@/lib/teaching-dictionary-manager/plural-staging-scope';
import {PLURAL_S_SKILL} from '@/lib/adle/plurals/contracts';
import {savePluralLessonChoices} from './plural-lesson-actions';

export async function PluralLessonPanel({wordId,skill=PLURAL_S_SKILL}:{wordId:string;skill?:PluralSkill}){
 if(!pluralNativeWorkbookEnabled(skill))return null;
 const config=pluralDefinition(skill);
 const db=createServiceRoleClient(),[word]=await loadReviewedMeaningBundles(db,[wordId]);if(!word)return null;
 const choices=await db.from(config.choices).select('*').eq('environment_key',requirePluralReviewEnvironment()).eq('canonical_word_id',wordId);
 if(choices.error)throw Error('Could not read the plural lesson choices.');
 const selected=choices.data.length===1?choices.data[0]:null;
 const relation=selected?await db.from('teaching_dictionary_plural_form_versions').select('base_sense_id,base_word_id,noun_number_forms').eq('id',selected.relationship_id).single():null;
 const candidates=config.ending==='irregular'?[...new Set(word.analyses.flatMap(a=>a.parts.filter(p=>p.kind==='base').map(p=>p.sourceText)))]:config.ending==='ves'?[word.displayWord.slice(0,-3)+'f',word.displayWord.slice(0,-3)+'fe']:[config.ending==='ies'?word.displayWord.slice(0,-3)+'y':word.displayWord.slice(0,-config.ending.length)];
 const baseWords=await db.from('canonical_teaching_dictionary_words').select('id,display_word').in('normalised_word',candidates.map(w=>w.toLowerCase())).eq('dialect_code','en-GB').eq('row_status','active');
 if(baseWords.error)throw Error('Could not read the complete singular base.');
 const baseBundles=baseWords.data.length?await loadReviewedMeaningBundles(db,baseWords.data.map(w=>w.id)):[];
 const [base]=baseBundles.filter(b=>relation?.data?b.wordId===relation.data.base_word_id:true);
 const nouns=word.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&word.analyses.some(a=>a.senseId===s.id)),bases=base?.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&base.analyses.some(a=>a.senseId===s.id))??[];
 const contexts=baseBundles.flatMap(b=>b.senseSet.senses.filter(s=>s.partOfSpeech==='noun'&&b.analyses.some(a=>a.senseId===s.id)).map(s=>({value:b.displayWord+'|'+s.id,label:b.displayWord+' — '+s.definition,selected:relation?.data?.base_word_id===b.wordId&&relation.data.base_sense_id===s.id})));
 return <section className="space-y-3 rounded-lg border p-4"><h2 className="text-lg font-semibold">{config.label} lesson choices</h2>
 <p>Reuse the approved Dictionary facts. Choose the noun partners and whether the singular can be used as a counting example.</p>
 {!base||!bases.length?<p>Review the complete singular noun in the Dictionary before saving these lesson choices.</p>:<form action={savePluralLessonChoices} className="grid gap-3">
 <input type="hidden" name="skill" value={skill}/><input type="hidden" name="word_id" value={wordId}/><input type="hidden" name="source_revision" value={word.sourceSenseReviewedAt}/>{!['ves','irregular'].includes(config.ending)?<input type="hidden" name="base" value={base.displayWord}/>:null}
 <label>Plural noun meaning <select name="sense_id" required defaultValue={selected?.sense_id??(nouns.length===1?nouns[0].id:'')} className="block w-full rounded border p-2"><option value="">Choose the plural noun meaning</option>{nouns.map(s=><option key={s.id} value={s.id}>{s.definition}</option>)}</select></label>
 {(config.ending==='ves'||config.ending==='irregular')?<label>Complete singular and noun meaning<select name="base_context" required defaultValue={contexts.find(c=>c.selected)?.value??(contexts.length===1?contexts[0].value:'')} className="block w-full rounded border p-2"><option value="">Choose the singular noun meaning</option>{contexts.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></label>:<label>Complete singular: {base.displayWord}<select name="base_sense" required defaultValue={relation?.data?.base_sense_id??(bases.length===1?bases[0].id:'')} className="block w-full rounded border p-2"><option value="">Choose the singular noun meaning</option>{bases.map(s=><option key={s.id} value={s.id}>{s.definition}</option>)}</select></label>}
 {config.ending==='ves'?<label>Also accept the singular + s spelling<select name="accept_s_variant" required defaultValue={selected?(selected.accepted_spellings?.length?'Yes':'No'):''} className="block rounded border p-2"><option value="">Choose Yes or No</option><option>Yes</option><option>No</option></select></label>:null}
 {config.ending==='irregular'?<><label>This noun spelling can be<select name="number_use" required defaultValue={relation?.data?.noun_number_forms?.singular?.includes(word.displayWord)?'Singular and plural':'Plural only'} className="block rounded border p-2"><option>Plural only</option><option>Singular and plural</option></select></label><label>Plural dictation sentence<input name="plural_sentence" required defaultValue={relation?.data?.noun_number_forms?.context?.sentence??nouns[0]?.dictationSentence??''} className="block w-full rounded border p-2"/></label><label>Plural sentence target position (starting at 1)<input name="plural_position" type="number" min="1" required defaultValue={(relation?.data?.noun_number_forms?.context?.targetTokenIndex??nouns[0]?.dictationTargetTokenIndex??0)+1} className="block rounded border p-2"/></label><label>Also accept the alternative in Cover Check and Dictation<select name="accept_regular_variant" required defaultValue={selected?.accepted_spellings?.length?'Yes':'No'} className="block rounded border p-2"><option>No</option><option>Yes</option></select></label><label>Accepted regular plural alternative<select name="regular_variant" required defaultValue={selected?.regular_variant??'None'} className="block rounded border p-2"><option>None</option><option>Singular + s</option><option>Singular + es</option></select></label></>:null}
 <p>Meaning activity: Match singular to plural.</p>
 <label>Use the singular as a counting example <select name="singular_sort" required defaultValue={selected?selected.singular_sort_eligible?'Yes':'No':''} className="block rounded border p-2"><option value="">Choose Yes or No</option><option>Yes</option><option>No</option></select></label>
 <button className="justify-self-start rounded bg-[var(--scarlett)] px-4 py-2 font-semibold">Save plural lesson choices</button></form>}</section>;
}
