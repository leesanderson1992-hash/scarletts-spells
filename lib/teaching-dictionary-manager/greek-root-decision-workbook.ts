import "server-only";
import type {createServiceRoleClient} from "@/lib/supabase/service-role";
import type {MultiSenseCsvBundle} from "./multi-sense-csv";
import {greekRootDecisionCatalog} from "./greek-root-decision-choices";
import {greekRootLessonWorkbookData} from "./greek-root-lesson-bulk-review";
import {loadReviewedMeaningBundles, prefillReviewWorkbookMeanings} from "./multi-sense-export";
import {prepareGreekRootDecisionData} from "./greek-root-decision-data";
import {prefillGreekRootContent} from "./greek-root-content-prefill";

/** Existing Dictionary read contracts only. No family or word is created by export. */
export async function loadGreekRootDecisionWorkbookData(db:ReturnType<typeof createServiceRoleClient>){
  const review=await greekRootLessonWorkbookData(db);
  const names=[...new Set(greekRootDecisionCatalog.rows.map(r=>r.word))];
  const words:{id:string;display_word:string}[]=[], bundles:MultiSenseCsvBundle[]=[];
  for(let i=0;i<names.length;i+=50){
    const result=await db.from("canonical_teaching_dictionary_words").select("id,display_word,normalised_word")
      .in("normalised_word",names.slice(i,i+50)).eq("row_status","active").eq("dialect_code","en-GB");
    if(result.error)throw Error("Could not load the Greek candidate identities.");
    words.push(...result.data);
    bundles.push(...await loadReviewedMeaningBundles(db,result.data.map(w=>w.id)));
  }
  const notes=new Map(review.notes);
  const data=prepareGreekRootDecisionData({words,bundles,notes});
  for(const context of data.wordContext){const row=review.rows.find(r=>r.word.toLowerCase()===context.word);context.assignment=`${row?.assigned?"Word assigned to Greek":"Word not assigned to Greek"}; ${row?.effectiveMeaningAssigned&&row.senseId===context.sense?"selected meaning bound":"no selected-meaning binding asserted"}`;}
  const pilotNames=new Set(["biology","biography","geography","geology","geothermal"]);
  const hydrate=data.bundles.filter(b=>b.wordId&&!pilotNames.has(b.displayWord.toLowerCase()));
  const hydrated=await prefillReviewWorkbookMeanings(db,hydrate,notes);
  const byWord=new Map(hydrated.map(b=>[b.displayWord.toLowerCase(),b]));
  const filled=data.bundles.map(b=>byWord.get(b.displayWord.toLowerCase())??b);
  const content=prefillGreekRootContent({...data,bundles:filled});
  return {...review,...data,...content,notes,greekRootChoices:true,title:"Common Greek roots: candidate choices and blue content drafts",requestedSenses:new Map<string,string>(),sourceObservedAt:new Date().toISOString()};
}
