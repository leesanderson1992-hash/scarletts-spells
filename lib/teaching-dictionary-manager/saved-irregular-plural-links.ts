import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { IRREGULAR_PLURAL_SKILL } from './plural-workbook-contract';
import { pluralNativeWorkbookEnabled } from './plural-staging-scope';
import { familyRelationshipFeedback, type ReviewedFamilyRelationship } from './family-relationship';

export type SavedIrregularPluralLink = {
  word_id: string;
  sense_id: string;
  family_key: string;
  base_id: string;
  base_sense_id: string;
  base: string;
  component_id: string;
  relationship?: ReviewedFamilyRelationship;
};

export function savedIrregularPluralLinksEnabled(skill = IRREGULAR_PLURAL_SKILL as string) {
  return skill === IRREGULAR_PLURAL_SKILL && pluralNativeWorkbookEnabled(skill);
}

export async function loadSavedIrregularPluralLinks(db: SupabaseClient, ids: string[], skill?: string) {
  if (!ids.length || !savedIrregularPluralLinksEnabled(skill)) return [];
  const links: SavedIrregularPluralLink[] = [];
  const words = [...new Set(ids)];
  for (let offset = 0; offset < words.length; offset += 100) {
    const { data, error } = await db.rpc('teaching_dictionary_saved_irregular_plural_links_v1', {
      p_words: words.slice(offset, offset + 100),
    });
    if (error) throw new Error('Could not read the saved irregular plural relationships.');
    if ((data?.length ?? 0) >= 1000) throw new Error('Saved plural relationship read exceeded its bounded result.');
    links.push(...(data ?? []) as SavedIrregularPluralLink[]);
  }
  return links;
}

export function savedPluralLinkLabel(base: string, plural: string, relationship?: ReviewedFamilyRelationship) {
  if (relationship) return familyRelationshipFeedback(relationship, plural, true);
  return `${base} → ${plural} · Saved irregular plural · Learn the changed spelling`;
}
