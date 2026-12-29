import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import type { SuffixWorkbookFacts } from "./able-ible-workbook";
import { comparativePayload } from "./comparative-drafts";
import { suffixWorkbookIssues } from "./able-ible-review";
import {isEdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import {saveReviewedSchwaDivisions} from './schwa-syllable-authority';

/** The shared -ed workbook can select a different sound than its anchor tab. */
export function workbookMetadataAnalysis(bundle:MultiSenseCsvBundle,skill:string){
  return bundle.analyses.find(a=>a.requestedSkillKeys.some(key=>isEdSoundSkill(skill)?isEdSoundSkill(key):key===skill))??bundle.analyses[0];
}

/** Reuse the reviewed Dictionary publisher; no route publication or assignment here. */
export async function saveIngWorkbookMetadata(db:SupabaseClient,actor:string,bundle:MultiSenseCsvBundle,senseId:string,facts:SuffixWorkbookFacts|undefined,endingLabel:'-ing'|'-ed'|'-s'|'-es'|'-ies'|'-ves'|'-irregular-plural'='-ing',spokenDivisions?:string){
  // Reused meanings/parts do not imply unchanged spoken divisions. The shared
  // division reviewer is idempotent and retains the approved pronunciation.
  if(spokenDivisions)await saveReviewedSchwaDivisions(db,bundle.displayWord,bundle.wordId,spokenDivisions,actor);
  if(!facts||Object.values(facts).every(v=>!v))return; // Issued workbooks retain their existing metadata.
  const issues=suffixWorkbookIssues(facts);if(issues.length)throw Error(issues.join(" "));
  const [word,metadata]=await Promise.all([
    db.from('canonical_teaching_dictionary_words').select('age_band,frequency_band,complexity_band').eq('id',bundle.wordId).single(),
    db.from('canonical_teaching_dictionary_word_metadata').select('has_schwa').eq('canonical_word_id',bundle.wordId).eq('row_status','active').order('created_at',{ascending:false}).limit(1).maybeSingle(),
  ]);
  if(word.error||metadata.error)throw Error('Could not check the current inflection Dictionary metadata.');
  if(word.data?.age_band===facts.age_band&&word.data.frequency_band===facts.frequency_band
    &&word.data.complexity_band===facts.complexity_band&&metadata.data?.has_schwa===(facts.has_schwa==='Yes'))return;
  const payload=await comparativePayload(db,bundle,senseId);
  payload.ageBand=facts.age_band;payload.frequencyBand=facts.frequency_band;payload.complexityBand=facts.complexity_band;
  payload.metadata.has_schwa=facts.has_schwa==="Yes";
  // A review of an older Dictionary revision cannot authorise a newer one.
  const fingerprint=await db.rpc('teaching_dictionary_route_dictionary_fingerprint',{p_word:bundle.wordId});
  if(fingerprint.error||!fingerprint.data)throw Error('Could not check the Dictionary revision for metadata review.');
  const source=`Reviewed ${endingLabel} workbook metadata:`+createHash("sha256").update(JSON.stringify({payload,dictionaryFingerprint:fingerprint.data})).digest("hex");
  const old=await db.from("teaching_dictionary_manager_drafts").select("id").eq("canonical_word_id",bundle.wordId).eq("source_reference",source).limit(1).maybeSingle();
  if(old.error)throw Error("Could not resume the inflection Dictionary metadata review.");
  const draft=old.data??(await db.from("teaching_dictionary_manager_drafts").insert({canonical_word_id:bundle.wordId,normalised_word:bundle.displayWord.toLowerCase(),dialect_code:"en-GB",payload,source_kind:"manual",source_reference:source,created_by:actor}).select("id").single()).data;
  if(!draft)throw Error("Could not save the inflection Dictionary metadata review.");
  const review=await db.rpc("review_teaching_dictionary_overview",{p_draft:draft.id,p_actor:actor});if(review.error)throw Error("Could not approve the inflection Dictionary metadata.");
  const published=await db.rpc("publish_reviewed_dictionary_workbook_bands",{p_draft:draft.id,p_actor:actor});if(published.error)throw Error(`Could not save the inflection Dictionary metadata: ${published.error.message}`);
}
