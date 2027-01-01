import { hasUsefulSpellingConnection } from '@/lib/adle/spelling-family-connection';
import { suggestTransformation } from './transformations';

export const familyRoleLabel = (kind: string) => kind === 'bound_root' ? 'Root/component family' : 'Word family';

/** A saved relationship is a fact, not a word/skill approval or a proficiency group. */
export type ReviewedFamilyRelationship = {
  id: string;
  canonical_word_id: string;
  sense_id: string;
  sense_morphology_id: string;
  family_key: string;
  canonical_family_key: string;
  current_family_revision: number;
  is_current_family: boolean;
  base_id: string | null;
  base_sense_id: string | null;
  base: string;
  base_kind: string;
  base_part_of_speech: string;
  component_part_id: string;
  relationship_kind: string;
  grammatical_classification: string | null;
  /** Compatibility with the existing spelling projection, not universal usefulness. */
  spelling_projection_member: boolean;
  component: Record<string, unknown> | null;
  morphology_parts: unknown[];
  morphology_transformations: unknown[];
};

export type SpellingExplanation = 'retained' | 'reviewed_change' | 'whole_form' | 'needs_review';

export function relationshipSpellingExplanation(link: ReviewedFamilyRelationship): SpellingExplanation {
  const part = link.component;
  if (!part || !['base', 'root'].includes(String(part.kind)) || typeof part.sourceText !== 'string'
    || !part.sourceText || typeof part.surfaceText !== 'string') return 'needs_review';
  // Keep historically ambiguous derived/grammatical records (e.g. Led/Least) for review.
  if (link.grammatical_classification && link.relationship_kind === 'derived') return 'needs_review';
  if (part.sourceText === part.surfaceText) return 'retained';
  if (hasUsefulSpellingConnection(link.morphology_parts, link.morphology_transformations)) return 'reviewed_change';
  if (link.relationship_kind === 'irregular_inflection') return 'whole_form';
  const expected = suggestTransformation(part.sourceText, part.surfaceText);
  if (expected && expected !== 'contraction' && link.morphology_transformations.some(raw => {
    if (!raw || typeof raw !== 'object') return false;
    const change = raw as Record<string, unknown>;
    return (change.type ?? change.kind) === expected && change.sourcePartId === part.id
      && change.sourceText === part.sourceText && change.surfaceText === part.surfaceText;
  })) return 'reviewed_change';
  return 'needs_review';
}

/** The same saved-fact explanation is used by Dictionary and workbook displays.
 * Route choices, publication and evidence grouping remain separate authorities. */
export function familyRelationshipFeedback(link: ReviewedFamilyRelationship, word: string, irregularPlural = false) {
  const kind = irregularPlural ? 'Irregular plural' : ({
    free_base: 'Complete base', regular_inflection: 'Regular inflection',
    irregular_inflection: 'Irregular inflection', derived: 'Derived relationship',
    contraction: 'Contraction', historical_relative: 'Historical relationship',
  } as Record<string, string>)[link.relationship_kind] ?? 'Reviewed relationship';
  const explanation = ({
    retained: link.base_kind === 'bound_root' ? 'Root spelling retained' : 'Base spelling retained',
    reviewed_change: 'Reviewed spelling change', whole_form: 'Learn the changed spelling',
    needs_review: 'Spelling explanation needs review',
  } as const)[relationshipSpellingExplanation(link)];
  const role = link.grammatical_classification || (!link.spelling_projection_member && ['irregular_inflection', 'contraction'].includes(link.relationship_kind))
    ? 'Grammatical relationship' : familyRoleLabel(link.base_kind);
  return `${link.base} → ${word} · ${role} · Saved ${kind.toLocaleLowerCase('en-GB')} · ${explanation} · Lesson requirements checked separately`;
}
