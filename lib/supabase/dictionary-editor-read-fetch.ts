const READ_ONLY_RPCS = new Set(["adle_generic_snapshot_json_sha256_v1","adle_greek_assignment_context_v1","adle_greek_dictionary_v1","adle_greek_release_context_v1","adle_incomplete_assignment_runtime_policy_v2","adle_route_activation_revision_is_current_v2","load_adle_greek_checkpoint_v1","ready_teaching_dictionary_lesson_versions","teaching_dictionary_lesson_review_queue","teaching_dictionary_lexical_members_read_v1","teaching_dictionary_readiness_editorial_snapshot","teaching_dictionary_readiness_word_facts","teaching_dictionary_registry_members_read_v1","teaching_dictionary_route_dictionary_fingerprint","teaching_dictionary_route_dictionary_fingerprints","teaching_dictionary_schwa_fingerprints","teaching_dictionary_schwa_sense_fingerprint","teaching_dictionary_schwa_shared_facts","teaching_dictionary_word_preflight_scopes","teaching_dictionary_word_root_language_assignments","teaching_dictionary_reviewed_family_relationships_v1","teaching_dictionary_saved_irregular_plural_links_v1"].map(name => "/rest/v1/rpc/" + name));

/** Bounded recovery for Dictionary reads. Writes are never replayed. */
export function dictionaryEditorReadFetch(origin: string, send: typeof fetch = fetch, timeoutMs = 10_000): typeof fetch {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const read = url.origin === new URL(origin).origin &&
      (method === "GET" && url.pathname.startsWith("/rest/v1/") ||
       method === "POST" && READ_ONLY_RPCS.has(url.pathname));
    if (!read) return send(input, init);
    const request = new Request(input, init);
    for (let attempt = 0; attempt < 2; attempt++) {
      const deadline = new AbortController();
      const cancel = () => deadline.abort(request.signal.reason);
      if (request.signal.aborted) cancel(); else request.signal.addEventListener("abort", cancel, { once: true });
      const timer = setTimeout(() => deadline.abort(new DOMException("Dictionary read timed out", "TimeoutError")), timeoutMs);
      let terminal = false;
      try {
        const signal = deadline.signal;
        const outbound = new Request(request.clone(), { signal });
        const response = await send(outbound);
        outbound.signal.throwIfAborted();
        terminal = [401, 403, 404, 422].includes(response.status);
        if (response.ok || attempt || terminal) {
          // Keep the deadline through body consumption: headers alone do not
          // establish that a saved-facts read has finished.
          const body = [204, 205, 304].includes(response.status) ? null : await response.arrayBuffer();
          outbound.signal.throwIfAborted();
          return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
        }
        await response.body?.cancel();
      } catch (error) {
        if (attempt || terminal || request.signal.aborted) throw error;
      } finally { clearTimeout(timer); request.signal.removeEventListener("abort", cancel); }
    }
    throw new Error("Dictionary read recovery exhausted");
  };
}
