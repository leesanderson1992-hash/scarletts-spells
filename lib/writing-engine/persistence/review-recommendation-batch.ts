import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { suffixRuntimeSkillForNewWork } from "../../adle/morphology/suffix-curriculum";
import { resolveAdleRouteActivationEnvironment } from "../../adle/route-activation-environment";
import { createServiceRoleClient } from "../../supabase/service-role";
import { readAllRows } from "../../supabase/read-all";
import { findRecommendationCanonicalExactPairMappings } from "./spelling-canonical-mappings";
import { loadStage2aRecommendationBatch } from "./stage2a-micro-skill-recommendation";
import type { WritingEngineStage2aWordMapMetadataSignal } from "../spelling/stage2a-micro-skill-recommendation";

export async function loadReviewRecommendationBatch(input: {
  supabase: SupabaseClient; parentUserId: string; childId: string;
  pairs: Array<{ observed: string; correction: string }>;
}) {
  const service = createServiceRoleClient();
  const normalize = (value: string) => value.trim().toLowerCase();
  const misspellings = [...new Set(input.pairs.map(pair => normalize(pair.observed)))];
  const corrections = [...new Set(input.pairs.map(pair => normalize(pair.correction)))];
  const environment = resolveAdleRouteActivationEnvironment();
  const [recommendationRows, mappings, catalog, diagnostics, words, vetoes] = await Promise.all([
    loadStage2aRecommendationBatch({ ...input, misspellings, corrections }),
    readAllRows<Record<string, unknown>>(() => service.from("spelling_canonical_mappings")
      .select("id,misspelling_normalized,correct_spelling_normalized,micro_skill_key,mapping_status,resolver_visibility_status")
      .in("misspelling_normalized",misspellings).in("correct_spelling_normalized",corrections)
      .eq("dialect_code","en-GB").eq("normalization_version","spelling_normalize_v1").eq("mapping_status","active")
      .order("created_at").order("id")),
    readAllRows<{ micro_skill_key: string }>(() => service.from("micro_skill_catalog").select("micro_skill_key")
      .eq("mastery_domain_key","D4").eq("is_active",true).eq("is_assignable",true).order("micro_skill_key")),
    readAllRows<{ id: string; misspelling_normalised: string; correction_normalised: string; micro_skill_key: string; confidence: string | null }>(() => service.from("canonical_spelling_word_map_diagnostic_examples")
      .select("id,misspelling_normalised,correction_normalised,micro_skill_key,confidence").in("misspelling_normalised",misspellings).order("id")),
    readAllRows<{ id: string; normalised_word: string; micro_skill_key: string }>(() => service.from("canonical_spelling_word_map_words")
      .select("id,normalised_word,micro_skill_key").in("normalised_word",corrections).order("id")),
    environment ? service.rpc("find_review_deassigned_micro_skills_batch", {
      p_words: corrections, p_dialect_code: "en-GB", p_environment_key: environment,
    }) : Promise.resolve({ data: [], error: null }),
  ]);
  if (mappings.error || catalog.error || vetoes.error) throw new Error("Current spelling recommendations could not be checked. Try again.");
  const deassignedByCorrection = new Map(corrections.map(word => [word, new Set<string>()]));
  for (const row of (vetoes.data ?? []) as Array<{ word: string; micro_skill_key: string }>) {
    deassignedByCorrection.get(row.word)?.add(row.micro_skill_key);
    deassignedByCorrection.get(row.word)?.add(suffixRuntimeSkillForNewWork(row.micro_skill_key));
  }
  const validMicroSkillKeys = new Set(catalog.data.map(row => row.micro_skill_key));
  return {
    recommendationRows,
    deassignedByCorrection,
    exactPairLookup: (pair: { misspellingNormalized: string | null | undefined; correctSpellingNormalized: string | null | undefined }) =>
      findRecommendationCanonicalExactPairMappings({ ...pair, supabase: service,
        deassignedMicroSkillKeys: deassignedByCorrection.get(normalize(pair.correctSpellingNormalized ?? "")) ?? new Set(),
        preloaded: { mappingRows: mappings.data, validMicroSkillKeys },
      }),
    wordMapLookup: async (pair: { misspellingNormalized: string | null | undefined; correctSpellingNormalized: string | null | undefined }): Promise<WritingEngineStage2aWordMapMetadataSignal[]> => {
      // Preserve the existing optional word-map failure behaviour.
      if (diagnostics.error || words.error) return [];
      const observed = normalize(pair.misspellingNormalized ?? ""), correction = normalize(pair.correctSpellingNormalized ?? "");
      return [
        ...diagnostics.data.filter(row => row.misspelling_normalised === observed && row.correction_normalised === correction)
          .map(row => ({ sourceId:row.id,misspellingNormalized:row.misspelling_normalised,correctSpellingNormalized:row.correction_normalised,microSkillKey:row.micro_skill_key,confidence:row.confidence ?? "medium" })),
        ...words.data.filter(row => row.normalised_word === correction)
          .map(row => ({ sourceId:row.id,wordNormalized:row.normalised_word,microSkillKey:row.micro_skill_key,confidence:"medium" })),
      ];
    },
  };
}
