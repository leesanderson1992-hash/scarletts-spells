/** Only an explicit reviewed component gloss selects a -wise meaning group.
 * Do not guess from the whole-word definition or the spelling of its base. */
export function wiseMeaningBin(gloss: string | undefined): 'way_direction' | 'relating_to' | null {
  const value = gloss?.trim().toLocaleLowerCase('en-GB').replace(/[.!]$/u, '');
  if (['in a particular way or direction', 'in the manner of'].includes(value ?? '')) return 'way_direction';
  if (value === 'when thinking about something') return 'relating_to';
  return null;
}

/** Two distinct Build examples: contrast meanings when the selected words
 * represent both, otherwise use another word from the available group. */
export function wiseBuildExamples<T>(words: readonly T[], meaning: (word: T) => string,
  id: (word: T) => string, splitIds: ReadonlySet<string>): T[] {
  const ordered = [...words.filter(word => !splitIds.has(id(word))), ...words.filter(word => splitIds.has(id(word)))];
  const selected: T[] = [];
  for (const word of ordered) if (!selected.some(other => meaning(other) === meaning(word))) {
    selected.push(word);
    if (selected.length === 2) return selected;
  }
  for (const word of ordered) if (!selected.some(other => id(other) === id(word))) {
    selected.push(word);
    if (selected.length === 2) break;
  }
  return selected;
}
