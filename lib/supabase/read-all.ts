type ReadError = { message: string; code?: string };
type PageQuery = PromiseLike<{ data: unknown; error: ReadError | null }> & {
  range(from: number, to: number): PageQuery;
};

/** Caller must provide a stable order. Never silently truncate at the API row cap. */
export async function readAllRows<T>(build: () => PageQuery): Promise<{ data: T[]; error: ReadError | null }> {
  const data: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await build().range(offset, offset + 999);
    if (page.error) return { data: [], error: page.error };
    const rows = (page.data ?? []) as T[];
    data.push(...rows);
    if (rows.length < 1000) return { data, error: null };
  }
}
