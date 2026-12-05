import type { WordDraftPayload } from "./contracts";
import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { reuseApprovedLegacyDictionaryFacts } from "./reuse-approved-legacy-facts";
import { loadPublishedWritingAssociations } from "@/lib/writing-engine/whole-writing/knowledge-repository";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { canonicalDictionaryWorkflowEnabled } from "./lesson-revalidation-scope";
import { stageAbleIbleWord } from "./able-ible-review";
import { prepareCanonicalSuffixPublication } from "./canonical-suffix-publication";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import { loadIdentifyBaseReview } from "./base-word-review";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
const ABLE="D4_MOR_SUFFIXES_ABLE_IBLE",BASE="D4_MOR_BASE_WORDS_IDENTIFY_BASE";
/** Rebuilds lesson snapshots from approvals. It never turns a saved draft into
 * an approval, chooses an ambiguous meaning, or publishes another word. */
export async function publishApprovedCanonicalDictionaryWord(db:SupabaseClient,actor:string,wordId:string, expected?: Pick<WordDraftPayload,"senseSet"|"definition"> & Partial<WordDraftPayload>){
 const environment=ingReviewEnvironment();
 if(!environment||!canonicalDictionaryWorkflowEnabled())return {handled:false};
 const authority=await loadPublishedWritingAssociations(db,environment,[wordId]);
 const assignments=authority.filter(r=>r.canonicalWordId===wordId&&r.rowStatus==="active"&&r.relationshipRole==="demonstrates"&&[ABLE,BASE].includes(r.microSkillKey));
 if(!assignments.length)return {handled:false};
 const vetoes=await loadCurrentPairDeassignments({client:db,environmentKey:environment,pairs:assignments.map(r=>({canonicalWordId:wordId,microSkillKey:r.microSkillKey}))});
 const skills=assignments.filter(r=>!vetoes.has(canonicalPairKey(wordId,r.microSkillKey))).map(r=>r.microSkillKey);
 const exclusions=await db.from("teaching_dictionary_bulk_review_exclusions").select("micro_skill_key")
   .eq("environment_key",environment).eq("canonical_word_id",wordId).in("micro_skill_key",skills);
 if(exclusions.error)throw new Error("Could not verify the lesson selections.");
 const chosen=skills.filter(skill=>!exclusions.data.some(x=>x.micro_skill_key===skill));
 if(!chosen.length)return {handled:false};
 let [bundle]=await loadReviewedMeaningBundles(db,[wordId]);
 if(!bundle)bundle=await reuseApprovedLegacyDictionaryFacts(db,actor,wordId);
 if(!bundle||bundle.senseSet.senses.length!==1)throw new Error("Choose the teaching meaning for the lesson; the Dictionary approvals remain saved.");
 if(expected&&(expected.senseSet?fingerprintSnapshotValue(expected.senseSet)!==fingerprintSnapshotValue(bundle.senseSet):
   expected.definition!==bundle.senseSet.senses[0].definition))throw new Error("Approve the current Dictionary meaning before publishing; a draft cannot replace approved facts.");
 const sense=bundle.senseSet.senses[0],analysis=bundle.analyses.find(a=>a.senseId===sense.id);
 if(!analysis?.familyKey)throw new Error("Connect the approved teaching family for this meaning.");
 const family=await db.from("teaching_dictionary_families_with_current_meaning").select("canonical_base_word_id,base_kind")
  .eq("family_key",analysis.familyKey).eq("is_current_family",true).order("revision",{ascending:false}).limit(1).single();
 if(family.error)throw new Error("Could not verify the approved teaching family.");
 if(chosen.includes(BASE)&&family.data.base_kind==="free_base"&&family.data.canonical_base_word_id)
  await reuseApprovedLegacyDictionaryFacts(db,actor,family.data.canonical_base_word_id);
 if(chosen.includes(ABLE)){
  const word=await db.from("canonical_teaching_dictionary_words").select("age_band,frequency_band,complexity_band").eq("id",wordId).single();
  const meta=await db.from("canonical_teaching_dictionary_word_metadata").select("has_schwa").eq("canonical_word_id",wordId).eq("row_status","active").single();
  if(word.error||meta.error)throw new Error("Could not load the approved Dictionary bands and pronunciation.");
  const pending=await db.from("teaching_dictionary_manager_drafts").select("id,payload")
    .eq("canonical_word_id",wordId).eq("source_reference","Approved suffix dictionary review")
    .order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle();
  if(pending.error)throw new Error("Could not read the saved shared Dictionary review.");
  let saved:WordDraftPayload|undefined;
  if(pending.data){
    const reviewed=await db.from("teaching_dictionary_overview_reviews").select("draft_id").eq("draft_id",pending.data.id).maybeSingle();
    if(reviewed.error)throw new Error("Could not verify the saved Dictionary approval receipt.");
    const payload=pending.data.payload as WordDraftPayload;
    if(reviewed.data&&fingerprintSnapshotValue(payload.senseSet)===fingerprintSnapshotValue(bundle.senseSet))saved=payload;
  }
  const hasSchwa=expected?.metadata?.has_schwa??meta.data.has_schwa??saved?.metadata.has_schwa;
  await stageAbleIbleWord(db as Parameters<typeof stageAbleIbleWord>[0],actor,bundle,sense.id,{
    age_band:expected?.ageBand||word.data.age_band||saved?.ageBand||"",
    frequency_band:expected?.frequencyBand||word.data.frequency_band||saved?.frequencyBand||"",
    complexity_band:expected?.complexityBand||word.data.complexity_band||saved?.complexityBand||"",
    has_schwa:typeof hasSchwa==="boolean"?(hasSchwa?"Yes":"No"):""},ABLE);
  const version=await db.from("teaching_dictionary_route_content_versions").select("id")
   .eq("canonical_word_id",wordId).eq("route_id","dynamic_affix_word_lab").eq("micro_skill_key",ABLE)
   .order("published_at",{ascending:false}).order("id",{ascending:false}).limit(1).single();
  if(version.error)throw new Error("Could not load the canonical suffix snapshot.");
  const receipt=await db.from("teaching_dictionary_route_content_publications").select("content_version_id").eq("content_version_id",version.data.id).maybeSingle();
  if(receipt.error)throw new Error("Could not verify the suffix publication receipt.");
  if(!receipt.data){
   const profile=await db.from("canonical_teaching_dictionary_suffix_profiles").select("id,source_row_hash").eq("micro_skill_key",ABLE).eq("row_status","active").single();
   if(profile.error)throw new Error("Could not load the suffix lesson head.");
   const preview=await prepareCanonicalSuffixPublication(db,ABLE,[version.data.id]);
   const published=await db.rpc("launch_teaching_dictionary_canonical_suffix_v1",{p_environment:environment,p_micro_skill_key:ABLE,
    p_versions:[version.data.id],p_expected_profile:profile.data.id,p_expected_profile_hash:profile.data.source_row_hash,
    p_preflight_fingerprint:fingerprintSnapshotValue([profile.data,version.data.id,preview.witnesses]),p_actor:actor,p_compiler_witnesses:preview.witnesses});
   if(published.error)throw new Error("Canonical suffix publication failed: "+published.error.message);
  }
 }
 if(chosen.includes(BASE)){
  const before=await loadIdentifyBaseReview(db as Parameters<typeof loadIdentifyBaseReview>[0]);
  if(!before.current.some(w=>w.canonicalWordId===wordId)){
   const candidate=before.rows.find(w=>w.id===wordId);
   if(!candidate?.choices.some(c=>c.id===sense.id))throw new Error(candidate?.note??"The approved word needs a Base Word teaching-family decision.");
   const linked=await saveBulkSkillApprovalsAsActor({microSkillKey:BASE,applyWordIds:[wordId],excludeWordIds:[],clearWordIds:[],deassignWordIds:[],senseIds:{[wordId]:sense.id},requestId:randomUUID(),sourceKind:"teaching_dictionary_word"},actor);
   if(!linked.ok)throw new Error(linked.blocked[0]?.reason??linked.error??"Could not connect the approved Base Word meaning.");
   const after=await loadIdentifyBaseReview(db as Parameters<typeof loadIdentifyBaseReview>[0]);
   if(!after.current.some(w=>w.canonicalWordId===wordId))throw new Error("The Base Word family cannot yet supply a complete lesson. The Dictionary facts remain approved.");
  }
 }
 return {handled:true,wordId,skills:chosen};
}
