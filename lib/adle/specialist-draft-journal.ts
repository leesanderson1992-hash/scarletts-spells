import { semanticJson } from "./inflection/semantic-json";

export type SpecialistDraft = {
  schema: 1;
  adapterKey: string;
  checkpointSchemaVersion: string;
  baseVersion: number;
  state: unknown;
  inFlight?: { expectedVersion: number; state: unknown };
};

/** A pending device draft is recoverable only against the checkpoint it came
 * from, or an exactly matching write whose acknowledgement was lost. */
export function recoverSpecialistDraft(
  raw: string | null,
  server: {
    stateVersion: number;
    state: unknown;
    adapterKey?: string;
    checkpointSchemaVersion?: string;
  },
): SpecialistDraft | null {
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as SpecialistDraft;
    if (
      draft.schema !== 1 ||
      !Number.isInteger(draft.baseVersion) ||
      draft.baseVersion < 0 ||
      typeof draft.adapterKey !== "string" ||
      typeof draft.checkpointSchemaVersion !== "string" ||
      !draft.state ||
      typeof draft.state !== "object" ||
      (server.adapterKey && server.adapterKey !== draft.adapterKey) ||
      (server.checkpointSchemaVersion &&
        server.checkpointSchemaVersion !== draft.checkpointSchemaVersion)
    )
      return null;
    if (draft.baseVersion === server.stateVersion) return draft;
    if (
      draft.inFlight &&
      server.stateVersion > draft.inFlight.expectedVersion &&
      semanticJson(draft.inFlight.state) === semanticJson(server.state)
    )
      return { ...draft, baseVersion: server.stateVersion };
    return null;
  } catch {
    return null;
  }
}

export function specialistDraftKey(
  assignmentId: string,
  fingerprint: string,
): string {
  return `adle:specialist-pending:${assignmentId}:${fingerprint}`;
}

/** Mutable transport state is isolated from React's immutable render values. */
export function createSpecialistDraftSession(initial: {
  version: number;
  state: unknown;
  key: string;
}) {
  let version = initial.version;
  let acknowledgedState = initial.state;
  let draft: SpecialistDraft | undefined;
  return {
    key: initial.key,
    version: () => version,
    acknowledgedState: () => acknowledgedState,
    draft: () => draft,
    restore(value: SpecialistDraft) {
      draft = value;
    },
    edit(adapterKey: string, checkpointSchemaVersion: string, state: unknown) {
      draft = {
        schema: 1,
        adapterKey,
        checkpointSchemaVersion,
        state,
        baseVersion: version,
        ...(draft?.inFlight ? { inFlight: draft.inFlight } : {}),
      };
    },
    beginWrite(state: unknown) {
      if (draft) draft.inFlight = { expectedVersion: version, state };
    },
    acknowledge(state: unknown, nextVersion: number) {
      version = nextVersion;
      acknowledgedState = state;
      if (draft && semanticJson(draft.state) === semanticJson(state))
        draft = undefined;
      else if (draft) {
        draft.baseVersion = version;
        delete draft.inFlight;
      }
    },
  };
}
