import {cache} from "react";
import {rootWorkflow,DEFAULT_ROOT_SKILL,type RootReviewSkill} from "./root-workflow";
import "server-only";
import {loadWorkbookAffixChoices} from "./workbook-affix-choices";
import {createHash} from "node:crypto";
import type {createServiceRoleClient} from "@/lib/supabase/service-role";
import {loadCanonicalLatinRootFacts} from "@/lib/adle/loaders/latin-root-canonical-loader";
import {buildLatinRootReleasePackage,latinRootDictionaryProjection,latinRootTeachingAuthority} from "@/lib/adle/morphology/latin-root-release";
import {fingerprintSnapshotValue} from "@/lib/adle/composable-lesson/canonical-fingerprint";
import {latinRootReviewFeedback,latinRootSpellingReviewEligible,LATIN_ROOT_REVIEW_ROUTE} from "./latin-root-review";
import {loadReviewedMeaningBundles,prefillReviewWorkbookMeanings} from "./multi-sense-export";
import {prefillReviewWorkbookFacts} from "./review-workbook-facts";
import type {MultiSenseCsvBundle} from "./multi-sense-csv";
import {ingReviewEnvironment} from "./ing-staging-scope";
import {canonicalLessonRevalidationEnabled} from "./lesson-revalidation-scope";
import {rootWordContent} from "@/lib/adle/morphology/root-word-content";
import {groupLatinRootReview,type LatinRootWorkbookReview} from "./latin-root-review-groups";
type Db=ReturnType<typeof createServiceRoleClient>;
const readRootBulkReview=cache(async (db:Db, associationWordId:string|undefined,skill:RootReviewSkill) => {
 // The canonical facts below supply all reviewed family members for capacity checks.
 // A word page only needs the legacy/incomplete association fallback for its own spelling.

 const environment=ingReviewEnvironment();if(!environment)throw Error("root lesson review is unavailable in this environment.");
 const [roots,requests,head,bindings,decisions,exclusions]=await Promise.all([
  db.from("teaching_dictionary_root_skill_families").select("family_key,root_text,origin_language").eq("micro_skill_key",skill),
  db.from("teaching_dictionary_lesson_review_requests").select("canonical_word_id,sense_id").eq("environment_key",environment).eq("micro_skill_key",skill).order("requested_at",{ascending:true}),
  db.from("adle_route_activation_heads").select("current_revision_id").eq("environment_key",environment).eq("route_id",LATIN_ROOT_REVIEW_ROUTE).eq("route_version","v1").eq("micro_skill_key",skill).maybeSingle(),
  db.from("teaching_dictionary_effective_lesson_sense_bindings").select("canonical_word_id,sense_id").eq("environment_key",environment).eq("micro_skill_key",skill),
  db.from("teaching_dictionary_pair_latest_decisions").select("canonical_word_id,action").eq("environment_key",environment).eq("micro_skill_key",skill),
  db.from("teaching_dictionary_bulk_review_exclusions").select("canonical_word_id").eq("environment_key",environment).eq("micro_skill_key",skill),
 ]);
 for(const result of [roots,requests,head,bindings,decisions,exclusions])if(result.error)throw Error("Could not read the root lesson review queue.");
 if([roots,requests,bindings,decisions,exclusions].some(r=>(r.data?.length??0)>=1000))throw Error("The root lesson review queue needs pagination before exporting more words.");
 // Current reviewed links are already loaded below. Scope the legacy fallback to
 // these families instead of materialising every language assignment in the Dictionary.
 const legacyQuery=db.from("teaching_dictionary_spelling_lexical_members").select("canonical_word_id,family_key").in("family_key",roots.data!.map(r=>r.family_key));
 const associations=roots.data!.length?await (associationWordId?legacyQuery.eq("canonical_word_id",associationWordId):legacyQuery):{data:[],error:null};
 if(associations.error||(associations.data?.length??0)>=1000)throw Error("Could not read the root family review members.");
 const facts=latinRootDictionaryProjection(await loadCanonicalLatinRootFacts(db,roots.data!.map(r=>r.family_key),skill));
 let headStatus="";let currentReleaseKey="";
 let publishedWords:{canonicalWordId:string;senseId:string;sourceFingerprint:string}[]=[];let publishedDictionary:{words:typeof facts.words}|null=null;
 if(head.data){const revision=await db.from("adle_route_activation_revisions").select("release_manifest_id,activation_status").eq("id",head.data.current_revision_id).single();if(revision.error)throw Error("Could not read the active Latin release.");
  headStatus=revision.data.activation_status;const manifest=await db.from("adle_curriculum_release_manifests").select("release_key").eq("id",revision.data.release_manifest_id).single();if(manifest.error)throw Error("Could not read the Latin release identity.");currentReleaseKey=manifest.data.release_key;
  const dependency=await db.from("adle_curriculum_release_dependencies").select("authority_id").eq("release_manifest_id",revision.data.release_manifest_id).eq("micro_skill_key",skill).eq("authority_type","teaching_dictionary_closure").single();if(dependency.error)throw Error("Could not read the published Latin words.");
  const authority=await db.from("adle_curriculum_dependency_authorities").select("semantic_projection").eq("id",dependency.data.authority_id).single();if(authority.error)throw Error("Could not read the published Latin word facts.");publishedDictionary=authority.data.semantic_projection.dictionary;
  publishedWords=publishedDictionary!.words.map(w=>({canonicalWordId:w.canonicalWordId,senseId:w.senseId,sourceFingerprint:fingerprintSnapshotValue(canonicalLessonRevalidationEnabled()?rootWordContent(w):w)}));
 }
 const ids=[...new Set([...(publishedDictionary?.words.map(w=>w.canonicalWordId)??[]),...associations.data!.map(r=>r.canonical_word_id),...requests.data!.map(r=>r.canonical_word_id),...facts.words.map(w=>w.canonicalWordId),...decisions.data!.filter(r=>r.action==="deassign").map(r=>r.canonical_word_id),...exclusions.data!.map(r=>r.canonical_word_id)])];
 const wordRows=ids.length?await db.from("canonical_teaching_dictionary_words").select("id,display_word,review_status").in("id",ids).eq("row_status","active").eq("dialect_code","en-GB"): {data:[],error:null};
 if(wordRows.error)throw Error("Could not read the existing Latin root dictionary words.");
 const reviewed=await loadReviewedMeaningBundles(db,ids);
 const bundles:MultiSenseCsvBundle[]=wordRows.data!.map(w=>reviewed.find(b=>b.wordId===w.id)??{
  wordId:w.id,displayWord:w.display_word,sourceSenseReviewedAt:"",senseSet:{pronunciations:[{id:"british-1",ipa:"",spokenSyllableCount:null,stressPattern:""}],senses:[{id:"review",definition:"",partOfSpeech:"",pronunciationId:"british-1"}]},analyses:[]}).filter(bundle=>latinRootSpellingReviewEligible(bundle,facts.families,new Set(facts.words.map(w=>w.canonicalWordId)))&&!requests.data!.some(r=>r.canonical_word_id===bundle.wordId&&bundle.senseSet.senses.some(s=>s.id===r.sense_id&&s.partOfSpeech==="root")&&!associations.data!.some(a=>a.canonical_word_id===bundle.wordId)));
 const senseIds=new Map<string,string>();for(const row of bindings.data!){const old=senseIds.get(row.canonical_word_id);if(old&&old!==row.sense_id)throw Error("A root lesson word has conflicting teaching meanings.");senseIds.set(row.canonical_word_id,row.sense_id);}
 const requested=new Map(requests.data!.filter(r=>r.sense_id).map(r=>[r.canonical_word_id,r.sense_id as string]));
 const vetoed=new Set([...decisions.data!.filter(d=>d.action==="deassign").map(r=>r.canonical_word_id),...exclusions.data!.map(r=>r.canonical_word_id)]);
 const rows=bundles.map(bundle=>{const choice=senseIds.get(bundle.wordId)??requested.get(bundle.wordId)??(bundle.senseSet.senses.length===1?bundle.senseSet.senses[0].id:undefined);
  const feedback=latinRootReviewFeedback(bundle,choice,facts.families,skill);
  const factsReady = !feedback.spreadsheetFixes.length && !feedback.lessonDevelopment.length;
  if(bundle.senseSet.senses.length>1&&choice&&!senseIds.has(bundle.wordId))feedback.spreadsheetFixes.push("Connect the approved teaching meaning to this lesson before publishing.");
  if(wordRows.data!.find(w=>w.id===bundle.wordId)?.review_status!=="approved_for_first_exposure")feedback.spreadsheetFixes.push("Review and approve Overview facts for this word.");
  const issues=[...feedback.spreadsheetFixes,...feedback.lessonDevelopment];if(vetoed.has(bundle.wordId))issues.push("Excluded or deassigned. Explicitly approve this word again before publishing it.");
  const word=facts.words.find(w=>w.canonicalWordId===bundle.wordId&&w.senseId===choice);
  const family=word?facts.families.find(f=>f.familyKey===word.familyKey):facts.families.find(f=>associations.data!.some(a=>a.canonical_word_id===bundle.wordId&&a.family_key===f.familyKey));
  const active=Boolean(!vetoed.has(bundle.wordId)&&word&&publishedWords.some(w=>w.canonicalWordId===word.canonicalWordId&&w.senseId===word.senseId&&w.sourceFingerprint===fingerprintSnapshotValue(canonicalLessonRevalidationEnabled()?rootWordContent(word):word)));
  return {id:bundle.wordId,word:bundle.displayWord,senseId:choice,connectionCandidate:Boolean(!active&&factsReady&&choice&&!senseIds.has(bundle.wordId)&&!vetoed.has(bundle.wordId)),familyKey:word?.familyKey??family?.familyKey,root:family?.root??"",origin:family?.origin??"",rootMeaning:family?.meaning??"",...feedback,issues,ready:!issues.length,active,excluded:vetoed.has(bundle.wordId),href:`/admin/teaching-dictionary/${bundle.wordId}#td-overview`,note:issues.join(" ")|| (active?"Published in ADLE.":"Reviewed facts complete; preview family readiness and publish.")};
 }).sort((a,b)=>a.root.localeCompare(b.root)||a.word.localeCompare(b.word));
 const current=rows.filter(r=>r.active).map(r=>{const w=facts.words.find(w=>w.canonicalWordId===r.id&&w.senseId===r.senseId)!;return {canonicalWordId:r.id,word:r.word,base:r.root,meaning:w.definition,dictationSentence:w.sentence};});
 const familySummary=facts.families.map(f=>({root:f.root,meaning:f.meaning,origin:f.origin,familyKey:f.familyKey,candidates:rows.filter(r=>r.familyKey===f.familyKey).length,ready:rows.filter(r=>r.familyKey===f.familyKey&&r.ready).length}));
 const reviewGroups=groupLatinRootReview({rows,familySummary,headStatus,skill});
 return {environment,facts,bundles,rows,current,publishedWordIds:publishedWords.map(w=>w.canonicalWordId),familySummary,reviewGroups,senseIds,vetoed,headId:head.data?.current_revision_id??null,headStatus,currentReleaseKey,title:rootWorkflow(skill).title,routeId:LATIN_ROOT_REVIEW_ROUTE,skill};
});
export function loadLatinRootBulkReview(db:Db,associationWordId?:string,skill:RootReviewSkill=DEFAULT_ROOT_SKILL){return readRootBulkReview(db,associationWordId,skill);}
/** Blank imports need catalogue choices, not every word's full review history. */
export async function blankRootWorkbookData(db:Db,skill:RootReviewSkill){
 const [roots,affixChoices]=await Promise.all([
  db.from("teaching_dictionary_root_skill_families").select("family_key,root_text,revision").eq("micro_skill_key",skill),loadWorkbookAffixChoices(db),
 ]);
 if(roots.error)throw Error("Could not load root family choices.");
 const meanings=roots.data.length?await db.from("teaching_dictionary_families_with_current_meaning").select("family_key,base_meaning,revision").in("family_key",roots.data.map(f=>f.family_key)).eq("is_current_family",true).eq("review_status","approved"):{data:[],error:null};
 if(meanings.error)throw Error("Could not read approved root meanings.");
 const families=new Map<string,string[]>();for(const root of roots.data){const meaning=meanings.data.find(f=>f.family_key===root.family_key&&f.revision===root.revision)?.base_meaning;if(meaning)families.set(root.root_text,[...(families.get(root.root_text)??[]),`${root.root_text} — ${meaning} (${rootWorkflow(skill).language} root) | ${root.family_key}`]);}
 return {skill,title:rootWorkflow(skill).title,bundles:[] as MultiSenseCsvBundle[],notes:new Map<string,string>(),families,rootFamilyOptions:[...families.values()].flat(),affixChoices};
}
export async function latinRootWorkbookData(db:Db,skill:RootReviewSkill=DEFAULT_ROOT_SKILL){const review=await loadLatinRootBulkReview(db,undefined,skill);
 const [affixChoices,divisions]=await Promise.all([loadWorkbookAffixChoices(db),review.bundles.length?db.from("canonical_teaching_dictionary_word_metadata").select("canonical_word_id,written_syllable_breakdown").in("canonical_word_id",review.bundles.map(b=>b.wordId)).eq("row_status","active").order("created_at",{ascending:false}).order("id",{ascending:false}):Promise.resolve({data:[],error:null})]);
 if(divisions.error)throw Error("Could not read Dictionary spoken syllable divisions.");
 const dictionaryDivisions=new Map<string,string>();for(const row of divisions.data??[])if(!dictionaryDivisions.has(row.canonical_word_id))dictionaryDivisions.set(row.canonical_word_id,row.written_syllable_breakdown??"");const families=new Map<string,string[]>();for(const f of review.facts.families)families.set(f.root,[...(families.get(f.root)??[]),`${f.root} — ${f.meaning} (${rootWorkflow(skill).language} root) | ${f.familyKey}`]);
 const notes=new Map(review.rows.map(r=>[r.id,r.note]));
 const withMeanings=await prefillReviewWorkbookMeanings(db,review.bundles,notes);
 const prefilled=await prefillReviewWorkbookFacts(db,withMeanings,skill);
 const latinRootReview=new Map<string,LatinRootWorkbookReview>(review.reviewGroups.flatMap(g=>g.rows.map((row):[string,LatinRootWorkbookReview]=>{
  if(g.key!=="needs-attention")return [row.id,row];
  const bundle=prefilled.bundles.find(b=>b.wordId===row.id)!;
  const copiedNote=(notes.get(row.id)??"").replace(row.note,"").trim();
  const storedSum=prefilled.storedWordSums.get(row.id);
  const partIssues=bundle.senseSet.senses.flatMap(s=>prefilled.wordPartPrefills.get(`${row.id}:${s.id}`)?.issues??[]);
  const extra=[copiedNote,!bundle.sourceSenseReviewedAt?"Confirm existing meaning, pronunciation and dictation copied from the Dictionary. Missing fields remain highlighted.":"",
   storedSum?`Existing Dictionary word sum: ${storedSum}. Confirm the copied word parts for this teaching meaning.`:"",...partIssues].filter(Boolean);
  return [row.id,{...row,spreadsheetFixes:[...new Set([...row.spreadsheetFixes,...extra])]}];
 })));
 // The flat workbook's one teaching-family field must describe this lesson's
 // selected component, while all other approved component links stay intact.
 const exportedBundles=prefilled.bundles.map(bundle=>({...bundle,analyses:bundle.analyses.map(analysis=>{
  const selected=review.rows.find(row=>row.id===bundle.wordId&&row.senseId===analysis.senseId);
  const fact=review.facts.words.find(word=>word.canonicalWordId===bundle.wordId&&word.senseId===analysis.senseId&&word.familyKey===selected?.familyKey);
  return fact?{...analysis,familyKey:fact.familyKey,componentPartId:fact.componentPartId,relationshipKind:analysis.familyLinks?.find(link=>link.familyKey===fact.familyKey&&link.componentPartId===fact.componentPartId)?.relationshipKind||analysis.relationshipKind||"derived"}:analysis;
 })}));
 // Export-only hydration. Publication readiness continues to use the original reviewed rows/facts.
 return {...review,affixChoices,dictionaryDivisions,bundles:[...exportedBundles].sort((a,b)=>review.rows.findIndex(r=>r.id===a.wordId)-review.rows.findIndex(r=>r.id===b.wordId)),families,wordPartPrefills:prefilled.wordPartPrefills,rootFamilyOptions:[...families.values()].flat(),notes,latinRootReview,rootReviewFacts:new Map(review.rows.map(r=>[r.id,{root:r.root,origin:r.origin,meaning:r.rootMeaning}])),requestedSenses:new Map(review.rows.filter(r=>r.active).map(r=>[r.id,r.senseId!]))};}
export async function prepareLatinRootBulkPublication(db:Db,skill:RootReviewSkill=DEFAULT_ROOT_SKILL){const review=await loadLatinRootBulkReview(db,undefined,skill);
 const ready=review.rows.filter(r=>r.ready);const familyKeys=new Set(review.familySummary.filter(f=>f.ready>=2).map(f=>f.familyKey));
 const selected=ready.filter(r=>r.familyKey&&familyKeys.has(r.familyKey));const pairs=new Set(selected.map(r=>`${r.id}:${r.senseId}`));
 const dictionary=latinRootDictionaryProjection({families:review.facts.families.filter(f=>familyKeys.has(f.familyKey)),words:review.facts.words.filter(w=>pairs.has(`${w.canonicalWordId}:${w.senseId}`))});
 if(review.headStatus!=="enabled"&&!(skill==="D4_MOR_ROOTS_COMMON_GREEK_ROOTS"&&!review.headId))return {...review,publication:null,publicationError:"The root lesson route must already be enabled before this workflow can publish an update."};
 if(!dictionary.families.length||dictionary.words.length<5||dictionary.families.map(f=>dictionary.words.filter(w=>w.familyKey===f.familyKey).length).sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0)<5)return {...review,publication:null,publicationError:"At least five reviewed words across one or two families are needed. Each participating family needs at least two words."};
 const teachingSenseBindings=Object.fromEntries(dictionary.words.map(w=>[w.canonicalWordId,w.senseId]));
 const fingerprint=fingerprintSnapshotValue({dictionary,teachingSenseBindings,teaching:latinRootTeachingAuthority(skill)});
 const pkg=buildLatinRootReleasePackage({microSkillKey:skill,releaseKey:`${rootWorkflow(skill).language.toLowerCase()}_roots_bulk_v1_${fingerprint.slice(0,20)}`,approvalRefs:[`Teaching Dictionary Latin roots bulk review ${fingerprint}`],...dictionary,selectionMode:"reviewed_subset",reviewEnvironment:review.environment,teachingSenseBindings});
 return {...review,publication:{pkg,previewHash:fingerprintSnapshotValue(pkg),wordCount:dictionary.words.length,familyCount:dictionary.families.length},publicationError:null};}
export async function publishLatinRootBulkReview(db:Db,actorId:string,previewHash:string,headId:string|null,skill:RootReviewSkill=DEFAULT_ROOT_SKILL,initialChild:string|null=null){const prepared=await prepareLatinRootBulkPublication(db,skill);
 if(prepared.publication&&prepared.publication.previewHash===previewHash&&prepared.currentReleaseKey===prepared.publication.pkg.manifest.releaseKey)return prepared.publication;
 if(!prepared.publication||prepared.publication.previewHash!==previewHash||prepared.headId!==headId)throw Error("The dictionary or release changed. Open Preview again before publishing.");
 const pkg=prepared.publication.pkg;const result=await db.rpc("publish_adle_root_bulk_review_v2",{p_initial_child:initialChild,p_package:pkg,p_package_file_sha256:createHash("sha256").update(JSON.stringify(pkg)).digest("hex"),p_environment:prepared.environment,p_expected_head:headId,p_actor:actorId});if(result.error)throw Error(result.error.message);
 return prepared.publication;
}
