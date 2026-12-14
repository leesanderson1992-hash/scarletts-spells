import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { WEAK_VOWEL_MICRO_SKILLS } from "@/lib/adle/word-lab/weak-vowel-dinner";
import { loadRouteWordStatuses } from "@/lib/teaching-dictionary-manager/route-word-status-service";

import { type ResolutionFilters } from "./resolution-filters";
export { parseResolutionFilters, resolutionHref, RESOLUTION_PAGE_SIZE, type ResolutionFilters } from "./resolution-filters";

export type SkillOption = {
  micro_skill_key: string;
  display_name: string;
  skill_family_key: string;
  skill_cluster_key: string | null;
};

export type SourceDetail = {
  type: "seed" | "recommendation" | "catalog" | "candidate";
  id: string;
  status: string;
  createdAt: string | null;
  note: string | null;
  originalMisspelling: string;
  originalCorrection: string;
  details: Record<string, unknown>;
};

export type ResolutionRow = {
  id: string;
  misspelling: string;
  correction: string;
  dialect: string;
  skillKey: string | null;
  skillName: string | null;
  skillAssignable?: boolean;
  familyKey: string | null;
  familyName: string | null;
  clusterKey: string | null;
  clusterName: string | null;
  status: "pending" | "confirmed" | "closed" | "no_matching_skill";
  resolverEnabled: boolean;
  mappingId: string | null;
  mappingStatus: string | null;
  visibilityStatus: string | null;
  updatedAt: string;
  sources: SourceDetail[];
  audit: Array<{ event_type: string; created_at: string; note: string | null }>;
  schwaLesson?: { role: string; blockers: string[] };
};

type ItemRecord = {
  id: string;
  misspelling: string;
  correction: string;
  dialect_code: string;
  micro_skill_key: string | null;
  mapping_id: string | null;
  review_status: ResolutionRow["status"];
  resolver_enabled: boolean;
  updated_at: string;
};

function sourceDetail(type: SourceDetail["type"], data: Record<string, unknown>): SourceDetail {
  const value = (key: string) => typeof data[key] === "string" ? data[key] as string : null;
  return {
    type,
    id: value("id") ?? "",
    status: value(type === "seed" ? "row_status" : type === "recommendation" ? "recommendation_status" :
      type === "candidate" ? "candidate_status" : "case_status") ?? "unknown",
    createdAt: value("created_at"),
    note: value(type === "seed" ? "source_note" : type === "recommendation" ? "recommendation_note" :
      type === "candidate" ? "review_note" : "parent_note"),
    originalMisspelling: value("raw_misspelling") ?? value("original_child_spelling") ?? value("misspelling_normalized") ?? "",
    originalCorrection: value("raw_correction") ?? value("original_correct_spelling") ?? value("correct_spelling_normalized") ?? "",
    details: data,
  };
}

export async function loadResolutionPage(filters: ResolutionFilters) {
  const db = createServiceRoleClient();
  const [skillsResult, familiesResult, clustersResult] = await Promise.all([
    db.from("micro_skill_catalog")
      .select("micro_skill_key, display_name, skill_family_key, skill_cluster_key")
      .eq("mastery_domain_key", "D4").eq("is_active", true).eq("is_assignable", true)
      .order("display_name"),
    db.from("micro_skill_families").select("skill_family_key, display_name").order("display_name"),
    db.from("micro_skill_clusters").select("skill_family_key, skill_cluster_key, display_name").order("display_name"),
  ]);
  if (skillsResult.error || familiesResult.error || clustersResult.error) {
    throw new Error(skillsResult.error?.message ?? familiesResult.error?.message ?? clustersResult.error?.message);
  }
  const skills = (skillsResult.data ?? []) as SkillOption[];
  const families = familiesResult.data ?? [];
  const clusters = clustersResult.data ?? [];
  let query = db.from("spelling_resolution_current_items")
    .select("id, misspelling, correction, dialect_code, micro_skill_key, mapping_id, review_status, resolver_enabled, updated_at", { count: "exact" });
  if (filters.status === "open") query = query.in("review_status", ["pending", "confirmed"]);
  else if (filters.status === "all") query = query.in("review_status", ["pending", "confirmed", "closed"]);
  else query = query.eq("review_status", filters.status);
  if (filters.resolver !== "all") query = query.eq("resolver_enabled", filters.resolver === "yes");
  if (filters.family) query = query.eq("skill_family_key", filters.family);
  if (filters.cluster) query = query.eq("skill_cluster_key", filters.cluster);
  if (filters.skill) query = query.eq("micro_skill_key", filters.skill);
  if (filters.q) {
    const safe = filters.q.replace(/[^a-zA-Z0-9-]/g, "").trim();
    if (safe) query = query.or(`misspelling.ilike.%${safe}%,correction.ilike.%${safe}%`);
  }
  const { data, count, error } = await query
    .order("review_status", { ascending: false })
    .order("resolver_enabled", { ascending: true })
    .order("updated_at", { ascending: false })
    .order("id", { ascending: true })
    .range((filters.page - 1) * filters.size, filters.page * filters.size - 1);
  if (error) throw new Error(error.message);
  const items = (data ?? []) as ItemRecord[];
  if (!items.length) return { rows: [], total: count ?? 0, skills, families, clusters };

  const ids = items.map((item) => item.id);
  const mappingIds = items.map((item) => item.mapping_id).filter((id): id is string => Boolean(id));
  const links: Array<{ item_id: string; source_type: string; source_id: string }> = [];
  for (let start = 0; ; start += 500) {
    const linksResult = await db.from("spelling_resolution_item_sources")
      .select("item_id, source_type, source_id").in("item_id", ids)
      .order("source_type").order("source_id").range(start, start + 499);
    if (linksResult.error) throw new Error(linksResult.error.message);
    links.push(...(linksResult.data ?? []));
    if ((linksResult.data ?? []).length < 500) break;
  }
  const sourceIds = (type: string) => links.filter((link) => link.source_type === type).map((link) => link.source_id);
  const fetchSources = async (type: SourceDetail["type"], table: string) => {
    const requestedIds = sourceIds(type);
    if (!requestedIds.length) return [] as SourceDetail[];
    const found: SourceDetail[] = [];
    for (let start = 0; start < requestedIds.length; start += 100) {
      const result = await db.from(table).select("*").in("id", requestedIds.slice(start, start + 100));
      if (result.error) throw new Error(result.error.message);
      found.push(...(result.data ?? []).map((row) => sourceDetail(type, row as Record<string, unknown>)));
    }
    return found;
  };
  const [seed, recommendations, catalog, candidates, mappingResult, auditResult] = await Promise.all([
    fetchSources("seed", "spelling_seed_import_rows"),
    fetchSources("recommendation", "spelling_canonical_mapping_recommendations"),
    fetchSources("catalog", "spelling_catalog_review_cases"),
    fetchSources("candidate", "parent_verified_spelling_candidate_mappings"),
    mappingIds.length ? db.from("spelling_canonical_mappings")
      .select("id, mapping_status, resolver_visibility_status").in("id", mappingIds) : Promise.resolve({ data: [], error: null }),
    mappingIds.length ? db.from("spelling_canonical_mapping_events")
      .select("mapping_id, event_type, created_at, note").in("mapping_id", mappingIds)
      .order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null }),
  ]);
  if (mappingResult.error || auditResult.error) {
    throw new Error(mappingResult.error?.message ?? auditResult.error?.message);
  }
  const sourceById = new Map([...seed, ...recommendations, ...catalog, ...candidates].map((source) => [`${source.type}:${source.id}`, source]));
  const mappingById = new Map((mappingResult.data ?? []).map((mapping) => [mapping.id, mapping]));
  const missingSkillKeys = [...new Set(items.map(item => item.micro_skill_key)
    .filter((key): key is string => Boolean(key) && !skills.some(skill => skill.micro_skill_key === key)))];
  const historicalSkills = missingSkillKeys.length ? await db.from("micro_skill_catalog")
    .select("micro_skill_key,display_name,skill_family_key,skill_cluster_key").in("micro_skill_key", missingSkillKeys)
    : { data: [], error: null };
  if (historicalSkills.error) throw new Error(historicalSkills.error.message);
  const skillByKey = new Map([...skills, ...(historicalSkills.data ?? []) as SkillOption[]]
    .map((skill) => [skill.micro_skill_key, skill]));
  const assignableSkills = new Set(skills.map(skill => skill.micro_skill_key));
  const familyByKey = new Map(families.map((family) => [family.skill_family_key, family.display_name]));
  const clusterByKey = new Map(clusters.map((cluster) => [`${cluster.skill_family_key}:${cluster.skill_cluster_key}`, cluster.display_name]));
  const rows: ResolutionRow[] = items.map((item) => {
    const skill = item.micro_skill_key ? skillByKey.get(item.micro_skill_key) : null;
    const mapping = item.mapping_id ? mappingById.get(item.mapping_id) : null;
    return {
      id: item.id, misspelling: item.misspelling, correction: item.correction,
      dialect: item.dialect_code, skillKey: item.micro_skill_key,
      skillName: skill ? skill.display_name + (assignableSkills.has(skill.micro_skill_key) ? "" : " (retired)") : item.micro_skill_key,
      skillAssignable: Boolean(item.micro_skill_key && assignableSkills.has(item.micro_skill_key)),
      familyKey: skill?.skill_family_key ?? null,
      familyName: skill ? familyByKey.get(skill.skill_family_key) ?? skill.skill_family_key : null,
      clusterKey: skill?.skill_cluster_key ?? null,
      clusterName: skill?.skill_cluster_key ? clusterByKey.get(`${skill.skill_family_key}:${skill.skill_cluster_key}`) ?? skill.skill_cluster_key : null,
      status: item.review_status,
      resolverEnabled: item.resolver_enabled,
      mappingId: item.mapping_id,
      mappingStatus: mapping?.mapping_status ?? null,
      visibilityStatus: mapping?.resolver_visibility_status ?? null,
      updatedAt: item.updated_at,
      sources: links.filter((link) => link.item_id === item.id)
        .map((link) => sourceById.get(`${link.source_type}:${link.source_id}`))
        .filter((source): source is SourceDetail => Boolean(source)),
      audit: (auditResult.data ?? []).filter((event) => event.mapping_id === item.mapping_id)
        .map((event) => ({ event_type: event.event_type, created_at: event.created_at, note: event.note })),
    };
  });
  const schwaRows = rows.filter((row) => row.skillKey && WEAK_VOWEL_MICRO_SKILLS.some((key) => key === row.skillKey));
  if (schwaRows.length) {
    const spellings = [...new Set(schwaRows.map((row) => row.correction.toLocaleLowerCase("en-GB")))];
    const canonical = await db.from("canonical_teaching_dictionary_words")
      .select("id,normalised_word").in("normalised_word", spellings).eq("dialect_code", "en-GB");
    if (canonical.error) throw new Error("SCHWA_RESOLVER_CANONICAL_READ_FAILED");
    const bySpelling = new Map(canonical.data.map((word) => [word.normalised_word, word.id]));
    for (const skill of [...new Set(schwaRows.map((row) => row.skillKey!))]) {
      const matching = schwaRows.filter((row) => row.skillKey === skill);
      const ids = matching.map((row) => bySpelling.get(row.correction.toLocaleLowerCase("en-GB"))).filter((id): id is string => Boolean(id));
      const statuses = ids.length ? await loadRouteWordStatuses({ routeId: "weak_vowel_word_lab",
        microSkillKey: skill, wordIds: ids }) : { words: [] };
      const byId = new Map(statuses.words.map((word) => [word.wordId, word.status]));
      for (const row of matching) {
        const id = bySpelling.get(row.correction.toLocaleLowerCase("en-GB"));
        const status = id ? byId.get(id) : null;
        row.schwaLesson = status ? { role: status.schwaRole ?? "unapproved", blockers: status.blockers }
          : { role: "trigger_only", blockers: ["Canonical teaching word is missing"] };
      }
    }
  }
  return { rows, total: count ?? 0, skills, families, clusters };
}
