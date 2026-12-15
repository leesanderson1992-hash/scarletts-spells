import "server-only";
import { createHash } from "node:crypto";
import { AI_CONTEXT_CONFIG_FINGERPRINT, AI_CONTEXT_GATE_VERSION, AI_CONTEXT_MODEL,
  AI_CONTEXT_PROMPT_FINGERPRINT, AI_CONTEXT_SCHEMA_FINGERPRINT } from "./context-ai-gate";

export const CONTEXT_SHADOW_RUNTIME_VERSION = "CONTEXT_SHADOW_DISPATCH_V15_40_PARTIAL_WINDOWS";
export const CONTEXT_SHADOW_TIMEOUT_MS = 15000;
export const CONTEXT_SHADOW_WORKER_BUDGET_MS = 50000;
export const CONTEXT_SHADOW_MAX_REQUEST_BYTES = 16000;
/** A preview wired to Production data must never claim a Production provider job. */
export function contextShadowPreviewHeld() {
  if (process.env.VERCEL_ENV !== "preview") return false;
  let projectHost: string | null = null;
  try { projectHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname; }
  catch { /* No verified staging connection. */ }
  return projectHost === "wwohrqtunajrbwxyssjf.supabase.co" ||
    process.env.CONTEXT_AI_ENVIRONMENT !== "staging";
}
export const CONTEXT_SHADOW_RUNTIME_FINGERPRINT = createHash("sha256").update(JSON.stringify({
  version: CONTEXT_SHADOW_RUNTIME_VERSION, config: AI_CONTEXT_CONFIG_FINGERPRINT,
  timeout_ms: CONTEXT_SHADOW_TIMEOUT_MS, retries: 0, max_requests_per_submission: 40,
  worker_budget_ms: CONTEXT_SHADOW_WORKER_BUDGET_MS, max_request_bytes: CONTEXT_SHADOW_MAX_REQUEST_BYTES, max_response_bytes: 64000,
  privacy: "STANDARD_API_ADULT_WRITING", source_scope: "PRODUCTION_PERSISTED_PROOF_V1", metadata: "NONE", prompt_cache: "EXPLICIT_NO_BREAKPOINTS",
  bootstrap: "DISPOSABLE_BOOTSTRAP_FAIL_STOP_V1", faults: "REGISTERED_ONE_SHOT_PROOF_FAULTS_V1",
  proof_passage: "REGISTERED_PROOF_POLICY_PASSAGE_V1",
  passage_coordinates: "IMMUTABLE_INDEXED_WORD_REFERENCES_V1",
  adle_source: "IMMUTABLE_REVIEW_SESSION_HASH_V1",
  daily_cap: "DEFERRED_UTC_ROLLOVER_V1",
})).digest("hex");
export function contextShadowIdentity() {
  const environment = process.env.CONTEXT_AI_ENVIRONMENT;
  // CLI deployments are not Git-triggered, so Vercel does not set the Git
  // system variable for them. The approved server-only binding supplies the
  // exact reviewed application commit in that case.
  const deploymentSha = process.env.CONTEXT_AI_DEPLOYMENT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA;
  const projectRef = process.env.CONTEXT_AI_OPENAI_PROJECT_REF;
  const valid = process.env.CONTEXT_AI_STANDARD_RETENTION_ACCEPTED === "accepted" &&
    Boolean(process.env.OPENAI_API_KEY?.trim()) &&
    ((environment === "production" && process.env.VERCEL_ENV === "production") ||
      (environment === "staging" && process.env.VERCEL_ENV === "preview")) &&
    /^[a-f0-9]{40}$/.test(deploymentSha ?? "") && /^[A-Za-z0-9_-]{1,100}$/.test(projectRef ?? "") &&
    process.env.CONTEXT_AI_MODEL === AI_CONTEXT_MODEL &&
    process.env.CONTEXT_AI_PROMPT_FINGERPRINT === AI_CONTEXT_PROMPT_FINGERPRINT &&
    process.env.CONTEXT_AI_SCHEMA_FINGERPRINT === AI_CONTEXT_SCHEMA_FINGERPRINT &&
    process.env.CONTEXT_AI_CONFIG_FINGERPRINT === AI_CONTEXT_CONFIG_FINGERPRINT &&
    process.env.CONTEXT_AI_GATE_VERSION === AI_CONTEXT_GATE_VERSION &&
    process.env.CONTEXT_AI_RUNTIME_FINGERPRINT === CONTEXT_SHADOW_RUNTIME_FINGERPRINT &&
    /^[A-Za-z0-9_.-]{1,80}$/.test(process.env.CONTEXT_AI_RATE_CARD_VERSION ?? "") &&
    /^[a-f0-9]{64}$/.test(process.env.CONTEXT_AI_RATE_CARD_FINGERPRINT ?? "");
  return valid ? { environment: environment!, deploymentSha: deploymentSha!, projectRef: projectRef! } : null;
}
/** Authenticated release diagnostics: names only, never configuration values. */
export function contextShadowIdentityFailures(): string[] {
  const environment = process.env.CONTEXT_AI_ENVIRONMENT;
  const deploymentSha = process.env.CONTEXT_AI_DEPLOYMENT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA;
  const checks: Record<string, boolean> = {
    retention: process.env.CONTEXT_AI_STANDARD_RETENTION_ACCEPTED === "accepted",
    providerKey: Boolean(process.env.OPENAI_API_KEY?.trim()),
    environment: (environment === "production" && process.env.VERCEL_ENV === "production") ||
      (environment === "staging" && process.env.VERCEL_ENV === "preview"),
    deploymentSha: /^[a-f0-9]{40}$/.test(deploymentSha ?? ""),
    projectRef: /^[A-Za-z0-9_-]{1,100}$/.test(process.env.CONTEXT_AI_OPENAI_PROJECT_REF ?? ""),
    model: process.env.CONTEXT_AI_MODEL === AI_CONTEXT_MODEL,
    prompt: process.env.CONTEXT_AI_PROMPT_FINGERPRINT === AI_CONTEXT_PROMPT_FINGERPRINT,
    schema: process.env.CONTEXT_AI_SCHEMA_FINGERPRINT === AI_CONTEXT_SCHEMA_FINGERPRINT,
    config: process.env.CONTEXT_AI_CONFIG_FINGERPRINT === AI_CONTEXT_CONFIG_FINGERPRINT,
    gate: process.env.CONTEXT_AI_GATE_VERSION === AI_CONTEXT_GATE_VERSION,
    runtime: process.env.CONTEXT_AI_RUNTIME_FINGERPRINT === CONTEXT_SHADOW_RUNTIME_FINGERPRINT,
    rateCard: /^[A-Za-z0-9_.-]{1,80}$/.test(process.env.CONTEXT_AI_RATE_CARD_VERSION ?? ""),
    rateFingerprint: /^[a-f0-9]{64}$/.test(process.env.CONTEXT_AI_RATE_CARD_FINGERPRINT ?? ""),
  };
  return Object.entries(checks).filter(([, valid]) => !valid).map(([name]) => name);
}
/** SDK/database exceptions may contain prose. Never log their arbitrary messages. */
export function contextShadowErrorCode(): string { return "CONTEXT_SHADOW_WORKER_UNAVAILABLE"; }
