import "server-only";
/* eslint-disable @typescript-eslint/no-explicit-any -- bounded shared release-table discovery */
import type {SupabaseClient} from '@supabase/supabase-js';
import {suffixSkillReadKeys} from '@/lib/adle/morphology/suffix-curriculum';
import {ED_REGULAR_SKILL} from '@/lib/adle/ing/contracts';
import {loadReleasedInflectionMemberships} from '@/lib/adle/word-skill-relationships/released-inflection-memberships';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {recordAdleReadPage} from '@/lib/adle/observability/read-metrics';

async function readPages(client: SupabaseClient, table: string, columns: string, filter: (query: any) => any,
  orderColumn = "id"): Promise<any[]> {
  const rows: any[] = [];
  for (let offset = 0; ; offset += 500) {
    const started = performance.now();
    const { data, error } = await filter(client.from(table).select(columns)).order(orderColumn).range(offset, offset + 499);
    recordAdleReadPage(table, data ?? [], performance.now() - started);
    if (error) throw new Error(`route word status ${table}: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < 500) return rows;
  }
}

async function readByIds(client: SupabaseClient, table: string, columns: string, column: string, ids: readonly string[],
  orderColumn = "id", filter: (query: any) => any = query => query): Promise<any[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  const batches: any[][] = [];
  for (let offset = 0; offset < unique.length; offset += 100) {
    batches.push(await readPages(client, table, columns,
      (query) => filter(query.in(column, unique.slice(offset, offset + 100))), orderColumn));
  }
  return batches.flat();
}

/** Discover possible relationships by one micro-skill, without treating a
 * source row as approval. The governed interpreter makes that decision. */
export async function discoverLessonWordIds(client: SupabaseClient, skill: string): Promise<string[]> {
  const environment=resolveAdleRouteActivationEnvironment();
  const [reviewed, support, mappings, prefixProfiles, suffixProfiles] = await Promise.all([
    readPages(client, "adle_reviewed_word_skill_pairs", "id,canonical_word_id", (query) => query.in("micro_skill_key", suffixSkillReadKeys(skill))),
    readPages(client, "canonical_teaching_dictionary_word_support", "id,canonical_word_id", (query) => query.in("micro_skill_key", suffixSkillReadKeys(skill))),
    readPages(client, "spelling_canonical_mappings", "id,correct_spelling_normalized", (query) => query.in("micro_skill_key", suffixSkillReadKeys(skill)).eq("mapping_status", "active").eq("resolver_visibility_status", "visible")),
    readPages(client, "canonical_teaching_dictionary_prefix_profiles", "id", (query) => query.in("micro_skill_key", suffixSkillReadKeys(skill))),
    readPages(client, "canonical_teaching_dictionary_suffix_profiles", "id", (query) => query.in("micro_skill_key", suffixSkillReadKeys(skill))),
  ]);
  const [mappedWords, prefixMembers, suffixMembers, released] = await Promise.all([
    readByIds(client, "canonical_teaching_dictionary_words", "id", "normalised_word", mappings.map((row) => row.correct_spelling_normalized)),
    readByIds(client, "canonical_teaching_dictionary_prefix_members", "id,canonical_word_id", "prefix_profile_id", prefixProfiles.map((row) => row.id)),
    readByIds(client, "canonical_teaching_dictionary_suffix_members", "id,canonical_word_id", "suffix_profile_id", suffixProfiles.map((row) => row.id)),
    environment && skill===ED_REGULAR_SKILL
      ? loadReleasedInflectionMemberships(client,environment,undefined,skill) : [],
  ]);
  return [...new Set<string>([
    ...released.map(row=>row.canonicalWordId),
    ...support.map((row) => row.canonical_word_id),
    ...mappedWords.map((row) => row.id),
    ...prefixMembers.map((row) => row.canonical_word_id),
    ...suffixMembers.map((row) => row.canonical_word_id),
    ...reviewed.map((row) => row.canonical_word_id),
  ].filter(Boolean))];
}

