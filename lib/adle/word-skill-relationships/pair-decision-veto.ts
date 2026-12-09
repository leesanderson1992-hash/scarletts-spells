import { mergeSuffixAuthorityInputs } from "./suffix-skill-merge";
import type { PairDecisionForMerge } from "./base-word-merge";
import { suffixSkillForNewWork, suffixSkillReadKeys } from "../morphology/suffix-curriculum";
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdleRouteActivationEnvironment } from "../route-activation-environment";
import { recordAdleReadPage } from "../observability/read-metrics";
import { canonicalPairKey } from "./pair-key";

const PAGE_SIZE = 100;

/** Daily-plan proficiency needs the complete withdrawal set across its
 * dictionary support pool. Read only current deassignments, in bounded pages. */
export async function loadAllCurrentPairDeassignments(input: {
  client: SupabaseClient;
  environmentKey: AdleRouteActivationEnvironment;
}): Promise<ReadonlySet<string>> {
  const decisions: PairDecisionForMerge[] = [];
  let afterSequence = 0;
  for (;;) {
    const started = performance.now();
    const { data, error } = await input.client.from("teaching_dictionary_pair_latest_decisions")
      .select("id,canonical_word_id,micro_skill_key,sequence_number,action")
      .eq("environment_key", input.environmentKey)
      .gt("sequence_number", afterSequence)
      .order("sequence_number", { ascending: true })
      .limit(500);
    recordAdleReadPage("teaching_dictionary_pair_latest_decisions", data ?? [], performance.now() - started);
    if (error) throw new Error(`all pair decision veto read: ${error.message}`);
    for (const row of data ?? []) {
      decisions.push({ id: row.id, canonicalWordId: row.canonical_word_id, microSkillKey: row.micro_skill_key,
        action: row.action, sequenceNumber: row.sequence_number });
      afterSequence = row.sequence_number;
    }
    if ((data ?? []).length < 500) return new Set(mergeSuffixAuthorityInputs([], decisions, "runtime").decisions
      .filter(row => row.action === "deassign").map(row => canonicalPairKey(row.canonicalWordId, row.microSkillKey)));
  }
}

/** The latest governed decision is an explicit veto over otherwise reviewed
 * route membership. Read only the candidate pairs for this assignment. */
export async function loadCurrentPairDeassignments(input: {
  client: SupabaseClient;
  environmentKey: AdleRouteActivationEnvironment;
  pairs: readonly { canonicalWordId: string; microSkillKey: string }[];
}): Promise<ReadonlySet<string>> {
  const ids = [...new Set(input.pairs.map((pair) => pair.canonicalWordId).filter(Boolean))];
  const skills = [...new Set(input.pairs.flatMap(pair => suffixSkillReadKeys(pair.microSkillKey)).filter(Boolean))];
  const deassigned = new Set<string>();
  const decisions: PairDecisionForMerge[] = [];
  if (ids.length === 0 || skills.length === 0) return deassigned;
  for (let offset = 0; offset < ids.length; offset += PAGE_SIZE) {
    const started = performance.now();
    const { data, error } = await input.client.from("teaching_dictionary_pair_latest_decisions")
      .select("id,canonical_word_id,micro_skill_key,sequence_number,action")
      .eq("environment_key", input.environmentKey)
      .in("micro_skill_key", skills)
      .in("canonical_word_id", ids.slice(offset, offset + PAGE_SIZE));
    recordAdleReadPage("teaching_dictionary_pair_latest_decisions", data ?? [], performance.now() - started);
    if (error) throw new Error(`pair decision veto read: ${error.message}`);
    for (const row of data ?? []) {
      decisions.push({ id: row.id, canonicalWordId: row.canonical_word_id, microSkillKey: row.micro_skill_key,
        action: row.action, sequenceNumber: row.sequence_number });
    }
  }
  const vetoes = new Set(mergeSuffixAuthorityInputs([], decisions).decisions.filter(row => row.action === "deassign")
    .map(row => canonicalPairKey(row.canonicalWordId, row.microSkillKey)));
  for (const pair of input.pairs) {
    if (vetoes.has(canonicalPairKey(pair.canonicalWordId, suffixSkillForNewWork(pair.microSkillKey))))
      deassigned.add(canonicalPairKey(pair.canonicalWordId, pair.microSkillKey));
  }
  return deassigned;
}
