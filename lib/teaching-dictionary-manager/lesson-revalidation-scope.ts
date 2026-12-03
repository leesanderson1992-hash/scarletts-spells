import { ingReviewEnvironment } from "./ing-staging-scope";

/** Deploy readers first; cut over each environment only after its proof. */
export function canonicalLessonRevalidationEnabled() {
  return ingReviewEnvironment() !== null && process.env.ADLE_CANONICAL_LESSON_REVALIDATION === "enabled";
}
