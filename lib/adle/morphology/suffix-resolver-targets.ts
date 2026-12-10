import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fingerprintSnapshotValue } from '../composable-lesson/canonical-fingerprint';
import { canonicalPairKey } from '../word-skill-relationships/pair-key';
import { suffixSkillForNewWork, suffixSkillReadKeys } from './suffix-curriculum';

export type SuffixResolverAuthority = {
  mappingIds: string[];
  visibilityEventIds: string[];
  sourceHash: string;
};
type Mapping = { id: string; correct_spelling_normalized: string; micro_skill_key: string };

/** Exact-word batches and audited active/visible resolver authority. */
export async function loadSuffixResolverTargets(
  db: SupabaseClient,
  words: readonly { id: string; spelling: string }[],
  skills: readonly string[],
): Promise<Map<string, SuffixResolverAuthority>> {
  if (!words.length || !skills.length) return new Map();
  // Match the resolver persistence layer's lookup normalization.
  const normalize = (value: string) => value.trim().toLowerCase();
  const names = [...new Set(words.map(word => normalize(word.spelling)))];
  const readKeys = [...new Set(skills.flatMap(suffixSkillReadKeys))];
  const mappings: Mapping[] = [];
  for (let at = 0; at < names.length; at += 100) {
    for (let offset = 0; ; offset += 500) {
      const found = await db.from('spelling_canonical_mappings')
        .select('id,correct_spelling_normalized,micro_skill_key')
        .in('correct_spelling_normalized', names.slice(at, at + 100))
        .in('micro_skill_key', readKeys)
        .eq('mapping_status', 'active').eq('resolver_visibility_status', 'visible')
        .order('id').range(offset, offset + 499);
      if (found.error) throw new Error('Could not check the approved suffix resolver mappings.');
      mappings.push(...found.data);
      if (found.data.length < 500) break;
    }
  }
  const eventsByMapping = new Map<string, string[]>();
  for (let at = 0; at < mappings.length; at += 100) {
    for (let offset = 0; ; offset += 500) {
      const found = await db.from('spelling_canonical_mapping_events').select('id,mapping_id')
        .in('mapping_id', mappings.slice(at, at + 100).map(mapping => mapping.id))
        .eq('event_type', 'resolver_visibility_enabled').eq('new_resolver_visibility_status', 'visible')
        .order('id').range(offset, offset + 499);
      if (found.error) throw new Error('Could not check the suffix resolver approval audit.');
      for (const event of found.data) {
        eventsByMapping.set(event.mapping_id, [...(eventsByMapping.get(event.mapping_id) ?? []), event.id]);
      }
      if (found.data.length < 500) break;
    }
  }
  const result = new Map<string, SuffixResolverAuthority>();
  for (const mapping of mappings) {
    const events = eventsByMapping.get(mapping.id);
    if (!events?.length) continue;
    for (const word of words.filter(word => normalize(word.spelling) === mapping.correct_spelling_normalized)) {
      const key = canonicalPairKey(word.id, suffixSkillForNewWork(mapping.micro_skill_key));
      const previous = result.get(key);
      const mappingIds = [...new Set([...(previous?.mappingIds ?? []), mapping.id])].sort();
      const visibilityEventIds = [...new Set([...(previous?.visibilityEventIds ?? []), ...events])].sort();
      result.set(key, { mappingIds, visibilityEventIds, sourceHash: fingerprintSnapshotValue({ mappingIds, visibilityEventIds }) });
    }
  }
  return result;
}
