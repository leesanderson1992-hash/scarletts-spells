import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import type { SuffixWorkbookFacts } from "./able-ible-workbook";
import { comparativePayload } from "./comparative-drafts";
import { suffixWorkbookIssues } from "./able-ible-review";

/** Reuse the reviewed Dictionary publisher; no route publication or assignment here. */
export async function saveIngWorkbookMetadata(db:SupabaseClient,actor:string,bundle:MultiSenseCsvBundle,senseId:string,facts:SuffixWorkbookFacts|undefined,endingLabel:'-ing'|'-ed'='-ing'){
  if(!facts||Object.values(facts).every(v=>!v))return; // Issued workbooks retain their existing metadata.
  const issues=suffixWorkbookIssues(facts);if(issues.length)throw Error(issues.join(" "));
  const payload=await comparativePayload(db,bundle,senseId);
  payload.ageBand=facts.age_band;payload.frequencyBand=facts.frequency_band;payload.complexityBand=facts.complexity_band;
  payload.metadata.has_schwa=facts.has_schwa==="Yes";
  const source=`Reviewed ${endingLabel} workbook metadata:`+createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const old=await db.from("teaching_dictionary_manager_drafts").select("id").eq("canonical_word_id",bundle.wordId).eq("source_reference",source).limit(1).maybeSingle();
  if(old.error)throw Error("Could not resume the inflection Dictionary metadata review.");
  const draft=old.data??(await db.from("teaching_dictionary_manager_drafts").insert({canonical_word_id:bundle.wordId,normalised_word:bundle.displayWord.toLowerCase(),dialect_code:"en-GB",payload,source_kind:"manual",source_reference:source,created_by:actor}).select("id").single()).data;
  if(!draft)throw Error("Could not save the inflection Dictionary metadata review.");
  const review=await db.rpc("review_teaching_dictionary_overview",{p_draft:draft.id,p_actor:actor});if(review.error)throw Error("Could not approve the inflection Dictionary metadata.");
  const published=await db.rpc("publish_reviewed_dictionary_workbook_bands",{p_draft:draft.id,p_actor:actor});if(published.error)throw Error(`Could not save the inflection Dictionary metadata: ${published.error.message}`);
}
