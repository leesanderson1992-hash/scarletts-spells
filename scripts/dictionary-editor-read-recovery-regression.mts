import assert from "node:assert/strict";
import { dictionaryEditorReadFetch } from "../lib/supabase/dictionary-editor-read-fetch";
const origin = "https://dictionary.example";
for (const [path, method] of [["/rest/v1/teaching_dictionary_root_language_assignments?canonical_word_id=eq.word", "GET"], ["/rest/v1/rpc/teaching_dictionary_lesson_review_queue", "POST"]]) {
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
for (const [path, method, status, expected] of [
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
