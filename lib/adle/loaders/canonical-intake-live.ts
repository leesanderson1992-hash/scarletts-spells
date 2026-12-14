import { recoverUnseededResolverSources } from "../canonical-intake/recover-resolver-sources";
import { canonicalIntakeSourceSkill } from "../canonical-intake/source-skill";
import { canonicalBaseWordWorkflowEnabled } from "../base-word-canonical-workflow";
import { suffixRuntimeSkillForNewWork } from "../morphology/suffix-curriculum";
import "server-only";
/* eslint-disable @typescript-eslint/no-explicit-any -- additive tables are intentionally ahead of generated Supabase types */

import type { SupabaseClient } from "@supabase/supabase-js";
import { loadRootOnlyWordIds } from "./root-only-entries";

import {
  canonicalWordSkillPair,
  isCanonicalIntakeEnabled,
  resolveCanonicalIntakeReadiness,
  type CanonicalIntakeBlockReason,
  type CanonicalIntakeMappingFact,
  type CanonicalIntakeResolution,
  type CanonicalIntakeRouteReadinessFact,
  type IntakeCandidateState,
  type IntakeDemandType,
  type IntakeReadinessBlocker,
} from "../canonical-intake";
import { compiledAffixMemberIds, compiledPrefixMemberIds } from "../canonical-intake/affix-compiler-readiness";
import { resolveCanonicalIntakeRoute } from "../canonical-intake/route-readiness";
import { loadSpecialistReleaseIntakeFacts, type SpecialistIntakeTarget } from "../canonical-intake/specialist-release-facts";
import {
  compileBaseWordCanonicalIntakeRouteFacts,
} from "../canonical-intake/base-word-route-readiness";
import { getCurriculumRouteDefinition } from "../curriculum-readiness/route-registry";
import { isBaseWordFamilyPilotEnabledForChild } from "../morphology/base-word-family-pilot-access";
import { loadDynamicPrefixProfiles } from "../morphology/dynamic-prefix-profile-loader";
import { isDynamicPrefixRouteEnabled } from "../morphology/dynamic-prefix-staging-access";
import {
  DYNAMIC_SUFFIX_PROFILE_KEYS,
  loadDynamicSuffixProfiles,
} from "../morphology/dynamic-suffix-profile-loader";
import { isDynamicSuffixRouteEnabled } from "../morphology/dynamic-suffix-route-gate";
import { ADLE_PILOT_CHILD_BAND } from "./composer-facts-loader";
import { resolveAdleRouteActivationEnvironment } from "../route-activation-environment";
import { projectPublishedBaseWordRelease } from "./published-base-family-words";
import { loadEnabledBaseWordReleaseAuthorities } from "./curriculum-release-authority";
import { isBaseWordIntakeSkill } from "../canonical-intake/route-readiness";
import {
  compileCompoundWordCanonicalIntakeRouteFacts,
  COMPOUND_WORD_ROUTE_ID,
  COMPOUND_WORD_ROUTE_VERSION,
  type CompoundWordClosureWordFact,
  type CompoundWordPublishedStructureFact,
  type CompoundWordReleaseFact,
} from "../canonical-intake/compound-word-release-readiness";
import {
  normalizeExactCandidateMappingIds,
  parseAuthorizedCandidateMappingIds,
} from "../canonical-intake/exact-id-handoff";

type AdleClient = SupabaseClient;

const BASE_WORD_ROUTE = getCurriculumRouteDefinition("base_word_lab", "v2") ??
  (() => {
    throw new Error("Base Word route is not registered");
  })();

const COMPOUND_WORD_ROUTE = getCurriculumRouteDefinition(
  COMPOUND_WORD_ROUTE_ID,
  COMPOUND_WORD_ROUTE_VERSION,
) ?? (() => {
  throw new Error("Compound Word v2 route is not registered");
})();

async function loadReleasedCompoundWordIntakeFacts(client: AdleClient, requestedSkills: readonly string[] = COMPOUND_WORD_ROUTE.supportedMicroSkillKeys) {
  const { data: releases, error: releasesError } = await client
    .from("adle_curriculum_release_manifests")
    .select("id,release_key,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,manifest_payload,published_at")
    .eq("route_id", COMPOUND_WORD_ROUTE_ID)
    .eq("route_version", COMPOUND_WORD_ROUTE_VERSION);
  if (releasesError) throwQuery("Compound Word curriculum releases", releasesError);
  const releaseIds = (releases ?? []).map((row: any) => row.id as string);
  if (releaseIds.length === 0) {
    return compileCompoundWordCanonicalIntakeRouteFacts({ releases: [], publishedStructures: [], closureWords: [] });
  }
  const [{ data: allDependencies, error: dependenciesError }, { data: structures, error: structuresError }] = await Promise.all([
    client.from("adle_curriculum_release_dependencies")
      .select("release_manifest_id,micro_skill_key,authority_type,authority_id,authority_key,authority_schema_version,semantic_fingerprint")
      .in("release_manifest_id", releaseIds)
      .in("micro_skill_key", [...requestedSkills]),
    client.from("canonical_teaching_dictionary_compound_structures_v2")
      .select("canonical_word_id,micro_skill_key,assignment_eligible,row_status,review_status,source_metadata")
      .in("micro_skill_key", [...requestedSkills]),
  ]);
  if (dependenciesError) throwQuery("Compound Word release dependencies", dependenciesError);
  if (structuresError) throwQuery("Compound Word published structures", structuresError);
  // Match the compiler's newest-release-per-skill rule before downloading
  // immutable projections. Historical packages cannot affect current intake.
  const newestBySkill = new Map<string, string>();
  const sortedReleases = [...(releases ?? [])].filter((release: any) => !Number.isNaN(Date.parse(release.published_at)))
    .sort((a: any, b: any) => Date.parse(b.published_at) - Date.parse(a.published_at) || b.id.localeCompare(a.id));
  for (const release of sortedReleases) for (const binding of allDependencies ?? []) {
    if (binding.release_manifest_id === release.id && !newestBySkill.has(binding.micro_skill_key))
      newestBySkill.set(binding.micro_skill_key, release.id);
  }
  const dependencies = (allDependencies ?? []).filter((binding: any) =>
    newestBySkill.get(binding.micro_skill_key) === binding.release_manifest_id);
  const selectedReleaseIds = new Set(newestBySkill.values());
  const authorityIds = [...new Set(dependencies.map((row: any) => row.authority_id as string))];
  const [{ data: authorities, error: authoritiesError }, { data: closureWords, error: closureWordsError }] = await Promise.all([
    client.from("adle_curriculum_dependency_authorities")
      .select("id,authority_type,authority_key,schema_version,semantic_fingerprint,micro_skill_key:semantic_projection->>microSkillKey,structures:semantic_projection->structures")
      .in("id", authorityIds),
    client.from("adle_teaching_dictionary_closure_words")
      .select("authority_id,canonical_word_id,display_word,dictation_sentence,dictation_target_token_index,dictation_target_end_exclusive,exact_governed_answer")
      .in("authority_id", authorityIds),
  ]);
  if (authoritiesError) throwQuery("Compound Word dependency authorities", authoritiesError);
  if (closureWordsError) throwQuery("Compound Word Teaching Dictionary closure", closureWordsError);
  const authorityById = new Map((authorities ?? []).map((row: any) => [row.id as string, row]));
  const releaseFacts: CompoundWordReleaseFact[] = [];
  for (const release of (releases ?? []).filter((row: any) => selectedReleaseIds.has(row.id))) {
    const releaseDependencies = (dependencies ?? []).filter((row: any) => row.release_manifest_id === (release as any).id);
    const skillKeys = [...new Set(releaseDependencies.map((row: any) => row.micro_skill_key as string))];
    for (const microSkillKey of skillKeys) {
      releaseFacts.push({
        releaseManifestId: (release as any).id,
        releaseKey: (release as any).release_key,
        releaseManifestSha256: (release as any).release_manifest_sha256,
        dependencyFingerprint: (release as any).dependency_fingerprint,
        routeId: (release as any).route_id,
        routeVersion: (release as any).route_version,
        activationRouteKey: (release as any).activation_route_key,
        payloadVersion: (release as any).payload_version,
        manifestPayload: (release as any).manifest_payload,
        microSkillKey,
        publishedAt: (release as any).published_at,
        dependencies: releaseDependencies.filter((row: any) => row.micro_skill_key === microSkillKey).map((row: any) => {
          const authority = authorityById.get(row.authority_id) as any;
          return {
            authorityType: row.authority_type,
            authorityId: row.authority_id,
            authorityKey: row.authority_key,
            authoritySchemaVersion: row.authority_schema_version,
            semanticFingerprint: row.semantic_fingerprint,
            authority: authority ? {
              id: authority.id,
              authorityType: authority.authority_type,
              authorityKey: authority.authority_key,
              schemaVersion: authority.schema_version,
              semanticFingerprint: authority.semantic_fingerprint,
              semanticProjection: { microSkillKey: authority.micro_skill_key, structures: authority.structures },
            } : null,
          };
        }),
      });
    }
  }
  return compileCompoundWordCanonicalIntakeRouteFacts({
    releases: releaseFacts,
    publishedStructures: (structures ?? []).map((row: any) => ({
      canonicalWordId: row.canonical_word_id,
      microSkillKey: row.micro_skill_key,
      assignmentEligible: row.assignment_eligible,
      rowStatus: row.row_status,
      reviewStatus: row.review_status,
      dependencyAuthorityId: typeof row.source_metadata?.dependencyAuthorityId === "string" ? row.source_metadata.dependencyAuthorityId : null,
    } satisfies CompoundWordPublishedStructureFact)),
    closureWords: (closureWords ?? []).map((row: any) => ({
      authorityId: row.authority_id,
      canonicalWordId: row.canonical_word_id,
      displayWord: row.display_word,
      dictationSentence: row.dictation_sentence,
      dictationTargetStart: row.dictation_target_token_index,
      dictationTargetEndExclusive: row.dictation_target_end_exclusive,
      exactGovernedAnswer: row.exact_governed_answer,
    } satisfies CompoundWordClosureWordFact)),
  });
}

export interface CanonicalIntakeLiveResult {
  enabled: boolean;
  eligible: number;
  inserted: number;
  strengthened: number;
  pendingMapping: number;
  pendingContent: number;
  demandsCreated: number;
  blocked: Array<{
    candidateMappingId: string;
    reason: CanonicalIntakeBlockReason;
    evidence: Record<string, unknown>;
    candidateState: IntakeCandidateState;
    demandType: IntakeDemandType;
    blockers: IntakeReadinessBlocker[];
    demandId?: string;
  }>;
}

function isoDate(value: unknown): string {
  const parsed = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(parsed)
    ? parsed
    : new Date().toISOString().slice(0, 10);
}

function throwQuery(
  context: string,
  error: { message?: string } | null | undefined,
): never {
  throw new Error(`${context}: ${error?.message ?? "unknown error"}`);
}

export async function routeActivationFacts(client: AdleClient, childId: string,
  targets: readonly SpecialistIntakeTarget[] = [],
  requestedSkillKeys: readonly string[] = targets.map(target => target.microSkillKey)) {
  const enabled = new Set<string>();
  const readyPairs = new Set<string>();
  const routeReadiness: CanonicalIntakeRouteReadinessFact[] = [];
  const baseWordClosureWords: Array<{
    activationRevisionId: string;
    microSkillKey: string;
    canonicalWordId: string;
    normalisedWord: string;
  }> = [];
  const activationEnvironment = resolveAdleRouteActivationEnvironment();
  // A Greek candidate is governed by its native published release. Loading
  // unrelated affix profiles here made an affix-read failure block Greek intake.
  if (requestedSkillKeys.length && requestedSkillKeys.every(skill => skill === "D4_MOR_ROOTS_COMMON_GREEK_ROOTS")) {
    const specialist = await loadSpecialistReleaseIntakeFacts({ client, childId,
      environmentKey: activationEnvironment ?? "local", targets: activationEnvironment ? targets : [] });
    return { ...specialist, selectorProfiles: [], baseWordClosureWords };
  }
  const requested = requestedSkillKeys.length ? new Set(requestedSkillKeys.map(suffixRuntimeSkillForNewWork)) : null;
  const compoundFactsPromise = (!requested || COMPOUND_WORD_ROUTE.supportedMicroSkillKeys.some(skill => requested.has(skill))) ? loadReleasedCompoundWordIntakeFacts(client, requested ? COMPOUND_WORD_ROUTE.supportedMicroSkillKeys.filter(skill => requested.has(skill)) : COMPOUND_WORD_ROUTE.supportedMicroSkillKeys)
    : Promise.resolve({ enabledSkills: [], readyPairs: [], routeReadiness: [] });
  const specialistFactsPromise = loadSpecialistReleaseIntakeFacts({ client, childId,
    environmentKey: activationEnvironment ?? "local", targets: activationEnvironment ? targets : [] });
  const { data: selectorProfiles, error: selectorProfileError } = await client
    .from("canonical_teaching_dictionary_transfer_selector_profiles")
    .select("micro_skill_key,row_status,review_status,allowed_age_bands")
    .eq("row_status", "active")
    .eq("review_status", "approved_for_first_exposure");
  if (selectorProfileError)
    throwQuery("canonical intake transfer selector profiles", selectorProfileError);
  for (const profile of selectorProfiles ?? []) {
    enabled.add((profile as any).micro_skill_key);
  }

  if (isDynamicPrefixRouteEnabled() && (!requested || [...requested].some(skill => skill.startsWith("D4_MOR_PREFIXES_")))) {
    const allowStagingProfiles =
      activationEnvironment === "staging";
    const { data: rawPrefixProfiles, error: rawPrefixError } = await client
      .from("canonical_teaching_dictionary_prefix_profiles")
      .select(
        "micro_skill_key,production_enabled,row_status,review_status,canonical_teaching_dictionary_prefix_members(canonical_word_id,assignment_eligible,row_status,review_status)",
      )
      .in("micro_skill_key", requested ? [...requested].filter(skill => skill.startsWith("D4_MOR_PREFIXES_")) : getCurriculumRouteDefinition("dynamic_prefix_word_lab", "v2")!.supportedMicroSkillKeys)
      .eq("row_status", "active").eq("review_status", "approved_for_first_exposure");
    if (rawPrefixError)
      throwQuery("canonical intake Prefix readiness facts", rawPrefixError);
    const { profiles } = await loadDynamicPrefixProfiles(client, childId, {
      allowStagingProfiles, microSkillKeys: requested ? [...requested] : undefined,
    });
    for (const profile of profiles) {
      if (!profile.productionEnabled) continue;
      enabled.add(profile.microSkillKey);
      for (const canonicalWordId of compiledPrefixMemberIds(profile)) {
        readyPairs.add(
          canonicalWordSkillPair(canonicalWordId, profile.microSkillKey),
        );
      }
    }
    for (const rawProfile of rawPrefixProfiles ?? []) {
      const profile = rawProfile as any;
      if (
        (profile.production_enabled !== true && !allowStagingProfiles) ||
        profile.row_status !== "active" ||
        profile.review_status !== "approved_for_first_exposure"
      )
        continue;
      enabled.add(profile.micro_skill_key);
      for (const rawMember of
        profile.canonical_teaching_dictionary_prefix_members ?? []) {
        const member = rawMember as any;
        const pair = canonicalWordSkillPair(
          member.canonical_word_id,
          profile.micro_skill_key,
        );
        const memberApproved =
          member.assignment_eligible === true &&
          member.row_status === "active" &&
          member.review_status === "approved_for_first_exposure";
        routeReadiness.push({
          canonicalWordId: member.canonical_word_id,
          microSkillKey: profile.micro_skill_key,
          ready: memberApproved && readyPairs.has(pair),
          blockers: !memberApproved
            ? ["profile_member_unapproved"]
            : readyPairs.has(pair)
              ? []
              : ["payload_not_compilable"],
          evidence: [
            {
              source: "canonical_teaching_dictionary_prefix_members",
              status: member.review_status,
            },
          ],
        });
      }
    }
  }

  if (isDynamicSuffixRouteEnabled() && (!requested || [...requested].some(skill => DYNAMIC_SUFFIX_PROFILE_KEYS.includes(skill as typeof DYNAMIC_SUFFIX_PROFILE_KEYS[number])))) {
    const allowStagingProfiles =
      activationEnvironment === "staging";
    const [{ data: rawSuffixProfiles, error: rawSuffixError }, loaded] =
      await Promise.all([
        client
          .from("canonical_teaching_dictionary_suffix_profiles")
          .select(
            "micro_skill_key,production_enabled,row_status,review_status,canonical_teaching_dictionary_suffix_members(canonical_word_id,assignment_eligible,row_status,review_status)",
          )
          .in("micro_skill_key", requested ? DYNAMIC_SUFFIX_PROFILE_KEYS.filter(skill => requested.has(skill)) : DYNAMIC_SUFFIX_PROFILE_KEYS)
          .eq("row_status", "active").eq("review_status", "approved_for_first_exposure"),
        loadDynamicSuffixProfiles(client, childId, { allowStagingProfiles, microSkillKeys: requested ? [...requested] : undefined,
          includeDerivedItyCandidates: process.env.ADLE_ITY_DERIVED_SELECTION_MODE === "enabled" }),
      ]);
    if (rawSuffixError)
      throwQuery("canonical intake Affix readiness facts", rawSuffixError);

    const loadedProfileByKey = new Map(
      loaded.profiles.map((profile) => [profile.microSkillKey, profile]),
    );
    for (const rawProfile of rawSuffixProfiles ?? []) {
      const profile = rawProfile as any;
      const profileKey = profile.micro_skill_key as string;
      if (profile.row_status !== "active" || profile.review_status !== "approved_for_first_exposure") continue;
      const profileEligible =
        (profile.production_enabled === true || allowStagingProfiles) &&
        profile.row_status === "active" &&
        profile.review_status === "approved_for_first_exposure";
      const loadedProfile = profileEligible
        ? loadedProfileByKey.get(profileKey)
        : undefined;
      if (loadedProfile?.productionEnabled) enabled.add(profileKey);
      const compiledIds = loadedProfile?.productionEnabled ? compiledAffixMemberIds(loadedProfile) : new Set<string>();
      if (profileKey === "D4_MOR_SUFFIXES_ITY" && loadedProfile?.productionEnabled
        && process.env.ADLE_ITY_DERIVED_SELECTION_MODE === "enabled") {
        for (const word of loadedProfile.wordsByCanonicalId.values()) {
          if (word.governance?.sourceKind !== "reviewed_morphology" || !compiledIds.has(word.canonicalWordId)) continue;
          readyPairs.add(canonicalWordSkillPair(word.canonicalWordId, profileKey));
          routeReadiness.push({ canonicalWordId: word.canonicalWordId, microSkillKey: profileKey,
            ready: true, blockers: [], evidence: [{ source: "canonical_teaching_dictionary_word_morphology", status: "approved_for_first_exposure" }] });
        }
      }
      for (const rawMember of
        profile.canonical_teaching_dictionary_suffix_members ?? []) {
        const member = rawMember as any;
        const canonicalWordId = member.canonical_word_id as string;
        const pair = canonicalWordSkillPair(canonicalWordId, profileKey);
        const memberApproved =
          member.assignment_eligible === true &&
          member.row_status === "active" &&
          member.review_status === "approved_for_first_exposure";
        const memberReady =
          compiledIds.has(canonicalWordId) &&
          memberApproved;
        if (memberReady) readyPairs.add(pair);
        routeReadiness.push({
          canonicalWordId,
          microSkillKey: profileKey,
          ready: memberReady,
          blockers: !profileEligible
            ? ["profile_not_enabled"]
            : !memberApproved
              ? ["profile_member_unapproved"]
              : memberReady
                ? []
                : ["payload_not_compilable"],
          evidence: [
            {
              source: "canonical_teaching_dictionary_suffix_members",
              status: member.review_status as string,
            },
          ],
        });
      }
    }
  }

  if (isBaseWordFamilyPilotEnabledForChild(childId) && (!requested || BASE_WORD_ROUTE.supportedMicroSkillKeys.some(skill => requested.has(skill)))) {
    if (!activationEnvironment) {
      const compoundFacts = await compoundFactsPromise;
      for (const skill of compoundFacts.enabledSkills) enabled.add(skill);
      for (const pair of compoundFacts.readyPairs) readyPairs.add(pair);
      routeReadiness.push(...compoundFacts.routeReadiness);
      const specialist = await specialistFactsPromise;
      for (const skill of specialist.enabled) enabled.add(skill);
      for (const pair of specialist.readyPairs) readyPairs.add(pair);
      routeReadiness.push(...specialist.routeReadiness);
      return { enabled, readyPairs, routeReadiness, selectorProfiles: selectorProfiles ?? [], baseWordClosureWords };
    }
    const activations = await loadEnabledBaseWordReleaseAuthorities({
      client,
      environmentKey: activationEnvironment,
      microSkillKeys: requested ? BASE_WORD_ROUTE.supportedMicroSkillKeys.filter(skill => requested.has(skill)) : BASE_WORD_ROUTE.supportedMicroSkillKeys,
    });
    const selectableActivations = canonicalBaseWordWorkflowEnabled(activationEnvironment)
      ? await Promise.all(activations.map(activation => {
        const wordIds = targets.filter(target => target.microSkillKey === activation.microSkillKey).map(target => target.canonicalWordId);
        return projectPublishedBaseWordRelease(client, activation, wordIds.length ? wordIds : undefined);
      }))
      : activations;
    const baseFacts = compileBaseWordCanonicalIntakeRouteFacts({ activations: selectableActivations });
    for (const activation of selectableActivations) {
      for (const word of activation.dictionaryWords) {
        baseWordClosureWords.push({
          activationRevisionId: activation.activationRevisionId,
          microSkillKey: activation.microSkillKey,
          canonicalWordId: word.canonicalWordId,
          normalisedWord: word.normalisedWord,
        });
      }
    }
    for (const skill of baseFacts.enabledSkills) enabled.add(skill);
    for (const pair of baseFacts.readyPairs) readyPairs.add(pair);
    routeReadiness.push(...baseFacts.routeReadiness);
  }
  const compoundFacts = await compoundFactsPromise;
  for (const skill of compoundFacts.enabledSkills) enabled.add(skill);
  for (const pair of compoundFacts.readyPairs) readyPairs.add(pair);
  routeReadiness.push(...compoundFacts.routeReadiness);
  const specialist = await specialistFactsPromise;
  for (const skill of specialist.enabled) enabled.add(skill);
  for (const pair of specialist.readyPairs) readyPairs.add(pair);
  routeReadiness.push(...specialist.routeReadiness);
  return {
    enabled,
    readyPairs,
    routeReadiness,
    selectorProfiles: selectorProfiles ?? [],
    baseWordClosureWords,
  };
}

async function persistEligibleIntake(
  client: AdleClient,
  resolution: Extract<CanonicalIntakeResolution, { status: "eligible" }>,
) {
  const { data, error } = await client.rpc("adle_persist_canonical_intake", {
    p_child_id: resolution.childId,
    p_canonical_word_id: resolution.canonicalWordId,
    p_micro_skill_key: resolution.microSkillKey,
    p_candidate_mapping_id: resolution.candidateMappingId,
    p_canonical_mapping_id: resolution.canonicalMappingId,
    p_misspelling_normalized: resolution.misspellingNormalized,
    p_correct_spelling_normalized: resolution.correctSpellingNormalized,
    p_source_ref: resolution.sourceRef,
    p_verified_on: resolution.verifiedOn,
    p_route_id: resolution.routeId,
    p_route_version: resolution.routeVersion,
    p_route_activation_id: resolution.routeActivationId ?? null,
    p_release_manifest_id: resolution.curriculumRelease?.releaseManifestId ?? null,
    p_release_manifest_sha256: resolution.curriculumRelease?.releaseManifestSha256 ?? null,
    p_dependency_fingerprint: resolution.curriculumRelease?.dependencyFingerprint ?? null,
  });
  if (error) throwQuery("canonical intake atomic persistence", error);
  return Boolean((data as Array<{ inserted?: boolean }> | null)?.[0]?.inserted);
}

async function persistBlockedIntake(
  client: AdleClient,
  resolution: Extract<CanonicalIntakeResolution, { status: "blocked" }>,
  normalizedTargetToken: string,
): Promise<{ demandId: string | null; demandCreated: boolean }> {
  const readiness = resolution.readiness;
  const primary = readiness.blockers[0];
  const { data, error } = await client.rpc(
    "adle_record_canonical_intake_blocked",
    {
      p_candidate_mapping_id: resolution.candidateMappingId,
      p_normalized_target_token:
        readiness.canonicalTargetToken ?? normalizedTargetToken,
      p_canonical_word_id: readiness.canonicalWordId ?? null,
      p_target_identity_status: readiness.targetIdentityStatus,
      p_route_id: readiness.routeId,
      p_route_version: readiness.routeVersion,
      p_micro_skill_key: readiness.microSkillKey,
      p_candidate_state: readiness.candidateState,
      p_blockers: readiness.blockers,
      p_readiness_fingerprint: readiness.readinessFingerprint,
      p_demand_type: primary.demandType,
      p_primary_blocker_code: primary.code,
    },
  );
  if (error) throwQuery("canonical intake blocked persistence", error);
  const row = (data as
    | Array<{ demand_id?: string; demand_created?: boolean }>
    | null)?.[0];
  return {
    demandId: typeof row?.demand_id === "string" ? row.demand_id : null,
    demandCreated: row?.demand_created === true,
  };
}

async function seedApprovedCandidate(
  client: AdleClient,
  candidate: {
    id: string;
    correct_spelling_normalized: string;
    micro_skill_key: string;
    source_adle_review_session_id?: string | null;
  },
  skillClusterKey: string | null,
) {
  const route = resolveCanonicalIntakeRoute(
    candidate.micro_skill_key,
    skillClusterKey,
  );
  const { error } = await client.rpc("adle_seed_canonical_intake_candidate", {
    p_candidate_mapping_id: candidate.id,
    p_normalized_target_token: candidate.correct_spelling_normalized,
    p_route_id: route.routeId,
    p_route_version: route.routeVersion,
    p_micro_skill_key: candidate.micro_skill_key,
    p_source_ref: candidate.source_adle_review_session_id
      ? `adle_review_parent_observation:${candidate.id}`
      : `parent_approval:${candidate.id}`,
  });
  if (error) throwQuery("canonical intake candidate seed", error);
}

/** Failure-isolated caller hook: the feature flag is the first gate and no
 * candidate outside the approved submission/child scope is read or written. */
export async function intakeApprovedSubmissionCorrections(params: {
  serviceClient: AdleClient;
  parentUserId: string;
  childId: string;
  submissionId: string;
  dryRun?: boolean;
  candidateMappingIds?: readonly string[];
  seedCandidates?: boolean;
}): Promise<CanonicalIntakeLiveResult> {
  return intakeApprovedParentVerifiedCorrections(params);
}

/** R8C parent-approval hook. The database first validates that this is exactly
 * the governed source set returned by approval, atomically accepts any R8B
 * quarantined rows, and returns the same IDs. Evaluation then remains
 * per-word/failure-isolated and cannot widen back to the submission. */
export async function intakeApprovedExactSubmissionCorrections(params: {
  serviceClient: AdleClient;
  parentUserId: string;
  childId: string;
  submissionId: string;
  candidateMappingIds: readonly string[];
  dryRun?: boolean;
}): Promise<CanonicalIntakeLiveResult> {
  if (!isCanonicalIntakeEnabled()) {
    return {
      enabled: false,
      eligible: 0,
      inserted: 0,
      strengthened: 0,
      pendingMapping: 0,
      pendingContent: 0,
      demandsCreated: 0,
      blocked: [],
    };
  }

  const expectedCandidateMappingIds = normalizeExactCandidateMappingIds(
    params.candidateMappingIds,
  );
  const { data, error } = await params.serviceClient.rpc(
    "adle_authorize_parent_approval_exact_id_handoff",
    {
      p_submission_id: params.submissionId,
      p_parent_user_id: params.parentUserId,
      p_child_id: params.childId,
      p_candidate_mapping_ids: expectedCandidateMappingIds,
    },
  );
  if (error) throwQuery("R8C exact-ID handoff authorization", error);
  const authorizedCandidateMappingIds = parseAuthorizedCandidateMappingIds(
    data,
    expectedCandidateMappingIds,
  );

  return intakeApprovedParentVerifiedCorrections({
    ...params,
    candidateMappingIds: authorizedCandidateMappingIds,
    requireExactCandidateMappingIds: true,
  });
}

export async function intakeApprovedAdleReviewCorrection(params: {
  serviceClient: AdleClient;
  parentUserId: string;
  childId: string;
  adleReviewSessionId: string;
  dryRun?: boolean;
  candidateMappingIds?: readonly string[];
  seedCandidates?: boolean;
}): Promise<CanonicalIntakeLiveResult> {
  return intakeApprovedParentVerifiedCorrections(params);
}

export async function intakeApprovedManualSampleCorrection(params: {
  serviceClient: AdleClient;
  parentUserId: string;
  childId: string;
  writingSampleId: string;
  candidateMappingIds: readonly string[];
  dryRun?: boolean;
  seedCandidates?: boolean;
}): Promise<CanonicalIntakeLiveResult> {
  return intakeApprovedParentVerifiedCorrections(params);
}

async function intakeApprovedParentVerifiedCorrections(params: {
  serviceClient: AdleClient;
  parentUserId: string;
  childId: string;
  submissionId?: string;
  adleReviewSessionId?: string;
  writingSampleId?: string;
  dryRun?: boolean;
  candidateMappingIds?: readonly string[];
  seedCandidates?: boolean;
  requireExactCandidateMappingIds?: boolean;
}): Promise<CanonicalIntakeLiveResult> {
  const result: CanonicalIntakeLiveResult = {
    enabled: false,
    eligible: 0,
    inserted: 0,
    strengthened: 0,
    pendingMapping: 0,
    pendingContent: 0,
    demandsCreated: 0,
    blocked: [],
  };
  if (!isCanonicalIntakeEnabled())
    return result;
  result.enabled = true;
  const client = params.serviceClient;
  const exactCandidateMappingIds = params.candidateMappingIds
    ? normalizeExactCandidateMappingIds(params.candidateMappingIds)
    : null;
  if (params.requireExactCandidateMappingIds && exactCandidateMappingIds === null) {
    throw new Error("Canonical intake exact-ID mode requires candidate IDs");
  }
  if (
    Number(Boolean(params.submissionId)) +
    Number(Boolean(params.adleReviewSessionId)) +
    Number(Boolean(params.writingSampleId)) !==
    1
  ) {
    throw new Error("canonical intake requires exactly one governed source");
  }
  let candidateQuery = client
    .from("parent_verified_spelling_candidate_mappings")
    .select(
      "id,parent_user_id,child_id,misspelling_normalized,correct_spelling_normalized,micro_skill_key,candidate_status,updated_at,source_adle_review_session_id,canonical_intake_handoff_state",
    )
    .eq("parent_user_id", params.parentUserId)
    .eq("child_id", params.childId)
    .in("candidate_status", [
      "parent_local_promoted",
      "global_canonical_promoted",
    ]);
  // R8B approval governs a task-thread source set. Newly materialised known
  // matches remain anchored to the original issue submission, while an
  // existing candidate-capture source can be anchored to the returned
  // correction submission. In exact-ID mode the trusted authorization RPC has
  // already validated that complete thread relationship, so narrowing again
  // by one submission ID would incorrectly discard valid approved IDs.
  if (!params.requireExactCandidateMappingIds) {
    candidateQuery = params.submissionId
      ? candidateQuery.eq("task_submission_id", params.submissionId)
      : params.adleReviewSessionId
        ? candidateQuery.eq("source_adle_review_session_id", params.adleReviewSessionId)
        : candidateQuery.eq("writing_sample_id", params.writingSampleId as string)
            .eq("source_provenance", "manual_writing_sample_parent_verified");
  }
  if (exactCandidateMappingIds) {
    candidateQuery = candidateQuery.in("id", exactCandidateMappingIds);
  }
  const { data: candidateRows, error: candidateError } = await candidateQuery;
  if (candidateError) throwQuery("canonical intake candidates", candidateError);
  if (exactCandidateMappingIds) {
    const returnedIds = [...new Set(
      (candidateRows ?? []).map((row: any) => row.id as string),
    )].sort();
    if (
      returnedIds.length !== exactCandidateMappingIds.length ||
      returnedIds.some(
        (candidateMappingId, index) =>
          candidateMappingId !== exactCandidateMappingIds[index],
      )
    ) {
      throw new Error("Canonical intake did not load the exact governed candidate ID set");
    }
  }
  const handoffEligibleCandidateRows = (candidateRows ?? []).filter(
    (row: any) =>
      row.canonical_intake_handoff_state !== "awaiting_r8c_exact_id_handoff",
  );
  if (
    params.requireExactCandidateMappingIds &&
    handoffEligibleCandidateRows.length !== (candidateRows ?? []).length
  ) {
    throw new Error("R8C exact-ID authorization left a governed source quarantined");
  }
  if (handoffEligibleCandidateRows.length === 0) return result;

  // Parent verification keeps the skill originally approved by the parent.
  // A separate governed receipt may move an unactivated pending intake to a
  // reviewed replacement skill.  Never rewrite the parent source row.
  const sourceIds = handoffEligibleCandidateRows.map((row: any) => row.id as string);
  const { data: reclassifications, error: reclassificationError } = await client
    .from("adle_pending_intake_skill_reclassifications")
    .select("source_candidate_mapping_id,old_micro_skill_key,new_micro_skill_key,resolver_mapping_id")
    .in("source_candidate_mapping_id", sourceIds);
  if (reclassificationError) throwQuery("canonical intake reclassifications", reclassificationError);
  const receiptBySource = new Map((reclassifications ?? []).map((row: any) => [
    row.source_candidate_mapping_id as string, row,
  ]));
  if (process.env.ADLE_RESOLVER_RECONCILIATION_ENABLED === "true") {
    const { data: outcomes, error: outcomeError } = await client
      .from("adle_resolver_change_source_outcomes")
      .select("source_candidate_mapping_id,change_id,outcome,created_at")
      .in("source_candidate_mapping_id", sourceIds)
      .in("outcome", ["moved", "requeued"])
      .order("created_at", { ascending: false });
    if (outcomeError) throwQuery("resolver change source outcomes", outcomeError);
    const changeIds = [...new Set((outcomes ?? []).map((row: any) => row.change_id as string))];
    const { data: changes, error: changesError } = changeIds.length
      ? await client.from("adle_resolver_change_reconciliations")
          .select("id,sequence_number,new_micro_skill_key,new_mapping_id")
          .in("id", changeIds)
      : { data: [], error: null };
    if (changesError) throwQuery("resolver change authority", changesError);
    const changeById = new Map((changes ?? []).map((row: any) => [row.id as string, row]));
    const latestOutcomeBySource = new Map<string, { sequence: number; change: any }>();
    for (const outcome of outcomes ?? []) {
      const sourceId = (outcome as any).source_candidate_mapping_id as string;
      const change = changeById.get((outcome as any).change_id) as any;
      if (!change) continue;
      const sequence = Number(change.sequence_number);
      if (sequence > (latestOutcomeBySource.get(sourceId)?.sequence ?? -1))
        latestOutcomeBySource.set(sourceId, { sequence, change });
    }
    for (const [sourceId, { change }] of latestOutcomeBySource) {
      receiptBySource.set(sourceId, {
        old_micro_skill_key: null,
        new_micro_skill_key: change.new_micro_skill_key,
        resolver_mapping_id: change.new_mapping_id,
        source_candidate_mapping_id: sourceId,
        resolver_change: true,
      });
    }
  }
  for (const candidate of handoffEligibleCandidateRows as any[]) {
    const receipt = receiptBySource.get(candidate.id) as any;
    candidate.micro_skill_key = canonicalIntakeSourceSkill(candidate.micro_skill_key, receipt);
  }

  const corrections = [
    ...new Set(
      handoffEligibleCandidateRows.map(
        (row: any) => row.correct_spelling_normalized as string,
      ),
    ),
  ];
  const misspellings = [
    ...new Set(
      handoffEligibleCandidateRows.map(
        (row: any) => row.misspelling_normalized as string,
      ),
    ),
  ];
  const skillKeys = [
    ...new Set(
      handoffEligibleCandidateRows.map((row: any) =>
        row.micro_skill_key as string,
      ),
    ),
  ];
  const rootOnlyIds = await loadRootOnlyWordIds(client);
  const [
    { data: words, error: wordsError },
    { data: skills, error: skillsError },
    { data: mappings, error: mappingsError },
  ] = await Promise.all([
    client
      .from("canonical_teaching_dictionary_words")
      .select(
        "id,normalised_word,row_status,review_status,frequency_band,age_band",
      )
      .in("normalised_word", corrections),
    client
      .from("micro_skill_catalog")
      .select(
        "micro_skill_key,mastery_domain_key,skill_cluster_key,is_active,is_assignable",
      )
      .in("micro_skill_key", skillKeys),
    client
      .from("spelling_canonical_mappings")
      .select(
        "id,misspelling_normalized,correct_spelling_normalized,micro_skill_key,mapping_status,resolver_visibility_status",
      )
      .in("misspelling_normalized", misspellings)
      .in("correct_spelling_normalized", corrections),
  ]);
  if (wordsError) throwQuery("canonical intake words", wordsError);
  if (skillsError) throwQuery("canonical intake skills", skillsError);
  if (mappingsError) throwQuery("canonical intake mappings", mappingsError);
  const skillByKey = new Map(
    (skills ?? []).map((skill: any) => [skill.micro_skill_key as string, skill]),
  );
  if (!params.dryRun && params.seedCandidates !== false) {
    for (const rawCandidate of handoffEligibleCandidateRows) {
      const candidate = rawCandidate as any;
      await seedApprovedCandidate(
        client,
        candidate,
        skillByKey.get(candidate.micro_skill_key)?.skill_cluster_key ?? null,
      );
    }
  }
  const wordIds = (words ?? []).map((row: any) => row.id as string);
  const mappingIds = (mappings ?? []).map((row: any) => row.id as string);
  const [
    { data: supports, error: supportsError },
    { data: content, error: contentError },
    visibilityEvents,
    routeFacts,
  ] = await Promise.all([
    wordIds.length
      ? client
          .from("canonical_teaching_dictionary_word_support")
          .select(
            "canonical_word_id,micro_skill_key,support_role,row_status,review_status",
          )
          .in("canonical_word_id", wordIds)
          .in("micro_skill_key", skillKeys)
      : Promise.resolve({ data: [], error: null }),
    client
      .from("canonical_teaching_dictionary_content_versions")
      .select(
        "micro_skill_key,version_status,is_active,final_readiness_review_status,child_friendly_explanation,rule_explanation",
      )
      .in("micro_skill_key", skillKeys)
      .eq("is_active", true),
    mappingIds.length
      ? client
          .from("spelling_canonical_mapping_events")
          .select("mapping_id")
          .in("mapping_id", mappingIds)
          .eq("event_type", "resolver_visibility_enabled")
          .eq("new_resolver_visibility_status", "visible")
      : Promise.resolve({ data: [], error: null }),
    routeActivationFacts(client, params.childId, handoffEligibleCandidateRows.flatMap((candidate: any) =>
      (words ?? []).filter((word: any) => word.normalised_word === candidate.correct_spelling_normalized)
        .map((word: any) => ({ canonicalWordId: word.id, microSkillKey: candidate.micro_skill_key }))), skillKeys),
  ]);
  if (supportsError) throwQuery("canonical intake supports", supportsError);
  if (contentError) throwQuery("canonical intake content", contentError);
  if (visibilityEvents.error)
    throwQuery("canonical intake visibility events", visibilityEvents.error);
  const enabledMappingIds = new Set(
    (visibilityEvents.data ?? []).map((row: any) => row.mapping_id as string),
  );
  const mappingFacts: CanonicalIntakeMappingFact[] = (mappings ?? []).map(
    (row: any) => ({
      mappingId: row.id,
      misspellingNormalized: row.misspelling_normalized,
      correctSpellingNormalized: row.correct_spelling_normalized,
      microSkillKey: row.micro_skill_key,
      mappingStatus: row.mapping_status,
      resolverVisibilityStatus: row.resolver_visibility_status,
      hasVisibilityEnableEvent: enabledMappingIds.has(row.id),
    }),
  );

  for (const row of handoffEligibleCandidateRows) {
    const candidate = row as any;
    const candidateSkill = skillByKey.get(candidate.micro_skill_key);
    const baseWordCandidate = isBaseWordIntakeSkill(
      candidate.micro_skill_key,
      candidateSkill?.skill_cluster_key ?? null,
    );
    const exactBaseWordReadiness = routeFacts.routeReadiness.find((entry) =>
      entry.microSkillKey === candidate.micro_skill_key &&
      entry.curriculumRelease &&
      routeFacts.baseWordClosureWords.some((word) =>
        word.activationRevisionId === entry.routeActivationId &&
        word.microSkillKey === candidate.micro_skill_key &&
        word.normalisedWord === candidate.correct_spelling_normalized,
      ),
    );
    const exactBaseWordWords = baseWordCandidate && exactBaseWordReadiness
      ? routeFacts.baseWordClosureWords
          .filter((word) => word.activationRevisionId === exactBaseWordReadiness.routeActivationId &&
            word.microSkillKey === candidate.micro_skill_key && word.normalisedWord === candidate.correct_spelling_normalized)
          .map((word) => ({
            canonicalWordId: word.canonicalWordId,
            normalisedWord: word.normalisedWord,
            rowStatus: "active",
            reviewStatus: "approved_for_first_exposure",
            frequencyBand: null,
            ageBand: null,
          }))
      : null;
    const resolution = resolveCanonicalIntakeReadiness({
      candidate: {
        candidateMappingId: candidate.id,
        parentUserId: candidate.parent_user_id,
        childId: candidate.child_id,
        misspellingNormalized: candidate.misspelling_normalized,
        correctSpellingNormalized: candidate.correct_spelling_normalized,
        microSkillKey: candidate.micro_skill_key,
        candidateStatus: candidate.candidate_status,
        verifiedOn: isoDate(candidate.updated_at),
      },
      canonicalMappings: mappingFacts,
      words: (exactBaseWordWords ?? (words ?? []).map((word: any) => ({
        canonicalWordId: word.id,
        normalisedWord: word.normalised_word,
        rowStatus: word.row_status,
        reviewStatus: word.review_status,
        frequencyBand: word.frequency_band,
        ageBand: word.age_band,
      }))).map(word => ({ ...word, ordinaryTargetEligible: !rootOnlyIds.has(word.canonicalWordId) })),
      microSkills: (skills ?? []).map((skill: any) => ({
        microSkillKey: skill.micro_skill_key,
        masteryDomainKey: skill.mastery_domain_key,
        skillClusterKey: skill.skill_cluster_key,
        isActive: skill.is_active,
        isAssignable: skill.is_assignable,
      })),
      supports: (supports ?? []).map((support: any) => ({
        canonicalWordId: support.canonical_word_id,
        microSkillKey: support.micro_skill_key,
        supportRole: support.support_role,
        rowStatus: support.row_status,
        reviewStatus: support.review_status,
      })),
      selectorProfiles: (routeFacts.selectorProfiles ?? []).map((profile: any) => ({
        microSkillKey: profile.micro_skill_key,
        rowStatus: profile.row_status,
        reviewStatus: profile.review_status,
        allowedAgeBands: Array.isArray(profile.allowed_age_bands)
          ? profile.allowed_age_bands.map(String)
          : [],
      })),
      contentVersions: (content ?? []).map((entry: any) => ({
        microSkillKey: entry.micro_skill_key,
        versionStatus: entry.version_status,
        isActive: entry.is_active,
        finalReadinessReviewStatus: entry.final_readiness_review_status,
        childFriendlyExplanation: entry.child_friendly_explanation,
        ruleExplanation: entry.rule_explanation,
      })),
      productionEnabledSkillKeys: routeFacts.enabled,
      routeSpecificReadyWordSkillPairs: routeFacts.readyPairs,
      routeReadiness: routeFacts.routeReadiness,
      allowedFrequencyBands: new Set(
        ADLE_PILOT_CHILD_BAND.allowedFrequencyBands,
      ),
      allowedAgeBands: new Set(ADLE_PILOT_CHILD_BAND.allowedAgeBands),
    });
    if (resolution.status === "blocked") {
      const readiness = resolution.readiness;
      let persisted: { demandId: string | null; demandCreated: boolean } = {
        demandId: null,
        demandCreated: false,
      };
      if (!params.dryRun) {
        persisted = await persistBlockedIntake(
          client,
          resolution,
          candidate.correct_spelling_normalized,
        );
      }
      if (readiness.candidateState === "pending_content")
        result.pendingContent += 1;
      else result.pendingMapping += 1;
      if (persisted.demandCreated) result.demandsCreated += 1;
      result.blocked.push({
        candidateMappingId: resolution.candidateMappingId,
        reason: resolution.reason,
        evidence: resolution.evidence,
        candidateState: readiness.candidateState,
        demandType: readiness.blockers[0].demandType,
        blockers: readiness.blockers,
        ...(persisted.demandId ? { demandId: persisted.demandId } : {}),
      });
      continue;
    }
    result.eligible += 1;
    if (!params.dryRun) {
      const inserted = await persistEligibleIntake(client, resolution);
      if (inserted) result.inserted += 1;
      else result.strengthened += 1;
    }
  }
  return result;
}

export interface CanonicalIntakeSweepResult {
  enabled: boolean;
  resolverChanges: { complete: number; needsReview: number };
  sourceRecovery: { seeded: number; moved: number; skipped: number; needsReview: number; deferred: number; linkedExisting: number };
  safetySweepQueued: number;
  claimed: number;
  budgetExhausted: boolean;
  completed: number;
  retried: number;
  failed: number;
  inserted: number;
  strengthened: number;
  pendingMapping: number;
  pendingContent: number;
}

// Release and mapping changes enqueue their own event jobs. The fallback only
// needs to revisit unchanged blocked candidates once per day; the five-minute
// scheduler still claims event jobs promptly.
const SAFETY_SWEEP_RECHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function canonicalIntakeSafetySweepDueFilter(now: Date): string {
  const recheckBefore = new Date(
    now.getTime() - SAFETY_SWEEP_RECHECK_INTERVAL_MS,
  ).toISOString();
  return `last_evaluated_at.is.null,last_evaluated_at.lte.${recheckBefore},next_retry_at.lte.${now.toISOString()}`;
}

/** Bounded event/safety-sweep worker. It reuses the same source-scoped
 * evaluator path as the parent verification hook; database uniqueness makes
 * repeated sibling processing safe and reconciliation never writes an
 * assignment. */
export async function runCanonicalIntakeReconciliationSweep(params: {
  serviceClient: AdleClient;
  leaseOwner: string;
  limit?: number;
  now?: () => number;
}): Promise<CanonicalIntakeSweepResult> {
  const summary: CanonicalIntakeSweepResult = {
    enabled: isCanonicalIntakeEnabled(),
    resolverChanges: { complete: 0, needsReview: 0 },
    sourceRecovery: { seeded: 0, moved: 0, skipped: 0, needsReview: 0, deferred: 0, linkedExisting: 0 },
    safetySweepQueued: 0,
    claimed: 0,
    budgetExhausted: false,
    completed: 0,
    retried: 0,
    failed: 0,
    inserted: 0,
    strengthened: 0,
    pendingMapping: 0,
    pendingContent: 0,
  };
  if (!summary.enabled) return summary;

  const client = params.serviceClient;
  const clock = params.now ?? Date.now;
  const startedAt = clock();
  const limit = Math.max(1, Math.min(params.limit ?? 25, 100));
  if (process.env.ADLE_RESOLVER_RECONCILIATION_ENABLED === "true") {
    const { data: changes, error: changeError } = await client.rpc(
      "adle_process_resolver_changes_v1" as never, { p_limit: limit } as never,
    );
    if (changeError) throwQuery("resolver change reconciliation", changeError);
    for (const change of (changes ?? []) as Array<{ outcome: string }>) {
      if (change.outcome === "complete") summary.resolverChanges.complete += 1;
      else summary.resolverChanges.needsReview += 1;
    }
  }
  summary.sourceRecovery = await recoverUnseededResolverSources({ client, limit });
  // Same-row reviewed mapping edits do not create a supersession event.
  // Recover only exact, visible, unactivated moves through their audit receipt.
  const pendingMoves = await client.rpc("adle_reconcile_visible_pending_mapping_moves_v1" as never,
    { p_limit: limit, p_environment_key: resolveAdleRouteActivationEnvironment() ?? "local" } as never);
  if (pendingMoves.error) throwQuery("pending resolver mapping moves", pendingMoves.error);
  for (const move of (pendingMoves.data ?? []) as Array<{ outcome: string }>) {
    if (move.outcome === "requeued") summary.resolverChanges.complete += 1;
    else summary.resolverChanges.needsReview += 1;
  }
  const dueFilter = canonicalIntakeSafetySweepDueFilter(new Date());
  const { data: unresolved, error: unresolvedError } = await client
    .from("adle_canonical_intake_candidates")
    .select("id")
    .in("candidate_state", [
      "pending_mapping",
      "pending_content",
      "error_retryable",
    ])
    .or(dueFilter)
    .order("priority", { ascending: false })
    .order("first_seen_at", { ascending: true })
    .limit(limit);
  if (unresolvedError)
    throwQuery("canonical intake safety sweep candidates", unresolvedError);
  for (const row of unresolved ?? []) {
    const { error } = await client.rpc(
      "adle_enqueue_canonical_intake_candidate",
      {
        p_candidate_id: (row as any).id,
        p_trigger_type: "safety_sweep",
        p_source_ref: "cron:adle-canonical-intake",
      },
    );
    if (error) throwQuery("canonical intake safety sweep enqueue", error);
    summary.safetySweepQueued += 1;
  }

  // Claim only the next job. A large batch must not strand unstarted jobs
  // behind leases when the HTTP lifetime ends. Reserve 25 seconds for the
  // final candidate and response inside the route's 60-second limit.
  for (let taken = 0; taken < limit; taken += 1) {
    if (clock() - startedAt >= 35_000) {
      summary.budgetExhausted = true;
      break;
    }
    const { data: jobs, error: claimError } = await client.rpc(
      "adle_claim_canonical_intake_jobs",
      { p_limit: 1, p_lease_owner: params.leaseOwner, p_lease_seconds: 240 },
    );
    if (claimError) throwQuery("canonical intake queue claim", claimError);
    if (!jobs?.length) break;
    summary.claimed += jobs.length;
    const job = jobs[0] as any;
    try {
      const { data: intakeCandidate, error: intakeCandidateError } =
        await client
          .from("adle_canonical_intake_candidates")
          .select("source_candidate_mapping_id")
          .eq("id", job.candidate_id)
          .single();
      if (intakeCandidateError)
        throwQuery(
          "canonical intake reconciler candidate",
          intakeCandidateError,
        );
      const { data: source, error: sourceError } = await client
        .from("parent_verified_spelling_candidate_mappings")
        .select("parent_user_id,child_id,task_submission_id,source_adle_review_session_id,writing_sample_id,source_provenance")
        .eq(
          "id",
          (intakeCandidate as any).source_candidate_mapping_id,
        )
        .single();
      if (sourceError)
        throwQuery("canonical intake reconciler source", sourceError);
      const sourceRow = source as any;
      if (
        Number(Boolean(sourceRow.task_submission_id)) +
          Number(Boolean(sourceRow.source_adle_review_session_id)) +
          Number(sourceRow.source_provenance === "manual_writing_sample_parent_verified" && Boolean(sourceRow.writing_sample_id)) !==
        1
      ) {
        throw new Error("canonical intake reconciler source has no single governed anchor");
      }

      const shared = {
        serviceClient: client,
        parentUserId: sourceRow.parent_user_id as string,
        childId: sourceRow.child_id as string,
        candidateMappingIds: [
          (intakeCandidate as any).source_candidate_mapping_id as string,
        ],
        seedCandidates: false,
      };
      const outcome = sourceRow.task_submission_id
        ? await intakeApprovedSubmissionCorrections({
            ...shared,
            submissionId: sourceRow.task_submission_id,
          })
        : sourceRow.source_adle_review_session_id
          ? await intakeApprovedAdleReviewCorrection({
            ...shared,
            adleReviewSessionId: sourceRow.source_adle_review_session_id,
          })
          : await intakeApprovedManualSampleCorrection({
            ...shared,
            writingSampleId: sourceRow.writing_sample_id,
          });
      summary.completed += 1;
      summary.inserted += outcome.inserted;
      summary.strengthened += outcome.strengthened;
      summary.pendingMapping += outcome.pendingMapping;
      summary.pendingContent += outcome.pendingContent;
      const { error: completeError } = await client
        .from("adle_canonical_intake_reconciliation_queue")
        .update({
          job_status: "completed",
          lease_owner: null,
          lease_expires_at: null,
          last_error_code: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.job_id)
        .eq("lease_owner", params.leaseOwner);
      if (completeError)
        throwQuery("canonical intake queue completion update", completeError);
    } catch (error) {
      const attemptCount = Number(job.attempt_count ?? 1);
      const failed = attemptCount >= 5;
      const delaySeconds = Math.min(300, 15 * 2 ** Math.max(0, attemptCount - 1));
      const { error: updateError } = await client
        .from("adle_canonical_intake_reconciliation_queue")
        .update({
          job_status: failed ? "failed" : "retry",
          available_at: new Date(Date.now() + delaySeconds * 1000).toISOString(),
          lease_owner: null,
          lease_expires_at: null,
          last_error_code: "candidate_reconciliation_failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.job_id);
      if (updateError)
        throwQuery("canonical intake queue retry update", updateError);
      if (failed) summary.failed += 1;
      else summary.retried += 1;
      console.error("[adle-canonical-intake] reconciliation candidate failed", {
        jobId: job.job_id,
        attemptCount,
        error: error instanceof Error ? error.message : "unknown error",
      });
    }
  }
  return summary;
}
