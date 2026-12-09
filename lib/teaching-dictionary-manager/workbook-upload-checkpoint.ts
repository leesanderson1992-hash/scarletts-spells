import "server-only";
import { createHash } from "node:crypto";

/** Stable across response loss, page reload and smaller-batch retries. */
export function workbookCheckpointId(actor: string, fileHash: string, skill: string, word: string) {
  const hex = createHash("sha256").update(JSON.stringify(["workbook-v1", actor, fileHash, skill, word])).digest("hex");
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-5" + hex.slice(13, 16) + "-a" + hex.slice(17, 20) + "-" + hex.slice(20, 32);
}
export function workbookUploadBatch(form: FormData) {
  if (!form.has("workbook_batch_size")) return undefined;
  const size = Number(form.get("workbook_batch_size"));
  const offset = Number(form.get("workbook_batch_offset") ?? 0);
  if (![1, 3, 5].includes(size) || !Number.isSafeInteger(offset) || offset < 0 || offset > 2000)
    throw new Error("Choose a batch of 1, 3 or 5 words and retry.");
  return { size, offset };
}
