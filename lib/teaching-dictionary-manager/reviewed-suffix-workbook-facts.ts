import { DICTIONARY_BANDS, type WordDraftPayload } from './contracts';
import type { SuffixWorkbookFacts } from './able-ible-workbook';

/** Called only with the draft already accepted by lesson readiness. Bands are
 * reviewed workbook input until publication writes the shared Dictionary rows. */
export function reviewedSuffixWorkbookFacts(current: SuffixWorkbookFacts, saved: WordDraftPayload): SuffixWorkbookFacts {
  const band = (value: string, fallback: string, allowed: readonly string[]) => value || (allowed.includes(fallback) ? fallback : '');
  return { ...current,
    age_band: band(current.age_band, saved.ageBand, DICTIONARY_BANDS.ageBand),
    frequency_band: band(current.frequency_band, saved.frequencyBand, DICTIONARY_BANDS.frequencyBand),
    complexity_band: band(current.complexity_band, saved.complexityBand, DICTIONARY_BANDS.complexityBand),
    has_schwa: current.has_schwa || (saved.metadata?.has_schwa === true ? 'Yes' : saved.metadata?.has_schwa === false ? 'No' : ''),
  };
}

import type { MultiSenseCsvBundle } from './multi-sense-csv';

/** A reviewed route selects a family component, never replacement word facts. */
export function reviewedSuffixWorkbookBundle(bundle: MultiSenseCsvBundle, saved: WordDraftPayload, skill: string): MultiSenseCsvBundle {
  const route = saved.routeContents.find(route => route.routeId === 'dynamic_affix_word_lab' && route.microSkillKey === skill);
  const part = route?.content.teachingFamilyPartId;
  if (typeof part !== 'string') return bundle;
  return { ...bundle, analyses: bundle.analyses.map(analysis => {
    if (analysis.familyKey || saved.skillSenseIds?.[skill] !== analysis.senseId) return analysis;
    const choices = analysis.familyLinks?.filter(link => link.componentPartId === part) ?? [];
    return choices.length === 1 ? { ...analysis, ...choices[0] } : analysis;
  }) };
}
