import type { SuffixPublicationProgress } from "./suffix-publication-service";
export type SavedSuffixPublication = Pick<SuffixPublicationProgress,
  "fingerprint" | "phase" | "completedWords" | "totalWords">;

/** Only a successful server read may discard an obsolete browser intent.
 * A real saved plan wins even when newer word reviews changed the preview. */
export function recoverSuffixPublication(local: SavedSuffixPublication | null,
  remote: SavedSuffixPublication | null, currentFingerprint: string): SavedSuffixPublication | null {
  if (remote) return remote;
  if (local?.phase === "completed" || local?.fingerprint === currentFingerprint) return local;
  return null;
}
