import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { IRREGULAR_PLURAL_SKILL } from './plural-workbook-contract';
import { pluralNativeWorkbookEnabled, pluralReviewEnvironment } from './plural-staging-scope';

export type SavedIrregularPluralLink = {
  word_id: string;
  sense_id: string;
  family_key: string;
  base_id: string;
  base_sense_id: string;
  base: string;
  component_id: string;
};

export function savedIrregularPluralLinksEnabled(skill = IRREGULAR_PLURAL_SKILL as string) {
  return skill === IRREGULAR_PLURAL_SKILL && pluralNativeWorkbookEnabled(skill);
}

export async function loadSavedIrregularPluralLinks(db: SupabaseClient, ids: string[], skill?: string) {
  if (!ids.length || !savedIrregularPluralLinksEnabled(skill)) return [];
  const functionName = pluralReviewEnvironment() === 'production'
    ? 'production_irregular_plural_saved_links'
    : 'staging_irregular_plural_saved_links';
  const { data, error } = await db.rpc(functionName, { p_words: ids });
  if (error) throw new Error('Could not read the saved irregular plural relationships.');
  return (data ?? []) as SavedIrregularPluralLink[];
}

export function savedPluralLinkLabel(base: string, plural: string) {
  return `${base} → ${plural} · Saved irregular plural · Learn the changed spelling`;
}
