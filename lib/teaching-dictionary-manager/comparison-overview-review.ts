import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COMPARATIVE_MICRO_SKILLS } from "@/lib/adle/inflection/contracts";
import { loadComparativeSelectionPool } from "@/lib/adle/inflection/readiness-loader";
import { COMPARISON_OVERVIEW_WORDS, comparisonOverviewBlockers, type ComparisonTeachingReference } from "@/lib/adle/inflection/teaching-overview";
import { loadReviewedMeaningBundles } from "./multi-sense-export";

/** Read-only, bounded review. Reuse exact published senses; never choose between multiple valid meanings. */
export async function loadComparisonOverviewReview(db: SupabaseClient, environment: "staging" | "production") {
  const references: ComparisonTeachingReference[] = [];
  const wanted = new Set<string>(COMPARISON_OVERVIEW_WORDS);
  for (const skill of COMPARATIVE_MICRO_SKILLS) {
    const pool = await loadComparativeSelectionPool({client:db,microSkillKey:skill,environmentKey:environment});
    if (pool.status !== "ready") continue;
    for (const family of pool.selectableFamilies) for (const word of [...family.words,...(family.supportingWords??[])]) {
      if (!wanted.has(word.word) || !word.facts || references.some(r=>r.word===word.word)) continue;
      references.push({canonicalWordId:word.canonicalWordId,word:word.word,facts:word.facts,
        partOfSpeech:family.rule !== "irregular" || ["good","bad"].includes(family.words[0].word) ? "adjective" : family.words[0].word === "many" ? "determiner" : "adverb"});
    }
  }
  const unresolved=COMPARISON_OVERVIEW_WORDS.filter(word=>!references.some(r=>r.word===word));
  if (unresolved.length) {
    const words=await db.from("canonical_teaching_dictionary_words").select("id,display_word")
      .in("normalised_word",unresolved).eq("dialect_code","en-GB").eq("row_status","active").eq("review_status","approved_for_first_exposure");
    if(words.error) throw new Error("Could not read overview Dictionary words.");
    const ids=words.data.map(w=>w.id);
    const bundles=await loadReviewedMeaningBundles(db,ids);
    const metadata=ids.length ? await db.from("canonical_teaching_dictionary_word_metadata").select("canonical_word_id,written_syllable_breakdown,created_at")
      .in("canonical_word_id",ids).eq("row_status","active").order("created_at",{ascending:false}) : {data:[],error:null};
    if(metadata.error) throw new Error("Could not read overview spoken divisions.");
    for(const bundle of bundles) {
      const expected=["little","less","least","many","much","more","most"].includes(bundle.displayWord) ? "determiner" : "adjective";
      const candidates=bundle.senseSet.senses.filter(s=>s.partOfSpeech===expected && bundle.analyses.some(a=>a.senseId===s.id));
      if(candidates.length!==1) continue;
      const sense=candidates[0],a=bundle.analyses.find(a=>a.senseId===sense.id)!,p=bundle.senseSet.pronunciations.find(p=>p.id===sense.pronunciationId);
      if(!p) continue;
      const candidate:ComparisonTeachingReference={canonicalWordId:bundle.wordId,word:bundle.displayWord,partOfSpeech:expected,
        facts:{senseId:sense.id,meaning:sense.definition,pronunciation:p,spokenDivisions:metadata.data?.find(m=>m.canonical_word_id===bundle.wordId)?.written_syllable_breakdown??"",
          parts:a.parts,joins:a.joins,transformations:a.transformations??[],wordSum:a.wordSum,
          dictationSentence:sense.dictationSentence??"",dictationTargetTokenIndex:sense.dictationTargetTokenIndex??-1}};
      references.push(candidate);
    }
  }
  const blockers=comparisonOverviewBlockers(references);
  return {references,blockers,ready:blockers.length===0,requiredWords:COMPARISON_OVERVIEW_WORDS};
}
