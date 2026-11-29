/* eslint-disable @typescript-eslint/no-explicit-any -- recording a read-only Supabase query boundary */
import fs from "node:fs";
import assert from "node:assert/strict";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { loadSpecialistReleaseIntakeFacts } from "../lib/adle/canonical-intake/specialist-release-facts";
import { evaluateCanonicalIntakeReadiness, type CanonicalIntakeReadinessFacts } from "../lib/adle/canonical-intake";

// Read an existing disposable fixture and release. Negative cases replay these
// reads in memory; this script never changes database rows or learning evidence.
const environmentKey = process.env.LATIN_ROOT_INTAKE_ENVIRONMENT === "production" ? "production" : "staging";
const dir = process.env.LATIN_ROOT_INTAKE_PROOF_DIR ?? "outputs/returned-handover-20261129";
const env = parseEnv(fs.readFileSync(process.env.LATIN_ROOT_INTAKE_ENV_FILE ?? ".env.staging.local", "utf8"));
const expected = environmentKey === "production" ? "wwohrqtunajrbwxyssjf" : "qkpjbajicacbrphthibk";
assert(env.NEXT_PUBLIC_SUPABASE_URL.includes(expected));
const raw = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SB_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } });
const fixture = JSON.parse(fs.readFileSync(`${dir}/${environmentKey === "production" ? "production" : "staging"}-fixture.json`, "utf8"));
const word = await raw.from("canonical_teaching_dictionary_words").select("id").eq("normalised_word", "transport").eq("dialect_code", "en-GB").single();
assert.ifError(word.error);
const target = { canonicalWordId: word.data!.id, microSkillKey: "D4_MOR_ROOTS_COMMON_LATIN_ROOTS" };
const recorded = new Map<string, any>();
type Mutate = (source: string, value: any) => any;
function client(replay?: Mutate): typeof raw {
  function query(source: string, real: any, operations: any[] = []): any {
    return new Proxy({}, { get(_object, property) {
      const key = JSON.stringify([source, operations]);
      if (property === "then") return (resolve: any, reject: any) => {
        const response = replay ? Promise.resolve(replay(source, structuredClone(recorded.get(key)))) : Promise.resolve(real).then(result => {
          recorded.set(key, structuredClone(result)); return result;
        });
        assert(!replay || recorded.has(key), `Unrecorded read: ${source}`);
        return response.then(resolve, reject);
      };
      return (...args: any[]) => query(source, replay ? null : real[property](...args), [...operations, [property, args]]);
    } });
  }
  return { from(table: string) { return query(table, replay ? null : raw.from(table)); },
    rpc(name: string, args: any) { return query(name, replay ? null : raw.rpc(name, args), [["rpc", args]]); } } as unknown as typeof raw;
}
const input = { childId: process.env.LATIN_ROOT_INTAKE_CHILD_ID ?? fixture.child, environmentKey, targets: [target] };
const ready = await loadSpecialistReleaseIntakeFacts({ ...input, client: client() });
assert(ready.enabled.has(target.microSkillKey), JSON.stringify(ready.routeReadiness));
assert(ready.routeReadiness[0]?.ready, JSON.stringify(ready.routeReadiness));
function admissionFacts(route: typeof ready): CanonicalIntakeReadinessFacts {
  return {
    candidate: { candidateMappingId: "policy-fixture", parentUserId: fixture.parent ?? "policy-parent",
      childId: input.childId, misspellingNormalized: "transpourt", correctSpellingNormalized: "transport",
      microSkillKey: target.microSkillKey, candidateStatus: "parent_local_promoted", verifiedOn: "2026-11-29" },
    canonicalMappings: [{ mappingId: "policy-mapping", misspellingNormalized: "transpourt", correctSpellingNormalized: "transport",
      microSkillKey: target.microSkillKey, mappingStatus: "active", resolverVisibilityStatus: "visible", hasVisibilityEnableEvent: true }],
    words: [{ canonicalWordId: target.canonicalWordId, normalisedWord: "transport", rowStatus: "active",
      reviewStatus: "approved_for_first_exposure", frequencyBand: "high", ageBand: "middle_primary" }],
    microSkills: [{ microSkillKey: target.microSkillKey, masteryDomainKey: "D4", skillClusterKey: "D4_MOR_ROOTS",
      isActive: true, isAssignable: true }],
    supports: [], contentVersions: [], selectorProfiles: [],
    productionEnabledSkillKeys: route.enabled, routeSpecificReadyWordSkillPairs: route.readyPairs,
    routeReadiness: route.routeReadiness, allowedFrequencyBands: new Set(["high"]), allowedAgeBands: new Set(["middle_primary"]),
  };
}
const admitted = evaluateCanonicalIntakeReadiness(admissionFacts(ready));
assert.equal(admitted.status, "ready", JSON.stringify(admitted));
const mutateRows = (table: string, transform: (rows: any[]) => any[]): Mutate => (source, value) => {
  if (source === table) value.data = transform(value.data); return value;
};
const cases: Record<string, Mutate> = {
  paused: mutateRows("adle_route_activation_revisions", rows => rows.map(row => ({ ...row, activation_status: "paused" }))),
  outOfScope: mutateRows("adle_route_activation_revisions", rows => rows.map(row => ({ ...row,
    readiness_report: { schemaVersion: 1, emergencyDisableAvailable: true, scope: { kind: "child_allowlist", childIds: ["11111111-1111-4111-8111-111111111111"] } } }))),
  deassigned: mutateRows("teaching_dictionary_pair_latest_decisions", rows => [...rows.filter(row => row.canonical_word_id !== target.canonicalWordId),
    { canonical_word_id: target.canonicalWordId, micro_skill_key: target.microSkillKey, action: "deassign" }]),
  changedAuthority: mutateRows("adle_curriculum_dependency_authorities", rows => rows.map(row => row.authority_type === "teaching_content"
    ? { ...row, semantic_projection: { ...row.semantic_projection, teaching: {} } } : row)),
  changedDictionary: mutateRows("teaching_dictionary_current_sense_morphology", rows => rows.map(row => row.canonical_word_id === target.canonicalWordId
    ? { ...row, word_sum: "changed source" } : row)),
  staleActivation: (source, value) => { if (source === "adle_route_activation_revision_is_current_v2") value.data = false; return value; },
};
for (const [name, mutate] of Object.entries(cases)) {
  const blocked = await loadSpecialistReleaseIntakeFacts({ ...input, client: client(mutate) });
  assert.equal(blocked.routeReadiness[0]?.ready, false, `${name} must remain blocked`);
  assert.equal(evaluateCanonicalIntakeReadiness(admissionFacts(blocked)).status, "blocked", `${name} must block final admission`);
}
const hiddenMapping = admissionFacts(ready);
hiddenMapping.canonicalMappings = hiddenMapping.canonicalMappings.map(mapping => ({ ...mapping, resolverVisibilityStatus: "hidden" }));
assert.equal(evaluateCanonicalIntakeReadiness(hiddenMapping).status, "blocked");
const rootOnly = admissionFacts(ready);
rootOnly.words = rootOnly.words.map(word => ({ ...word, ordinaryTargetEligible: false }));
assert.equal(evaluateCanonicalIntakeReadiness(rootOnly).status, "blocked");
const report = { passed: true, environmentKey, childId: fixture.child, target,
  liveReadOnlyPositive: ready.routeReadiness[0], finalAdmissionStatus: admitted.status,
  blockedReplayCases: [...Object.keys(cases), "hiddenMapping", "rootOnly"], databaseWrites: 0 };
fs.writeFileSync(`${dir}/${environmentKey}-latin-intake-regression.json`, JSON.stringify(report, null, 2));
console.log({ passed: true, environmentKey, blockedCases: report.blockedReplayCases, databaseWrites: 0 });
