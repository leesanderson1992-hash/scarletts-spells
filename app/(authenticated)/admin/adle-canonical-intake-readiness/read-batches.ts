/** Reuse identical GETs only during this page request. No stale cross-request
 * cache, RPC replay, auth calls, or write deduplication. */
export function requestReadFetch(send: typeof fetch = fetch): typeof fetch {
  const pending = new Map<string, Promise<Response>>();
  return async (input, init) => {
    const request = new Request(input, init);
    if (request.method !== "GET" || !new URL(request.url).pathname.startsWith("/rest/v1/"))
      return send(input, init);
    const key = request.url + JSON.stringify([...request.headers].sort());
    let read = pending.get(key);
    if (!read) {
      read = send(input, init).then(response => {
        if (!response.ok) pending.delete(key);
        return response;
      }).catch(error => { pending.delete(key); throw error; });
      pending.set(key, read);
    }
    return (await read).clone();
  };
}

/** Bound child-specific checks instead of opening a query fan-out for every
 * child at once. Results retain the caller's order. */
export async function mapReadBatches<T, R>(values: readonly T[], size: number,
  read: (value: T) => Promise<R>): Promise<R[]> {
  if (!Number.isInteger(size) || size < 1) throw new Error("Invalid read batch size");
  const rows: R[] = [];
  for (let start = 0; start < values.length; start += size)
    rows.push(...await Promise.all(values.slice(start, start + size).map(read)));
  return rows;
}
