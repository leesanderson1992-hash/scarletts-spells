import "server-only";
import { requestReadFetch, mapReadBatches } from "./read-batches";
import { canonicalIntakeSourceSkill } from "@/lib/adle/canonical-intake/source-skill";
/* eslint-disable @typescript-eslint/no-explicit-any -- governed intake tables precede generated types */

import { canonicalWordSkillPair } from "@/lib/adle/canonical-intake";
import { resolveCanonicalIntakeRoute } from "@/lib/adle/canonical-intake/route-readiness";
import { routeActivationFacts } from "@/lib/adle/loaders/canonical-intake-live";
import { ADLE_PILOT_CHILD_BAND } from "@/lib/adle/loaders/composer-facts-loader";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

import {
  projectReadiness,
  type Facets,
  type RouteFact,
} from "./readiness-projection";
import { intakeOutcome, type IntakeOutcome, distinctOccurrences, distinctUsersWaiting, groupIsArchived, groupMatchesView, matchesProjectedUnresolvedView, summarizeReadiness, type MicroSkillDemand, type ReadinessView } from "./readiness-groups";
import { compareReadinessRows, matchesWithoutFilter, type ReadinessControls } from "./readiness-controls";

export type { ReadinessView } from "./readiness-groups";
export type ReadinessRow = {
  key: string;
  word: string;
  misspellings: string[];
  dictionaryWordId: string | null;
  intake: IntakeOutcome;
  microSkillKey: string;
  routeId: string;
  routeVersion: string;
  occurrences: number;
  usersWaiting: number;
  waitingCandidates: number;
  archived: boolean;
  facets: Facets;
  lastEvaluatedAt: string | null;
  lastSeenAt: string | null;
  history: Array<{ id: string; type: string; at: string }>;
};
export type ReadinessOverview = {
  occurrencesTotal: number;
  usersWaiting: number;
  topThree: MicroSkillDemand[];
};

type Demand = {
  id: string;
  normalized_target_token: string;
  micro_skill_key: string;
  route_id: string;
  route_version: string;
  lifecycle_status: string;
  archived_at: string | null;
  last_seen_at: string;
};
type Candidate = {
  id: string;
  child_id: string;
  source_candidate_mapping_id: string;
  normalized_target_token: string;
  micro_skill_key: string;
  candidate_state: string;
  last_evaluated_at: string | null;
  canonical_word_id: string | null;
  learning_item_id: string | null;
  activationConfirmed: boolean;
};
type Link = { candidate_id: string; demand_id: string; link_status: string };
type Group = { key: string; word: string; skill: string; demands: Demand[]; candidates: Candidate[]; waiting: Candidate[]; archived: boolean; intakeResolved?: boolean };

const PAGE_SIZE = 25;
const BLOCKED = new Set(["pending_mapping", "pending_content", "error_retryable"]);
const key = (word: string, skill: string) => `${word}\u0000${skill}`;

async function readAll(db: any, table: string, columns: string): Promise<any[]> {
  const rows: any[] = [];
  for (let start = 0; ; start += 250) {
    const { data, error } = await db.from(table).select(columns).order("id").range(start, start + 249);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < 250) return rows;
  }
}

function latest(values: Array<string | null | undefined>): string | null {
  return values.filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
}

export async function loadReadinessRows(params: {
  view: ReadinessView;
  search: string;
  page: number;
  controls?: ReadinessControls;
  all?: boolean;
}): Promise<{ rows: ReadinessRow[]; total: number; overview: ReadinessOverview; microSkills: string[] }> {
  const controls = params.controls ?? { microSkill: "", without: "all", sort: "usersWaiting", direction: "desc" } as const;
  const db = createServiceRoleClient({ readFetch: requestReadFetch() }) as any;
  const [demands, candidates, links] = await Promise.all([
    readAll(db, "adle_canonical_intake_demands", "id,normalized_target_token,micro_skill_key,route_id,route_version,lifecycle_status,archived_at,last_seen_at"),
    readAll(db, "adle_canonical_intake_candidates", "id,child_id,source_candidate_mapping_id,normalized_target_token,micro_skill_key,candidate_state,last_evaluated_at,canonical_word_id,learning_item_id"),
    readAll(db, "adle_canonical_intake_candidate_demands", "id,candidate_id,demand_id,link_status"),
  ]) as [Demand[], Candidate[], Link[]];
  const learningIds = [...new Set(candidates.flatMap((candidate) => candidate.learning_item_id ? [candidate.learning_item_id] : []))];
  const learningItems: Array<{ id: string; child_id: string; canonical_word_id: string; micro_skill_key: string }> = [];
  for (let start = 0; start < learningIds.length; start += 500) {
    const result = await db.from("adle_learning_items").select("id,child_id,canonical_word_id,micro_skill_key").in("id", learningIds.slice(start, start + 500));
    if (result.error) throw new Error(`Intake activation receipts: ${result.error.message}`);
    learningItems.push(...(result.data ?? []));
  }
  const learningById = new Map(learningItems.map((item) => [item.id, item]));
  for (const candidate of candidates) {
    const item = candidate.learning_item_id ? learningById.get(candidate.learning_item_id) : null;
    candidate.activationConfirmed = Boolean(item && item.child_id === candidate.child_id &&
      item.canonical_word_id === candidate.canonical_word_id && item.micro_skill_key === candidate.micro_skill_key);
  }
  const groups = new Map<string, Group>();
  const candidateById = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const demandById = new Map(demands.map((demand) => [demand.id, demand]));
  for (const demand of demands) {
    const groupKey = key(demand.normalized_target_token, demand.micro_skill_key);
    let group = groups.get(groupKey);
    if (!group) {
      group = { key: groupKey, word: demand.normalized_target_token, skill: demand.micro_skill_key,
        demands: [], candidates: [], waiting: [], archived: false };
      groups.set(groupKey, group);
    }
    group.demands.push(demand);
  }
  for (const candidate of candidates) {
    const groupKey = key(candidate.normalized_target_token, candidate.micro_skill_key);
    let group = groups.get(groupKey);
    if (!group) {
      // A ready intake goes straight to ADLE without ever creating a blocked
      // demand. Its persisted receipt still belongs in resolved history.
      group = { key: groupKey, word: candidate.normalized_target_token, skill: candidate.micro_skill_key,
        demands: [], candidates: [], waiting: [], archived: false };
      groups.set(groupKey, group);
    }
    group.candidates.push(candidate);
    if (!group.demands.length && BLOCKED.has(candidate.candidate_state)) group.waiting.push(candidate);
  }
  // A reclassified activated candidate keeps its original resolved demand as
  // history. Keep the exact resolved link in that old group so it does not
  // reappear as an unresolved old-skill intake case after the current route moves.
  for (const link of links) {
    if (link.link_status !== "resolved") continue;
    const demand = demandById.get(link.demand_id);
    const candidate = candidateById.get(link.candidate_id);
    if (!demand || !candidate || demand.micro_skill_key === candidate.micro_skill_key) continue;
    const group = groups.get(key(demand.normalized_target_token, demand.micro_skill_key));
    if (group && !group.candidates.some((row) => row.id === candidate.id)) group.candidates.push(candidate);
  }
  for (const link of links) {
    if (link.link_status !== "waiting") continue;
    const demand = demandById.get(link.demand_id);
    const candidate = candidateById.get(link.candidate_id);
    if (!demand || !candidate || !BLOCKED.has(candidate.candidate_state)) continue;
    const group = groups.get(key(demand.normalized_target_token, demand.micro_skill_key));
    if (group && !group.waiting.some((row) => row.id === candidate.id)) group.waiting.push(candidate);
  }
  for (const group of groups.values()) {
    group.archived = groupIsArchived(group.demands);
    group.intakeResolved = intakeOutcome(group.demands, group.candidates).resolved;
  }
  const allGroups = [...groups.values()];
  const search = params.search.trim().toLowerCase();
  const viewGroups = allGroups.filter((group) => groupMatchesView(group, params.view));
  const microSkills = [...new Set(viewGroups.map((group) => group.skill))].sort();
  const matchingGroups = viewGroups.filter((group) =>
    (!controls.microSkill || group.skill === controls.microSkill) &&
    (!search || group.word.includes(search) || group.skill.toLowerCase().includes(search)));
  // Intake history can be sorted and paged before expensive live route checks.
  // Facet filters and unresolved tabs still inspect the complete matching set.
  const earlyPage = !params.all && ["resolved", "archived"].includes(params.view) &&
    controls.without === "all" && ["word", "microSkillKey", "occurrences", "usersWaiting"].includes(controls.sort);
  const groupRows = matchingGroups.map(group => ({ key: group.key, word: group.word, microSkillKey: group.skill,
    occurrences: distinctOccurrences(group.candidates), usersWaiting: distinctUsersWaiting(group.waiting), facets: {} as Facets }));
  if (earlyPage) groupRows.sort((a, b) => compareReadinessRows(a, b, controls));
  const selectedKeys = new Set(groupRows.slice((params.page - 1) * PAGE_SIZE, params.page * PAGE_SIZE).map(row => row.key));
  const pageGroups = earlyPage ? matchingGroups.filter(group => selectedKeys.has(group.key)) : matchingGroups;
  const emptyOverview = { occurrencesTotal: 0, usersWaiting: 0, topThree: [] };
  if (!matchingGroups.length) return { rows: [], total: 0, overview: emptyOverview, microSkills };
  if (!pageGroups.length) return { rows: [], total: matchingGroups.length, microSkills, overview: summarizeReadiness(groupRows,
    new Map(matchingGroups.map(group => [group.key, group.candidates])), new Map(matchingGroups.map(group => [group.key, group.waiting]))) };

  const targets = [...new Set(pageGroups.map((group) => group.word))];
  const skillKeys = [...new Set(pageGroups.map((group) => group.skill))];
  const sourceIds = [...new Set(pageGroups.flatMap((group) => group.candidates.map((candidate) => candidate.source_candidate_mapping_id)))];
  const [wordResult, skillResult, sourceResult, contentResult, supportResult, reclassificationResult] = await Promise.all([
    db.from("canonical_teaching_dictionary_words").select("id,normalised_word,row_status,review_status,dialect_code,age_band,frequency_band").in("normalised_word", targets),
    db.from("micro_skill_catalog").select("micro_skill_key,mastery_domain_key,skill_cluster_key,is_active,is_assignable").in("micro_skill_key", skillKeys),
    sourceIds.length ? db.from("parent_verified_spelling_candidate_mappings").select("id,child_id,misspelling_normalized,correct_spelling_normalized,micro_skill_key").in("id", sourceIds) : Promise.resolve({ data: [], error: null }),
    db.from("canonical_teaching_dictionary_content_versions").select("micro_skill_key,version_status,is_active,final_readiness_review_status,child_friendly_explanation,rule_explanation").in("micro_skill_key", skillKeys),
    db.from("canonical_teaching_dictionary_word_support").select("canonical_word_id,micro_skill_key,support_role,row_status,review_status").in("micro_skill_key", skillKeys),
    sourceIds.length ? db.from("adle_pending_intake_skill_reclassifications")
      .select("source_candidate_mapping_id,old_micro_skill_key,new_micro_skill_key")
      .in("source_candidate_mapping_id", sourceIds) : Promise.resolve({ data: [], error: null }),
  ]);
  for (const result of [wordResult, skillResult, sourceResult, contentResult, supportResult, reclassificationResult])
    if (result.error) throw new Error(`Readiness facts: ${result.error.message}`);
  const effectiveSkillBySource = new Map((reclassificationResult.data ?? []).map((row: any) =>
    [row.source_candidate_mapping_id, row]));
  if (process.env.ADLE_RESOLVER_RECONCILIATION_ENABLED === "true" && sourceIds.length) {
    const outcomes = await db.from("adle_resolver_change_source_outcomes")
      .select("source_candidate_mapping_id,change_id,outcome")
      .in("source_candidate_mapping_id", sourceIds).in("outcome", ["moved", "requeued"]);
    if (outcomes.error) throw new Error(`Resolver change outcomes: ${outcomes.error.message}`);
    const changeIds = [...new Set((outcomes.data ?? []).map((row: any) => row.change_id))];
    if (changeIds.length) {
      const changes = await db.from("adle_resolver_change_reconciliations")
        .select("id,sequence_number,new_micro_skill_key").in("id", changeIds);
      if (changes.error) throw new Error(`Resolver change authority: ${changes.error.message}`);
      const changeById = new Map((changes.data ?? []).map((row: any) => [row.id, row]));
      const latestBySource = new Map<string, { sequence: number; skill: string }>();
      for (const outcome of outcomes.data ?? []) {
        const change = changeById.get(outcome.change_id) as any;
        if (!change) continue;
        const sequence = Number(change.sequence_number);
        if (sequence > (latestBySource.get(outcome.source_candidate_mapping_id)?.sequence ?? -1))
          latestBySource.set(outcome.source_candidate_mapping_id,
            { sequence, skill: change.new_micro_skill_key });
      }
      for (const [sourceId, route] of latestBySource)
        effectiveSkillBySource.set(sourceId, { new_micro_skill_key: route.skill, resolver_change: true });
    }
  }
  const sources = (sourceResult.data ?? []).map((source: any) => {
    const receipt = effectiveSkillBySource.get(source.id) as any;
    return { ...source, micro_skill_key: canonicalIntakeSourceSkill(source.micro_skill_key, receipt) };
  });
  const misspellings = [...new Set(sources.map((source: any) => source.misspelling_normalized))];
  const mappingResult = misspellings.length
    ? await db.from("spelling_canonical_mappings")
      .select("id,misspelling_normalized,correct_spelling_normalized,micro_skill_key,mapping_status,resolver_visibility_status")
      .in("misspelling_normalized", misspellings)
    : { data: [], error: null };
  if (mappingResult.error) throw new Error(`Canonical mappings: ${mappingResult.error.message}`);
  const mappingIds = (mappingResult.data ?? []).map((mapping: any) => mapping.id);
  const visibilityResult = mappingIds.length
    ? await db.from("spelling_canonical_mapping_events").select("mapping_id")
      .in("mapping_id", mappingIds).eq("event_type", "resolver_visibility_enabled")
      .eq("new_resolver_visibility_status", "visible")
    : { data: [], error: null };
  if (visibilityResult.error) throw new Error(`Resolver visibility: ${visibilityResult.error.message}`);
  const visibleIds = new Set((visibilityResult.data ?? []).map((row: any) => row.mapping_id));
  const childIds = [...new Set(pageGroups.flatMap((group) =>
    (group.waiting.length ? group.waiting : group.candidates.slice(0, 1)).map((candidate) => candidate.child_id)))];
  const routeFactsByChild = new Map(await mapReadBatches(childIds, 3, async (childId) => {
    // A child's readiness never depends on another child's unrelated lesson
    // groups. Keep child-specific route gates while avoiding duplicate rosters.
    const relevant = pageGroups.filter(group =>
      (group.waiting.length ? group.waiting : group.candidates.slice(0, 1)).some(candidate => candidate.child_id === childId));
    const targets = relevant.flatMap(group => (wordResult.data ?? [])
      .filter((word: any) => word.normalised_word === group.word)
      .map((word: any) => ({ canonicalWordId: word.id as string, microSkillKey: group.skill })));
    return [childId, await routeActivationFacts(db, childId, targets,
      [...new Set(relevant.map(group => group.skill))])] as const;
  }));

  const rows: ReadinessRow[] = pageGroups.map((group) => {
    const skill = (skillResult.data ?? []).find((row: any) => row.micro_skill_key === group.skill);
    const route = resolveCanonicalIntakeRoute(group.skill, skill?.skill_cluster_key ?? null);
    const wordRows = (wordResult.data ?? []).filter((word: any) => word.normalised_word === group.word);
    const relevantChildren = [...new Set((group.waiting.length ? group.waiting : group.candidates.slice(0, 1)).map((candidate) => candidate.child_id))];
    const closureWordId = relevantChildren.map((childId) => routeFactsByChild.get(childId)?.baseWordClosureWords.find((word) =>
      word.normalisedWord === group.word && word.microSkillKey === group.skill)?.canonicalWordId).find(Boolean);
    const canonicalWordId = wordRows.find((word: any) => word.row_status === "active" && word.review_status === "approved_for_first_exposure")?.id ??
      group.candidates.find((candidate) => candidate.canonical_word_id)?.canonical_word_id ?? closureWordId ?? null;
    const exactPair = canonicalWordId ? canonicalWordSkillPair(canonicalWordId, group.skill) : null;
    const routeFacts: RouteFact[] = relevantChildren.map((childId) => {
      const facts = routeFactsByChild.get(childId);
      const exact = facts?.routeReadiness.find((fact) => fact.canonicalWordId === canonicalWordId && fact.microSkillKey === group.skill);
      return { childId, enabled: facts?.enabled.has(group.skill) ?? false,
        readyPair: exactPair ? (facts?.readyPairs.has(exactPair) ?? false) : false,
        exactReady: exact?.ready ?? null,
        contentReady: exact?.contentReady ?? null,
        memberReady: exact?.memberReady ?? null,
        activationReady: exact?.activationReady ?? null,
        routeActive: exact?.routeActive ?? null,
        childEligible: exact?.childEligible ?? null,
        blockerCodes: exact?.blockers ? [...exact.blockers] : [],
        contentEvidence: exact?.evidence?.map((item) => item.status ?? "") ?? [],
        hasSelector: (facts?.selectorProfiles ?? []).some((profile: any) => profile.micro_skill_key === group.skill &&
          profile.row_status === "active" && profile.review_status === "approved_for_first_exposure"),
      };
    });
    const teachingRow = (contentResult.data ?? []).find((content: any) => content.micro_skill_key === group.skill && content.is_active);
    const relevantSourceIds = new Set((group.waiting.length ? group.waiting : group.candidates)
      .map((candidate) => candidate.source_candidate_mapping_id));
    const misspellings = [...new Set<string>(sources.filter((source: any) =>
      relevantSourceIds.has(source.id) && source.correct_spelling_normalized === group.word &&
      source.micro_skill_key === group.skill).map((source: any) => source.misspelling_normalized as string))].sort();
    const facets = projectReadiness({
      target: group.word, microSkillKey: group.skill, routeId: route.routeId,
      candidates: sources.filter((source: any) => source.correct_spelling_normalized === group.word && source.micro_skill_key === group.skill &&
        (!group.waiting.length || group.waiting.some((candidate) => candidate.source_candidate_mapping_id === source.id)))
        .map((source: any) => ({ childId: source.child_id, misspelling: source.misspelling_normalized,
          target: source.correct_spelling_normalized, microSkillKey: source.micro_skill_key })),
      mappings: (mappingResult.data ?? []).map((mapping: any) => ({
        misspelling: mapping.misspelling_normalized, target: mapping.correct_spelling_normalized,
        microSkillKey: mapping.micro_skill_key, status: mapping.mapping_status,
        visibility: mapping.resolver_visibility_status, hasEnableEvent: visibleIds.has(mapping.id),
      })),
      words: wordRows.map((word: any) => ({ id: word.id, target: word.normalised_word,
        rowStatus: word.row_status, reviewStatus: word.review_status, dialectCode: word.dialect_code,
        ageBand: word.age_band, frequencyBand: word.frequency_band })),
      routeFacts,
      teaching: teachingRow ? { active: teachingRow.version_status === "active" && teachingRow.is_active,
        signedOff: teachingRow.final_readiness_review_status === "signed_off",
        childExplanation: teachingRow.child_friendly_explanation, ruleExplanation: teachingRow.rule_explanation } : null,
      skill: skill ? { active: skill.is_active, assignable: skill.is_assignable, domain: skill.mastery_domain_key } : null,
      hasApprovedSupport: (supportResult.data ?? []).some((support: any) => support.canonical_word_id === canonicalWordId &&
        support.micro_skill_key === group.skill && support.row_status === "active" &&
        support.review_status === "approved_for_first_exposure" &&
        ["support_example", "review_example"].includes(support.support_role)),
      allowedAgeBands: ADLE_PILOT_CHILD_BAND.allowedAgeBands,
      allowedFrequencyBands: ADLE_PILOT_CHILD_BAND.allowedFrequencyBands,
    });
    const dictionaryHref = canonicalWordId
      ? `/admin/teaching-dictionary/${canonicalWordId}`
      : `/admin/teaching-dictionary?q=${encodeURIComponent(group.word)}`;
    const currentResolverSkills = [...new Set<string>((mappingResult.data ?? []).filter((mapping: any) =>
      mapping.correct_spelling_normalized === group.word && misspellings.includes(mapping.misspelling_normalized) &&
      mapping.mapping_status === "active").map((mapping: any) => mapping.micro_skill_key))];
    const resolverSkill = currentResolverSkills.length === 1 ? currentResolverSkills[0] : group.skill;
    facets.resolver.href = `/admin/canonical-mappings/resolve?word=${encodeURIComponent(group.word)}&skill=${encodeURIComponent(resolverSkill)}`;
    facets.dictionary.href = `${dictionaryHref}#td-overview`;
    facets.metadata.href = `${dictionaryHref}#td-overview`;
    facets.teaching.href = route.routeId === "weak_vowel_word_lab"
      ? `${dictionaryHref}#td-route-${group.skill}`
      : `/admin/adle-lesson-readiness?route=${encodeURIComponent(route.routeId)}&skill=${encodeURIComponent(group.skill)}`;
    facets.lesson.href = `/admin/adle-lesson-readiness?route=${encodeURIComponent(route.routeId)}&skill=${encodeURIComponent(group.skill)}`;
    const intake = intakeOutcome(group.demands, group.candidates);
    if (intake.state === "waiting" && Object.values(facets).every((facet) => facet.state === "complete")) intake.label = "Ready · awaiting intake";
    return { key: group.key, word: group.word, misspellings, dictionaryWordId: wordRows.filter((word: any) => word.row_status === "active").length === 1 ? wordRows.find((word: any) => word.row_status === "active")!.id : null,
      intake, microSkillKey: group.skill,
      routeId: route.routeId, routeVersion: route.routeVersion,
      occurrences: distinctOccurrences(group.candidates),
      usersWaiting: distinctUsersWaiting(group.waiting),
      waitingCandidates: group.waiting.length, archived: group.archived, facets,
      lastEvaluatedAt: latest(group.candidates.map((candidate) => candidate.last_evaluated_at)),
      lastSeenAt: latest(group.demands.map((demand) => demand.last_seen_at)), history: [] };
  });
  const visibleRows = rows.filter((row) =>
    (params.view !== "current" && params.view !== "other" ||
      matchesProjectedUnresolvedView({ waitingCandidates: row.waitingCandidates,
        states: Object.values(row.facets).map((facet) => facet.state) }, params.view)) &&
    matchesWithoutFilter(row, controls.without));
  const visibleKeys = new Set(visibleRows.map((row) => row.key));
  const visibleGroups = pageGroups.filter((group) => visibleKeys.has(group.key));
  const overviewGroups = earlyPage ? matchingGroups : visibleGroups;
  const overview = summarizeReadiness(earlyPage ? groupRows : visibleRows,
    new Map(overviewGroups.map((group) => [group.key, group.candidates])),
    new Map(overviewGroups.map((group) => [group.key, group.waiting])));
  visibleRows.sort((a, b) => compareReadinessRows(a, b, controls));
  return { rows: params.all || earlyPage ? visibleRows : visibleRows.slice((params.page - 1) * PAGE_SIZE, params.page * PAGE_SIZE),
    total: earlyPage ? matchingGroups.length : visibleRows.length, overview, microSkills };
}
