import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveAdleRouteActivationEnvironment } from "../route-activation-environment";
import { resolveCanonicalIntakeRoute } from "./route-readiness";

/** Recover existing approved authority only. Seeding creates no assignment;
 * the normal evaluator retains all word, meaning, membership and release gates. */
export async function recoverUnseededResolverSources(input: {
  client: SupabaseClient; mappingId?: string; childId?: string; actorUserId?: string; limit?: number;
}) {
  const startedAt = Date.now();
  const limit = Math.max(1, Math.min(input.limit ?? 20, 20));
  let query = input.client.from("spelling_resolver_unseeded_sources")
    .select("source_id,original_skill,skill_cluster_key,mapping_id,mapped_skill,mapping_actor")
    .order("created_at").order("source_id").limit(limit);
  if (input.mappingId) query = query.eq("mapping_id", input.mappingId);
  if (input.childId) query = query.eq("child_id", input.childId);
  const result = await query;
  if (result.error) throw new Error(`Resolver source recovery: ${result.error.message}`);
  const summary = { seeded: 0, moved: 0, skipped: 0, needsReview: 0, deferred: 0, linkedExisting: 0 };
  const sources = result.data ?? [];
  for (const [index, source] of sources.entries()) {
    if (index > 0 && Date.now() - startedAt >= 4000) { summary.deferred = sources.length - index; break; }
    const route = resolveCanonicalIntakeRoute(source.original_skill, source.skill_cluster_key);
    const seed = await input.client.rpc("adle_seed_missing_resolver_source_v1", {
      p_source_id: source.source_id, p_mapping_id: source.mapping_id,
      p_route_id: route.routeId, p_route_version: route.routeVersion, p_original_skill: source.original_skill,
    });
    if (seed.error) { summary.needsReview++; continue; }
    if (!seed.data) { summary.skipped++; continue; }
    summary.seeded++;
    if (source.original_skill !== source.mapped_skill) {
      const move = await input.client.rpc("adle_reclassify_visible_pending_intake_v1", {
        p_source_id: source.source_id, p_new_skill: source.mapped_skill, p_resolver_mapping_id: source.mapping_id,
        p_actor_user_id: input.actorUserId ?? source.mapping_actor,
        p_reason: "Recover existing approved resolver source omitted before canonical intake; preserve original evidence",
        p_environment_key: resolveAdleRouteActivationEnvironment() ?? "local",
      });
      if (move.error) { summary.needsReview++; continue; } else summary.moved++;
    }
    const linked = await input.client.rpc("adle_link_historical_resolver_observation_v1", {
      p_source_id: source.source_id, p_mapping_id: source.mapping_id,
      p_environment_key: resolveAdleRouteActivationEnvironment() ?? "local",
    });
    if (linked.error) summary.needsReview++; else if (linked.data === true) summary.linkedExisting++;
  }
  return summary;
}
