/** Presentation inputs for the existing five-word Greek review.
 * This is deliberately not a canonical lesson, runtime validator or published payload.
 * Canonical admission and snapshot validation must precede any native adapter.
 */
export interface GreekRootReviewWord {
  id: string;
  word: string;
  definition: string;
  sentence: string;
  familyId: string;
  wordSum: string;
  parts: readonly {
    id: string;
    kind: string;
    sourceText: string;
    surfaceText: string;
    gloss: string;
    displayRange: { start: number; end: number };
  }[];
  treeParts?: GreekRootReviewWord["parts"];
  targetFamilyComponent: {
    partId: string;
    displayRange: { start: number; end: number };
  };
  apollo: { options: readonly { id?: string; text: string }[] };
}

export interface GreekRootReviewContent {
  /** Immutable review identity; changing the identity starts a fresh in-memory run. */
  id: string;
  families: readonly { id: string; root: string; meaning: string }[];
  words: readonly GreekRootReviewWord[];
}
