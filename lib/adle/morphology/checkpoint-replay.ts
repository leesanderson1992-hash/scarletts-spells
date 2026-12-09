import { semanticJson } from "@/lib/adle/inflection/semantic-json";

/** A reload can read version N while its last identical save commits N+1.
 * Acknowledge only the exact saved payload; never overwrite newer progress. */
export function morphologyCheckpointReplayVersion(previousPayload: unknown, nextPayload: unknown,
  previousVersion: number, expectedVersion: number): number | null {
  return Number.isInteger(previousVersion) && Number.isInteger(expectedVersion)
    && expectedVersion >= 0 && previousVersion > expectedVersion
    && semanticJson(previousPayload) === semanticJson(nextPayload) ? previousVersion : null;
}
