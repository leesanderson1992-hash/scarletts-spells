import { createHash } from "node:crypto";
type Rows = Map<string, Record<string, string>[]>;
/** Immutable file contents only. Family choices, approvals and DB facts are
 * resolved afresh after every read; every caller receives its own copy. */
export type WorkbookSource = {
  pronunciationVariants?:Map<string,import("./senses").DictionaryPronunciation[]>;
  groups: Rows;
  hasPrefixChoice: boolean;
  legacyPrefixForm: boolean;
  legacySchwa: boolean;
};
export function createWorkbookSourceCache<T = Rows>(
  maxBytes = 4 * 1024 * 1024,
  ttlMs = 5 * 60_000,
) {
  const entries = new Map<string, { rows: T; bytes: number; until: number }>(),
    inflight = new Map<string, Promise<T>>();
  let bytes = 0,
    parses = 0,
    hits = 0,
    active = 0;
  const waiting: (() => void)[] = [];
  const remove = (key: string) => {
    const entry = entries.get(key);
    if (entry) {
      bytes -= entry.bytes;
      entries.delete(key);
    }
  };
  async function parse(load: () => Promise<T>) {
    if (active >= 2) {
      if (waiting.length >= 16)
        throw Error(
          "Other workbooks are being checked. Saved facts are retained; resume shortly.",
        );
      await new Promise<void>((resolve) => waiting.push(resolve));
    } else active++;
    try {
      parses++;
      return await load();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  }
  return {
    async read(
      namespace: string,
      file: ArrayBuffer,
      skill: string,
      load: () => Promise<T>,
    ) {
      const key = createHash("sha256")
        .update(namespace)
        .update("\0")
        .update(skill)
        .update("\0")
        .update(new Uint8Array(file))
        .digest("hex");
      for (const [k, v] of entries) if (v.until <= Date.now()) remove(k);
      const cached = entries.get(key);
      if (cached) {
        hits++;
        entries.delete(key);
        entries.set(key, cached);
        return structuredClone(cached.rows);
      }
      const running = inflight.get(key);
      if (running) {
        hits++;
        return structuredClone(await running);
      }
      const work = parse(load).then((rows) => {
        const size = Buffer.byteLength(
          JSON.stringify(rows, (_, value) =>
            value instanceof Map ? [...value] : value,
          ),
        );
        if (size <= maxBytes) {
          while (bytes + size > maxBytes && entries.size)
            remove(entries.keys().next().value!);
          entries.set(key, { rows, bytes: size, until: Date.now() + ttlMs });
          bytes += size;
        }
        return rows;
      });
      inflight.set(key, work);
      try {
        return structuredClone(await work);
      } finally {
        inflight.delete(key);
      }
    },
    stats: () => ({
      parses,
      hits,
      bytes,
      entries: entries.size,
      active,
      waiting: waiting.length,
    }),
  };
}
export const workbookSourceCache = createWorkbookSourceCache<WorkbookSource>();
