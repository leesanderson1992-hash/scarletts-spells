import assert from "node:assert/strict";
import { dictionaryEditorReadFetch } from "../lib/supabase/dictionary-editor-read-fetch";
const origin = "https://dictionary.example";
for (const [path, method] of [["/rest/v1/teaching_dictionary_root_language_assignments?canonical_word_id=eq.word", "GET"], ...["adle_generic_snapshot_json_sha256_v1","adle_greek_assignment_context_v1","adle_greek_dictionary_v1","adle_greek_release_context_v1","adle_incomplete_assignment_runtime_policy_v2","adle_route_activation_revision_is_current_v2","load_adle_greek_checkpoint_v1","ready_teaching_dictionary_lesson_versions","teaching_dictionary_lesson_review_queue","teaching_dictionary_lexical_members_read_v1","teaching_dictionary_readiness_editorial_snapshot","teaching_dictionary_readiness_word_facts","teaching_dictionary_registry_members_read_v1","teaching_dictionary_route_dictionary_fingerprint","teaching_dictionary_route_dictionary_fingerprints","teaching_dictionary_schwa_fingerprints","teaching_dictionary_schwa_sense_fingerprint","teaching_dictionary_schwa_shared_facts","teaching_dictionary_word_preflight_scopes","teaching_dictionary_reviewed_family_relationships_v1","teaching_dictionary_saved_irregular_plural_links_v1"].map(name => ["/rest/v1/rpc/" + name, "POST"])]) {
  const requests: { url: string; method: string; body: string; auth: string | null }[] = [];
  const payload = method === "POST" ? JSON.stringify({ p_word: "word", p_environment: "staging" }) : undefined;
  const fetcher = dictionaryEditorReadFetch(origin, async (input, init) => {
    const request = new Request(input, init);
    requests.push({ url: request.url, method: request.method, body: await request.text(), auth: request.headers.get("authorization") });
    return requests.length === 1 ? new Response("temporary failure", { status: 503 }) : Response.json([{ sense_id: "approved-sense", revision: 7 }]);
  });
  const response = await fetcher(origin + path, { method, body: payload, headers: { authorization: "Bearer test-fixture" } });
  assert.deepEqual(await response.json(), [{ sense_id: "approved-sense", revision: 7 }]);
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], requests[1], "Retry must retain the exact word filter/body and authentication");
}
// The word-scoped root-language RPC is a read even though PostgREST uses POST.
let rootSends = 0;
const rootRead = dictionaryEditorReadFetch(origin, async (input, init) => {
  const request = new Request(input, init);
  assert.equal(request.method, "POST");
  assert.equal(await request.text(), JSON.stringify({ p_word: "fixture-word" }));
  return ++rootSends === 1
    ? Response.json({ code: "57014", message: "canceling statement due to statement timeout" }, { status: 500 })
    : Response.json([]);
});
assert.equal((await rootRead(`${origin}/rest/v1/rpc/teaching_dictionary_word_root_language_assignments`, {
  method: "POST", body: JSON.stringify({ p_word: "fixture-word" }),
})).status, 200);
assert.equal(rootSends, 2);

for (const [path, method, status, expected] of [
  ["/rest/v1/rpc/publish_adle_greek_bulk_review_v1", "POST", 503, 1],
  ["/rest/v1/rpc/publish_teaching_dictionary_lesson", "POST", 503, 1],
  ["/rest/v1/words", "POST", 503, 1], ["/rest/v1/rpc/approve_word", "POST", 503, 1],
  ["/rest/v1/words?id=eq.word", "PATCH", 503, 1], ["/auth/v1/user", "GET", 503, 1],
  ["/rest/v1/words", "GET", 403, 1], ["/rest/v1/words", "GET", 503, 2],
] as const) {
  let sends = 0;
  const fetcher = dictionaryEditorReadFetch(origin, async () => { sends++; return new Response("failed", { status }); });
  assert.equal((await fetcher(origin + path, { method })).status, status);
  assert.equal(sends, expected);
}
let networkSends = 0;
const network = dictionaryEditorReadFetch(origin, async () => { if (++networkSends === 1) throw new TypeError("fetch failed"); return Response.json([]); });
assert.deepEqual(await (await network(origin + "/rest/v1/words")).json(), []);
assert.equal(networkSends, 2);
console.log("PASS: editor table and named queue reads recover once with identical identity; writes, approvals and authentication are never replayed; persistent failures remain failures.");

const mutation = new Request(origin + "/rest/v1/rpc/approve_word", { method: "POST", body: "original write body" });
const mutationFetch = dictionaryEditorReadFetch(origin, async input => { assert.equal(await (input as Request).text(), "original write body"); return new Response("ok"); });
await mutationFetch(mutation);

// Exercise the real configured service client used by Bulk review.
const { createServiceRoleClient } = await import("../lib/supabase/service-role");
const originalFetch = globalThis.fetch;
const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
try {
  process.env.NEXT_PUBLIC_SUPABASE_URL = origin;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "disposable-test-key";
  let reads = 0;
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    assert.equal(new URL(request.url).pathname, "/rest/v1/rpc/teaching_dictionary_lesson_review_queue");
    reads++;
    return reads === 1 ? new Response("temporary failure", { status: 503 }) : Response.json([{ word_id: "saved-word", word: "word", sense_id: "approved-sense" }]);
  };
  const client = createServiceRoleClient({ retryDictionaryEditorReads: true });
  const recovered = await client.rpc("teaching_dictionary_lesson_review_queue", { p_environment: "production", p_skill: "D4_MOR_SUFFIXES_ABLY_IBLY" });
  assert.equal(recovered.error, null);
  assert.equal(recovered.data[0].sense_id, "approved-sense");
  assert.equal(reads, 2);
  console.log("PASS: configured Bulk review service client recovers a failed queue read without changing saved meaning identity.");
} finally {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
}

// A stalled connection or stalled response body must not occupy a Function for minutes.
const keepAlive = setTimeout(() => {}, 5_000);
try {
  for (const stage of ["headers", "body"] as const) {
    let sends = 0;
    const heldSignals: AbortSignal[] = [];
    const limited = dictionaryEditorReadFetch(origin, async input => {
      const signal = (input as Request).signal;
      heldSignals.push(signal);
      if (signal.aborted) throw signal.reason;
      if (++sends > 1) return Response.json([{ saved: true }]);
      if (stage === "headers") return new Promise<Response>((_, reject) => { signal.addEventListener("abort", () => reject(signal.reason), { once: true }); queueMicrotask(() => (globalThis as { gc?: () => void }).gc?.()); });
      return new Response(new ReadableStream({ start(controller) { signal.addEventListener("abort", () => controller.error(signal.reason), { once: true }); queueMicrotask(() => (globalThis as { gc?: () => void }).gc?.()); } }));
    }, 50);
    assert.deepEqual(await (await limited(origin + "/rest/v1/words")).json(), [{ saved: true }]);
    assert.equal(sends, 2);
    assert.equal(heldSignals.length, 2);
  }
  let failedReads = 0;
  const failed = dictionaryEditorReadFetch(origin, async input => {
    failedReads++;
    const request = input as Request;
    if (failedReads === 1) return new Response("retry", { status: 503 });
    return new Response(new ReadableStream({ start(controller) { request.signal.addEventListener("abort", () => controller.error(request.signal.reason), { once: true }); queueMicrotask(() => (globalThis as { gc?: () => void }).gc?.()); } }), { status: 500 });
  }, 50);
  await assert.rejects(failed(origin + "/rest/v1/words"));
  assert.equal(failedReads, 2, "The terminal error body also has a deadline and cannot start a third read");
  let deniedReads = 0;
  const denied = dictionaryEditorReadFetch(origin, async input => {
    deniedReads++;
    const request = input as Request;
    return new Response(new ReadableStream({ start(controller) { request.signal.addEventListener("abort", () => controller.error(request.signal.reason), { once: true }); } }), { status: 403 });
  }, 50);
  await assert.rejects(denied(origin + "/rest/v1/words"));
  assert.equal(deniedReads, 1, "A denied read must not be replayed even if its error body stalls");
  const caller = new AbortController();
  caller.abort();
  let sends = 0;
  const cancelled = dictionaryEditorReadFetch(origin, async input => { sends++; throw (input as Request).signal.reason; }, 10);
  await assert.rejects(cancelled(origin + "/rest/v1/words", { signal: caller.signal }));
  assert.equal(sends, 1, "Caller cancellation must not restart a read");
  console.log("PASS: stalled headers and response bodies time out and recover; caller cancellation is retained.");
} finally { clearTimeout(keepAlive); }
