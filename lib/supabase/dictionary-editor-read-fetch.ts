/** Bounded recovery for Dictionary reads. Writes are never replayed. */
export function dictionaryEditorReadFetch(origin: string, send: typeof fetch = fetch, timeoutMs = 10_000): typeof fetch {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const read = url.origin === new URL(origin).origin &&
      (method === "GET" && url.pathname.startsWith("/rest/v1/") ||
       method === "POST" && ["/rest/v1/rpc/teaching_dictionary_lesson_review_queue", "/rest/v1/rpc/teaching_dictionary_schwa_fingerprints"].includes(url.pathname));
    if (!read) return send(input, init);
    const request = new Request(input, init);
    for (let attempt = 0; attempt < 2; attempt++) {
      const deadline = new AbortController();
      const timer = setTimeout(() => deadline.abort(new DOMException("Dictionary read timed out", "TimeoutError")), timeoutMs);
      try {
        const signal = AbortSignal.any([request.signal, deadline.signal]);
        const response = await send(new Request(request.clone(), { signal }));
        signal.throwIfAborted();
        if (response.ok) {
          // Keep the deadline through body consumption: headers alone do not
          // establish that a saved-facts read has finished.
          const body = response.status === 204 || response.status === 205 ? null : await response.arrayBuffer();
          signal.throwIfAborted();
          return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
        }
        if (attempt || [401, 403, 404, 422].includes(response.status)) return response;
        await response.body?.cancel();
      } catch (error) {
        if (attempt || request.signal.aborted) throw error;
      } finally { clearTimeout(timer); }
    }
    throw new Error("Dictionary read recovery exhausted");
  };
}
