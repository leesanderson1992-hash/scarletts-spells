import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReviewedFamilyRelationship } from './family-relationship';

/** Bounded, backend-only read. Never expands a lesson pool or changes a relationship. */
export async function loadReviewedFamilyRelationships(db: SupabaseClient, ids: readonly string[]) {
  const words = [...new Set(ids)];
  const links: ReviewedFamilyRelationship[] = [];
  for (let offset = 0; offset < words.length; offset += 100) {
    const result = await db.rpc('teaching_dictionary_reviewed_family_relationships_v1', {
      p_words: words.slice(offset, offset + 100),
    });
    if (result.error) throw new Error('Could not read the saved meaning and component relationships.', { cause: result.error });
    if ((result.data?.length ?? 0) >= 1000) throw new Error('Saved relationship read exceeded its bounded result.');
    links.push(...(result.data ?? []) as ReviewedFamilyRelationship[]);
  }
  return links;
}
