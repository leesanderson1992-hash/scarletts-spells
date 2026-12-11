export type FamilyMeaningChange = {
  canonical_word_id: string;
  sense_id: string;
  family_key: string;
  component_part_id: string;
  base_lemma: string;
};

export type FamilyMembershipHistory = {
  canonical_word_id: string;
  sense_id: string;
  family_key: string;
  component_part_id: string;
  sense_morphology_id: string;
  event_sequence: number;
  action: string;
};

/** Historical links remain evidence, but cannot block a different approved analysis.
 * Keep the warning when its source cannot be established rather than hiding a
 * genuine meaning change just because the current approved-membership view omits it. */
export function currentFamilyMeaningReview(input: {
  wordId: string;
  senseId: string | null | undefined;
  senseMorphologyId: string | null | undefined;
  changes: readonly FamilyMeaningChange[];
  membershipHistory: readonly FamilyMembershipHistory[];
}): string | undefined {
  return input.changes.find(change => {
    if (change.canonical_word_id !== input.wordId || change.sense_id !== input.senseId) return false;
    if (!input.senseMorphologyId) return true;
    const latest = input.membershipHistory.filter(event =>
      event.canonical_word_id === change.canonical_word_id && event.sense_id === change.sense_id
      && event.family_key === change.family_key && event.component_part_id === change.component_part_id)
      .reduce<FamilyMembershipHistory | undefined>((previous, event) =>
        !previous || event.event_sequence > previous.event_sequence ? event : previous, undefined);
    return !latest || latest.action === "approve" && latest.sense_morphology_id === input.senseMorphologyId;
  })?.base_lemma;
}
