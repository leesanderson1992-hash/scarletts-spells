import { OusMeaningReviewPanel } from "./lesson-updates/ous-meaning-review-panel";

export function OusWordMeaningPanel({ id, word }: { id: string; word: string }) {
  return <OusMeaningReviewPanel words={[{ id, word }]} />;
}
