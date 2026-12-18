import { IRREGULAR_COMPARISON_SKILL, irregularGroup } from "@/lib/adle/inflection/irregular";
import {canonicalComparativeReview, loadComparativeDrafts} from "./comparative-drafts";
import {COMPARATIVE_ELIGIBILITY, type ComparativeWorkbookFacts} from "./comparative-workbook";
import "server-only";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadComparativeSelectionPool } from "@/lib/adle/inflection/readiness-loader";
import { publishedDictionaryDegreeFamilies } from "@/lib/adle/inflection/published-dictionary-families";
import type { AdjectiveFamilyV1, ComparativeMicroSkill } from "@/lib/adle/inflection/contracts";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { loadReviewedMeaningBundles } from "./multi-sense-export";

type Db = ReturnType<typeof createServiceRoleClient>;

export async function loadComparativeReview(db: Db, skill: ComparativeMicroSkill) {
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Comparative Bulk review is unavailable.");
  const pool = await loadComparativeSelectionPool({client: db, environmentKey: environment, microSkillKey: skill});
  if (pool.status !== "ready" && skill !== IRREGULAR_COMPARISON_SKILL) throw new Error("The reviewed adjective lesson is unavailable.");
  const publishedFamilies = pool.status === "ready" ? pool.families : [];
  const canonical = await canonicalComparativeReview(db, skill, publishedFamilies);
  const families = canonical.rows.map(row => {
    const published = publishedFamilies.find(f => f.words[0].word === row.family.words[0].word);
    const active = Boolean(row.compiled && published?.provenance.contentVersion === "canonical_comparison_v2"
      && fingerprintSnapshotValue(published.words) === fingerprintSnapshotValue(row.compiled.words)
      && fingerprintSnapshotValue({content:published.content, supportingWords:published.supportingWords}) === fingerprintSnapshotValue({content:row.compiled.content, supportingWords:row.compiled.supportingWords}));
    return {...row, active};
  });
  return {families, fingerprint: fingerprintSnapshotValue({release:pool.status === "ready" ? pool.release.id : "inactive",
    bundles:[...canonical.bundles].sort((a,b)=>a.wordId.localeCompare(b.wordId)), drafts:canonical.drafts.map(row=>({id:row.id,payload:row.payload}))})};
}

export async function verifyComparativePublication(db: Db, skill: ComparativeMicroSkill, familyKeys: string[]) {
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Comparative Bulk review is unavailable.");
  const pool = await loadComparativeSelectionPool({client: db, environmentKey: environment, microSkillKey: skill});
  if (pool.status !== "ready") throw new Error("Could not verify the adjective lesson.");
  const published: AdjectiveFamilyV1[] = await publishedDictionaryDegreeFamilies({
    client: db, skill, families: pool.families, environmentKey: environment,
  });
  if (familyKeys.some(key => !published.some(family => family.familyKey === key)))
    throw new Error("The adjective set needs another check before it can become Active.");
}

/** Reuse the reviewed lesson's exact form analysis as an editorial suggestion. */
export async function prefillComparativeWorkbook(db: Db, skill: ComparativeMicroSkill,
  bundles: Awaited<ReturnType<typeof loadReviewedMeaningBundles>>) {
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Comparative Bulk review is unavailable.");
  const pool = await loadComparativeSelectionPool({client: db, environmentKey: environment, microSkillKey: skill});
  if (pool.status !== "ready" || skill === IRREGULAR_COMPARISON_SKILL) return bundles;
  return bundles.map(bundle => {
    if (bundle.sourceSenseReviewedAt || bundle.senseSet.senses.length !== 1) return bundle;
    const family = pool.families.find(row => row.words.some(word => word.canonicalWordId === bundle.wordId));
    const word = family?.words.find(row => row.canonicalWordId === bundle.wordId);
    if (!family || !word) return bundle;
    const change = family.transformations.find(row => row.result === word.word);
    const base = family.words[0].word;
    const stem = change?.stem ?? base;
    const sense = bundle.senseSet.senses[0];
    const parts: import("./canonical-morphology").CanonicalPart[] = [
      {id: "base", kind: "base", sourceText: base, surfaceText: stem, gloss: family.meaning,
        displayRange: {start: 0, end: stem.length}},
    ];
    if (change) parts.push({id: "ending", kind: "suffix", sourceText: change.ending, surfaceText: change.ending,
      gloss: word.degree === "comparative" ? "to a greater degree" : "to the greatest degree",
      displayRange: {start: stem.length, end: word.word.length}});
    return {...bundle, senseSet: {...bundle.senseSet, senses: [{...sense, partOfSpeech: "adjective",
      definition: sense.definition || (word.degree === "base" ? family.meaning
        : `The ${word.degree} form of “${base}” (${family.meaning}).`)}]},
      analyses: bundle.analyses.length ? bundle.analyses : [{
        senseId: sense.id, parts, joins: change ? [{afterPartId: "base", beforePartId: "ending", joinType: "none" as const}] : [],
        transformations: change && stem !== base ? [{type: "base_spelling_change", sourcePartId: "base",
          sourceText: base, surfaceText: stem, explanation: change.explanation}] : [],
        wordSum: `${parts.map(part => part.sourceText).join(" + ")} → ${word.word}`,
        familyKey: "", componentPartId: "base", relationshipKind: change ? "regular_inflection" : "free_base",
        requestedSkillKeys: [],
      }]};
  });
}

export async function loadComparativeWorkbookFacts(db:Db,skill:ComparativeMicroSkill,bundles:Awaited<ReturnType<typeof loadReviewedMeaningBundles>>) {
  const environment=ingReviewEnvironment();
  if(!environment)throw new Error("Comparison review is unavailable.");
  const pool=await loadComparativeSelectionPool({client:db,microSkillKey:skill,environmentKey:environment});
  const drafts=await loadComparativeDrafts(db,skill);
  return new Map(bundles.map(bundle=>{
    const saved=drafts.find(d=>d.canonical_word_id===bundle.wordId)?.payload.routeContents.find(r=>r.microSkillKey===skill)?.content.comparison as ComparativeWorkbookFacts|undefined;
    const family=pool.status==="ready"?pool.families.find(f=>[...f.words,...(f.supportingWords??[])].some(w=>w.canonicalWordId===bundle.wordId)):undefined;
    return [bundle.wordId,saved??{comparison_base:family?.words[0].word??(skill === IRREGULAR_COMPARISON_SKILL ? irregularGroup(bundle.displayWord.toLowerCase())?.base : "")??"",comparison_base_sense:"",comparison_eligibility:family?COMPARATIVE_ELIGIBILITY[skill === IRREGULAR_COMPARISON_SKILL ? 2 : 1]:"Review",comparison_paired_sentence:family?.content.pairedSentence.segments.map((s,i)=>s+(family.content.pairedSentence.targets[i]?.word??"")).join("")??"",comparison_paired_sentence_est_first: family?.content.pairedSentenceVariants?.find(p=>p.targets[0].degree==="superlative")?.segments.map((s,i)=>s+(family.content.pairedSentenceVariants!.find(p=>p.targets[0].degree==="superlative")!.targets[i]?.word??"")).join("")??""}];
  }));
}
