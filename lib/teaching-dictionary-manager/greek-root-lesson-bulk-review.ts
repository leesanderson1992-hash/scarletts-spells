import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import type {GreekRootWrittenFormFact} from '@/lib/adle/morphology/greek-root-written-form';
import type {GreekRootAncestryFact} from '@/lib/adle/morphology/greek-root-ancestry';
import 'server-only';
import {currentGreekProof,type GreekProofRow} from './greek-root-current-proofs';
import { cache } from 'react';
import {loadWorkbookAffixChoices} from './workbook-affix-choices';
import { assessNativeGreekRootPool, readActiveGreekPool } from '@/lib/teaching-dictionary-manager/greek-root-native-preflight';
import type{createServiceRoleClient}from'@/lib/supabase/service-role';
import{loadTeachingDictionaryEvidenceAuthorityForWords}from'@/lib/teaching-dictionary-manager/evidence-authority';
import{loadReviewedMeaningBundles}from'@/lib/teaching-dictionary-manager/multi-sense-export';
import type{MultiSenseCsvBundle}from'@/lib/teaching-dictionary-manager/multi-sense-csv';
import{greekApprovedPilotBundles}from'@/lib/teaching-dictionary-manager/greek-root-approved-pilot';
import{ingReviewEnvironment}from'@/lib/teaching-dictionary-manager/ing-staging-scope';
import{assessGreekRootLessonReview,greekRootActiveWords,GREEK_ROOT_REVIEW_SKILL,GREEK_ROOT_REVIEW_ROUTE,type GreekReviewFamily,type GreekRootReviewInput}from'@/lib/teaching-dictionary-manager/greek-root-lesson-review';
import pilotPlan from'@/data/teaching-dictionary/greek-root-audit/greek-pilot-controlled-import-plan.json';
import ownerReceipt from'@/docs/implementation/greek-root-pm-integration-2026-11-30.json';
type Db=ReturnType<typeof createServiceRoleClient>;
type RootRow={family_key:string;revision:number;root_word_id:string;root_sense_id:string;root_text:string;origin_language:string};
type LegacyMemberRow={canonical_word_id:string;family_key:string;revision:number};
type BindingRow={canonical_word_id:string;sense_id:string};
type RequestRow={canonical_word_id:string;sense_id:string|null};
type DecisionRow={canonical_word_id:string;action:string};
type ExclusionRow={canonical_word_id:string};
type MeaningRow={family_key:string;revision:number;base_meaning:string;review_status:string;base_kind:string;canonical_base_word_id:string;canonical_base_sense_id:string};
type WordRow={id:string;display_word:string;review_status:string};
type MembershipRow=NonNullable<GreekRootReviewInput['membershipFacts']>[number]&{id:string};

async function all<T>(make:(from:number,to:number)=>PromiseLike<{data:unknown;error:unknown}>):Promise<T[]>{const rows:T[]=[];for(let from=0;from<20000;from+=500){const r=await make(from,from+499);if(r.error||!Array.isArray(r.data))throw Error('Could not read the complete Greek review queue.',{cause:r.error});rows.push(...r.data);if(r.data.length<500)return rows;}throw Error('Greek review queue exceeds the supported export bound.');}
export const loadGreekRootLessonBulkReview=cache(async (db:Db,meaningChoices?:Readonly<Record<string,string>>)=>{
 const environment=ingReviewEnvironment();if(!environment)throw Error('Greek root review is unavailable in this environment.');
 const[rootRows,bindings,decisions,exclusions,pilotWords,savedRequests,csvRequests,pairIds]=await Promise.all([
  all<RootRow>((a,b)=>db.from('teaching_dictionary_root_skill_families').select('*').eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).order('family_key').order('revision').range(a,b)),
  all<BindingRow>((a,b)=>db.from('teaching_dictionary_effective_lesson_sense_bindings').select('canonical_word_id,sense_id').eq('environment_key',environment).eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).order('canonical_word_id').order('sense_id').range(a,b)),
  all<DecisionRow>((a,b)=>db.from('teaching_dictionary_pair_latest_decisions').select('canonical_word_id,action').eq('environment_key',environment).eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).order('canonical_word_id').range(a,b)),
  all<ExclusionRow>((a,b)=>db.from('teaching_dictionary_bulk_review_exclusions').select('canonical_word_id').eq('environment_key',environment).eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).order('canonical_word_id').range(a,b)),
  db.from('canonical_teaching_dictionary_words').select('id,display_word').in('normalised_word',['biology','biography','geography','geology','geothermal']).eq('row_status','active').eq('dialect_code','en-GB'),
  all<RequestRow>((a,b)=>db.from('teaching_dictionary_lesson_review_requests').select('canonical_word_id,sense_id').eq('environment_key',environment).eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).order('canonical_word_id').order('request_id').range(a,b)),
  all<BindingRow>((a,b)=>db.from('teaching_dictionary_multi_sense_csv_skill_requests').select('canonical_word_id,sense_id').eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).order('canonical_word_id').order('request_id').range(a,b)),
  all<ExclusionRow>((a,b)=>db.from('adle_reviewed_word_skill_pairs').select('canonical_word_id').eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).eq('relationship_role','demonstrates').order('canonical_word_id').order('id').range(a,b)),
 ]);
 // Seed from indexed, language-scoped rows, then validate CURRENT membership
 // below. The global root-language view and generic queue repeatedly rebuild
 // every family history and timed out under concurrent page/export requests.
 const requests=[...savedRequests,...csvRequests];
 const activePool=await readActiveGreekPool(db,environment);
 if(pilotWords.error)throw Error('Could not read current pilot identities.');
 const latest=new Map<string,RootRow>();for(const r of rootRows)if(!latest.has(r.family_key)||latest.get(r.family_key)!.revision<r.revision)latest.set(r.family_key,r);
 const keys=[...latest.keys()];
 const [meaningRows,legacyMembers,membershipSeeds,ancestrySeeds]=keys.length?await Promise.all([
  all<MeaningRow>((a,b)=>db.from('teaching_dictionary_families_with_current_meaning').select('*').in('family_key',keys).eq('is_current_family',true).order('family_key').order('revision').range(a,b)),
  all<LegacyMemberRow>((a,b)=>db.from('teaching_dictionary_spelling_lexical_members').select('canonical_word_id,family_key,revision').in('family_key',keys).order('canonical_word_id').order('family_key').order('revision').range(a,b)),
  all<ExclusionRow>((a,b)=>db.from('teaching_dictionary_sense_family_membership_events').select('canonical_word_id').in('family_key',keys).order('canonical_word_id').order('event_sequence').range(a,b)),
  all<ExclusionRow>((a,b)=>db.from('teaching_dictionary_reviewed_root_ancestry').select('canonical_word_id').in('family_key',keys).is('withdrawn_at',null).order('canonical_word_id').order('id').range(a,b)),
 ]):[[],[],[],[]];
 const associations=legacyMembers.filter(m=>latest.get(m.family_key)?.revision===m.revision&&latest.get(m.family_key)?.root_word_id!==m.canonical_word_id);
 const ids=[...new Set([...associations,...membershipSeeds,...ancestrySeeds,...requests,...bindings,...decisions,...exclusions,...pairIds].map(r=>r.canonical_word_id).concat(activePool?.words.map(w=>w.canonicalWordId)??[],[...latest.values()].map(r=>r.root_word_id),pilotWords.data.map(r=>r.id),ownerReceipt.worksheet.ownerDecisions.filter(c=>c.key.startsWith("canonical:")).map(c=>c.key.split(":")[1])))];
 const assigned=(await loadTeachingDictionaryEvidenceAuthorityForWords(db,environment,ids,GREEK_ROOT_REVIEW_SKILL)).relationships.filter(r=>r.microSkillKey===GREEK_ROOT_REVIEW_SKILL);
 const words:WordRow[]=[],bundles:MultiSenseCsvBundle[]=[],membershipFacts:MembershipRow[]=[],currentMorphologyIds=new Map<string,string>(),sourceIdentities=new Map<string,unknown>();
 for(let i=0;i<ids.length;i+=75){const batch=ids.slice(i,i+75);const[w,b,m,l]=await Promise.all([db.from('canonical_teaching_dictionary_words').select('id,display_word,review_status').in('id',batch).eq('row_status','active').eq('dialect_code','en-GB'),loadReviewedMeaningBundles(db,batch),db.from('teaching_dictionary_current_sense_morphology').select('id,canonical_word_id,sense_id').in('canonical_word_id',batch),reviewedSpellingFamilyMemberships(db, { wordIds: batch }).select('id,canonical_word_id,sense_id,sense_morphology_id,family_key,current_family_revision,component_part_id').in('canonical_word_id',batch)]);if(w.error||m.error||l.error)throw Error('Could not read Greek Dictionary words and exact current memberships.');words.push(...w.data);bundles.push(...b);membershipFacts.push(...l.data);for(const a of m.data)currentMorphologyIds.set(`${a.canonical_word_id}:${a.sense_id}`,a.id);for(const id of batch)sourceIdentities.set(id,{morphology:m.data.filter(a=>a.canonical_word_id===id).sort((a,b)=>a.id.localeCompare(b.id)),memberships:l.data.filter(a=>a.canonical_word_id===id).sort((a,b)=>a.id.localeCompare(b.id))});}
 const families:GreekReviewFamily[]=[...latest.values()].map(r=>{const m=meaningRows.find(m=>m.family_key===r.family_key&&m.revision===r.revision),anchor=words.find(w=>w.id===r.root_word_id),anchorSense=bundles.find(b=>b.wordId===r.root_word_id)?.senseSet.senses.find(s=>s.id===r.root_sense_id);return{familyKey:r.family_key,revision:r.revision,root:r.root_text,meaning:m?.base_meaning??'',origin:r.origin_language,rootWordId:r.root_word_id,rootSenseId:r.root_sense_id,approved:Boolean(m?.review_status==='approved'&&m.base_kind==='bound_root'&&m.canonical_base_word_id===r.root_word_id&&m.canonical_base_sense_id===r.root_sense_id&&r.origin_language==='Greek'&&anchor?.review_status==='approved_for_first_exposure'&&anchorSense?.partOfSpeech==='root'&&anchorSense.definition===m.base_meaning)};});
 const rootAncestry=new Map<string,GreekRootAncestryFact[]>();
 for(let i=0;i<ids.length;i+=75){const rows=await all<GreekProofRow>((a,b)=>db.from('teaching_dictionary_reviewed_root_ancestry').select('*').in('canonical_word_id',ids.slice(i,i+75)).is('withdrawn_at',null).order('id').range(a,b));for(const p of rows){if(!currentGreekProof(p,bundles.find(b=>b.wordId===p.canonical_word_id),families.find(f=>f.familyKey===p.family_key),currentMorphologyIds.get(`${p.canonical_word_id}:${p.sense_id}`),words.some(w=>w.id===p.canonical_word_id&&w.review_status==='approved_for_first_exposure'),'ancestry'))continue;const key=`${p.canonical_word_id}:${p.sense_id}`;rootAncestry.set(key,[...(rootAncestry.get(key)??[]),p.proof as GreekRootAncestryFact]);membershipFacts.push({id:p.id,canonical_word_id:p.canonical_word_id,sense_id:p.sense_id,sense_morphology_id:p.sense_morphology_id,family_key:p.family_key,current_family_revision:p.family_revision,component_part_id:p.component_part_id});sourceIdentities.set(p.canonical_word_id,{saved:sourceIdentities.get(p.canonical_word_id),ancestry:rootAncestry.get(key)});}}
 const rootWrittenForms=new Map<string,GreekRootWrittenFormFact[]>();
 for(let i=0;i<ids.length;i+=75){const rows=await all<GreekProofRow>((a,b)=>db.from('teaching_dictionary_reviewed_root_written_forms').select('*').in('canonical_word_id',ids.slice(i,i+75)).is('withdrawn_at',null).order('id').range(a,b));for(const p of rows){if(!currentGreekProof(p,bundles.find(b=>b.wordId===p.canonical_word_id),families.find(f=>f.familyKey===p.family_key),currentMorphologyIds.get(`${p.canonical_word_id}:${p.sense_id}`),words.some(w=>w.id===p.canonical_word_id&&w.review_status==='approved_for_first_exposure'),'written'))continue;const key=`${p.canonical_word_id}:${p.sense_id}`;rootWrittenForms.set(key,[...(rootWrittenForms.get(key)??[]),p.proof as GreekRootWrittenFormFact]);sourceIdentities.set(p.canonical_word_id,{saved:sourceIdentities.get(p.canonical_word_id),writtenForms:rootWrittenForms.get(key)});}}
 const pilot=greekApprovedPilotBundles(),ownerChoices=new Map<string,'Include'|'Exclude'>();
 for(const choice of ownerReceipt.worksheet.ownerDecisions){const word=words.find(w=>w.id===choice.key.split(':')[1]);if(word)ownerChoices.set(word.id,choice.decision as'Include'|'Exclude');}
 const targetIds=new Set([...decisions.map(r=>r.canonical_word_id),...exclusions.map(r=>r.canonical_word_id),...assigned.map(r=>r.canonicalWordId),...requests.map(r=>r.canonical_word_id),...(activePool?.words.map(w=>w.canonicalWordId)??[]),...associations.map(r=>r.canonical_word_id),...membershipFacts.filter(m=>keys.includes(m.family_key)&&bundles.find(b=>b.wordId===m.canonical_word_id)?.senseSet.senses.some(s=>s.id===m.sense_id&&s.partOfSpeech!=='root')).map(m=>m.canonical_word_id),...ownerChoices.keys()]);
 const targets=words.filter(w=>targetIds.has(w.id)&&(!families.some(f=>f.rootWordId===w.id)||assigned.some(a=>a.canonicalWordId===w.id)||requests.some(r=>r.canonical_word_id===w.id)||associations.some(a=>a.canonical_word_id===w.id)));
 for(const draft of pilot)if(!words.some(w=>w.display_word.toLowerCase()===draft.displayWord.toLowerCase())){const id='draft-pilot:'+draft.displayWord;targets.push({id,display_word:draft.displayWord,review_status:'not_created'});const mapping=pilotPlan.familyOperations.find(o=>o.word===draft.displayWord.toLowerCase()),authority=mapping&&families.find(f=>f.approved&&f.familyKey===mapping.arguments.p_family_key&&f.revision===mapping.familyRevisionGuard&&f.rootWordId===mapping.rootWordIdGuard&&f.rootSenseId===mapping.rootSenseIdGuard);bundles.push({...draft,wordId:id,sourceSenseReviewedAt:'',analyses:draft.analyses.map(a=>authority&&mapping?{...a,familyKey:authority.familyKey,componentPartId:mapping.arguments.p_component_part_id,relationshipKind:'derived',familyLinks:[{familyKey:authority.familyKey,componentPartId:mapping.arguments.p_component_part_id,relationshipKind:'derived'}]}:a)});ownerChoices.set(id,'Include');}
 const reviewInput:GreekRootReviewInput={rootAncestry,rootWrittenForms,words:targets.map(w=>({id:w.id,word:w.display_word,approved:w.review_status==='approved_for_first_exposure'})),bundles,families,assignedIds:assigned.map(a=>a.canonicalWordId),bindings:[...bindings.filter(r=>!meaningChoices?.[r.canonical_word_id]).map(r=>({wordId:r.canonical_word_id,senseId:r.sense_id})),...Object.entries(meaningChoices??{}).map(([wordId,senseId])=>({wordId,senseId}))],requests:requests.map(r=>({wordId:r.canonical_word_id,senseId:r.sense_id})),excludedIds:[...decisions.filter(d=>d.action==='deassign'),...exclusions].map(r=>r.canonical_word_id),ownerChoices,pilotBundles:pilot,publishedWords:activePool?.words,membershipFacts,currentMorphologyIds,sourceIdentities};
 const initial=assessGreekRootLessonReview(reviewInput);
 const compiler=await assessNativeGreekRootPool(db,initial.rows,currentMorphologyIds,environment,activePool);
 const assessment=assessGreekRootLessonReview({...reviewInput,compiler});
 for(const row of assessment.rows)if(row.id.startsWith('draft-pilot:'))row.href='/admin/teaching-dictionary/import';
 return{...assessment,reviewGroups:assessment.groups,environment,title:'Common Greek roots',routeId:GREEK_ROOT_REVIEW_ROUTE,skill:GREEK_ROOT_REVIEW_SKILL,bundles,current:greekRootActiveWords(assessment.rows),compilerStatus:[...compiler.values()].some(c=>c.status==='ready')?'ready' as const:'blocked' as const,publication:null,activePool,sourceObservedAt:new Date().toISOString(),requestCount:new Set(requests.map(r=>r.canonical_word_id)).size,assignedCount:new Set(assigned.map(r=>r.canonicalWordId)).size};
});
export async function greekRootLessonWorkbookData(db:Db){
 const review=await loadGreekRootLessonBulkReview(db),notes=new Map(review.rows.map(r=>[r.id,r.note]));
 const [affixChoices,metadata]=await Promise.all([loadWorkbookAffixChoices(db),db.from('canonical_teaching_dictionary_word_metadata').select('canonical_word_id,written_syllable_breakdown').in('canonical_word_id',review.bundles.map(b=>b.wordId).filter(id=>!id.startsWith('draft-pilot:'))).eq('row_status','active').order('created_at',{ascending:false})]);
 if(metadata.error)throw Error('Could not read the Greek workbook syllable divisions.');
 const dictionaryDivisions=new Map<string,string>();for(const m of metadata.data??[])if(!dictionaryDivisions.has(m.canonical_word_id))dictionaryDivisions.set(m.canonical_word_id,m.written_syllable_breakdown??'');
 const families=new Map<string,string[]>();for(const f of review.familySummary.filter(f=>f.approved))families.set(f.root,[...(families.get(f.root)??[]),`${f.root} — ${f.meaning} (Greek root) | ${f.familyKey}`]);
 // No export-only legacy hydration can turn a proposed fact into a reviewed source.
 return{...review,affixChoices,dictionaryDivisions,bundles:review.rows.flatMap(r=>r.bundle?[r.id.startsWith('draft-pilot:')?{...r.bundle,wordId:''}:r.bundle]:[{wordId:r.id,displayWord:r.word,sourceSenseReviewedAt:'',senseSet:{pronunciations:[],senses:[{id:'review',partOfSpeech:'',definition:'',pronunciationId:null}]},analyses:[]}]),notes,families,rootFamilyOptions:[...families.values()].flat(),requestedSenses:new Map(review.rows.filter(r=>r.active&&r.senseId).map(r=>[r.id,r.senseId!])),rootReviewFacts:new Map(review.rows.map(r=>[r.id,{root:r.root,origin:r.families.map(f=>f.origin).join(' / '),meaning:r.families.map(f=>f.meaning).join(' / ')}])),rootLessonReview:new Map(review.rows.map(r=>[r.id.startsWith('draft-pilot:')?r.word.toLowerCase():r.id,{status:review.groups.find(g=>g.key===r.status)!.label,spreadsheetFixes:r.spreadsheetFixes,lessonDevelopment:r.lessonDevelopment,publicationRequirements:r.publicationRequirements}]))};
}
/** Family resolution admits only the exact current Greek bound-root authority; never creates a family. */
export async function greekRootApprovedWorkbookFamily(db:Db,key:string){
 const[{data:root,error:rootError},{data:meaning,error:meaningError}]=await Promise.all([
  db.from('teaching_dictionary_root_skill_families').select('family_key,revision,root_word_id,root_sense_id,root_text,origin_language').eq('micro_skill_key',GREEK_ROOT_REVIEW_SKILL).eq('family_key',key).order('revision',{ascending:false}).limit(1).maybeSingle(),
  db.from('teaching_dictionary_families_with_current_meaning').select('family_key,revision,base_lemma,base_meaning,base_kind,review_status,canonical_base_word_id,canonical_base_sense_id').eq('family_key',key).eq('is_current_family',true).order('revision',{ascending:false}).limit(1).maybeSingle(),
 ]);
 if(rootError||meaningError)throw Error('Could not verify the current Greek root family.');
 if(!root||!meaning||root.origin_language!=='Greek'||meaning.review_status!=='approved'||meaning.base_kind!=='bound_root'||root.revision!==meaning.revision||root.root_text!==meaning.base_lemma||root.root_word_id!==meaning.canonical_base_word_id||root.root_sense_id!==meaning.canonical_base_sense_id)return null;
 const[anchor]=await loadReviewedMeaningBundles(db,[root.root_word_id]),sense=anchor?.senseSet.senses.find(s=>s.id===root.root_sense_id);
 const word=await db.from('canonical_teaching_dictionary_words').select('id').eq('id',root.root_word_id).eq('row_status','active').eq('dialect_code','en-GB').eq('review_status','approved_for_first_exposure').maybeSingle();
 if(word.error)throw Error('Could not verify the reviewed Greek root anchor.');
 if(!word.data||!sense||sense.partOfSpeech!=='root'||sense.definition!==meaning.base_meaning)return null;
 return{key:root.family_key,base:root.root_text,meaning:meaning.base_meaning,partOfSpeech:'root',kind:'bound_root' as const};
}
