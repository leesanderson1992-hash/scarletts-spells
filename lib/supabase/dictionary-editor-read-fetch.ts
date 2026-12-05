/** Bounded recovery for the editor's read-only REST calls. Writes are never replayed. */
export function dictionaryEditorReadFetch(origin: string, send: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const read = url.origin === new URL(origin).origin &&
      (method === "GET" && url.pathname.startsWith("/rest/v1/") ||
       method === "POST" && url.pathname === "/rest/v1/rpc/teaching_dictionary_lesson_review_queue");
    if (!read) return send(input, init);
    const request = new Request(input, init);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await send(request.clone());
        if (response.ok || attempt || [401, 403, 404, 422].includes(response.status)) return response;
        await response.body?.cancel();
      } catch (error) {
        if (attempt || request.signal.aborted) throw error;
      }
    }
    throw new Error("Dictionary editor read recovery exhausted");
  };
}
