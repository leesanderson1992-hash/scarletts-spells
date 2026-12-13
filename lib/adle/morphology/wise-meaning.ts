/** Only an explicit reviewed component gloss selects a -wise meaning group.
 * Do not guess from the whole-word definition or the spelling of its base. */
export function wiseMeaningBin(gloss: string | undefined): 'way_direction' | 'relating_to' | null {
  const value = gloss?.trim().toLocaleLowerCase('en-GB').replace(/[.!]$/u, '');
  if (['in a particular way or direction', 'in the manner of'].includes(value ?? '')) return 'way_direction';
  if (value === 'when thinking about something') return 'relating_to';
  return null;
}
