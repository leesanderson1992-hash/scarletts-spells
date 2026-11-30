import { createHash } from "node:crypto";
import { canonicalSnapshotJson } from "./canonical-json";
export { canonicalSnapshotJson } from "./canonical-json";

/** SHA-256 over canonical JSON. This is a server/compiler utility. */
export function fingerprintSnapshotValue(value: unknown): string {
  return createHash("sha256").update(canonicalSnapshotJson(value), "utf8").digest("hex");
}
