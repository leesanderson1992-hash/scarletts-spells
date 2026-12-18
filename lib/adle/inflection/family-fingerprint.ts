import { fingerprintSnapshotValue } from "../composable-lesson/canonical-fingerprint";
import type { AdjectiveFamilyV1 } from "./contracts";

/** Absent supporting words and an empty list have the same published content. */
export function comparativeFamilyContentFingerprint(family: AdjectiveFamilyV1): string {
  return fingerprintSnapshotValue({words:family.words,content:family.content,supportingWords:family.supportingWords ?? []});
}
