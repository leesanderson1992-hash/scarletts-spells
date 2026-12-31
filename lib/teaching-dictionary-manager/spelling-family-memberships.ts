import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';

export type ReviewedSpellingFamilyMembership = {
  id: string; canonical_word_id: string; sense_id: string; sense_morphology_id: string;
  family_key: string; current_family_revision: number; component_part_id: string;
  base_meaning: string; relationship_kind: string; reviewed_by: string; reviewed_at: string;
};

type FamilyReadDatabase = { public: {
  Tables: Record<string, never>; Views: Record<string, never>;
  Functions: { teaching_dictionary_spelling_family_memberships_v1: {
    Args: {p_words: string[] | null; p_families: string[] | null};
    Returns: ReviewedSpellingFamilyMembership[];
  }};
}};

/** Shared reviewed facts, restricted to the existing spelling projection.
 * This query does not grant word/skill, publication or proficiency authority.
 * Keep exact field selection and route-specific checks at the caller. */
export function reviewedSpellingFamilyMemberships(db: SupabaseClient, scope: {
  wordIds?: readonly string[];
  familyKeys?: readonly string[];
}) {
  if (scope.wordIds === undefined && scope.familyKeys === undefined)
    throw new Error('A word or family scope is required to read spelling relationships.');
  const reader = db as SupabaseClient<FamilyReadDatabase>;
  return reader.rpc('teaching_dictionary_spelling_family_memberships_v1', {
    p_words: scope.wordIds === undefined ? null : [...new Set(scope.wordIds)],
    p_families: scope.familyKeys === undefined ? null : [...new Set(scope.familyKeys)],
  });
}
