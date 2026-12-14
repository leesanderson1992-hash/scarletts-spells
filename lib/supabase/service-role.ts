import "server-only";

import { dictionaryEditorReadFetch } from "./dictionary-editor-read-fetch";

import { createClient } from "@supabase/supabase-js";

export function createServiceRoleClient(options?: { retryDictionaryEditorReads?: boolean; readFetch?: typeof fetch }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    || process.env.SB_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    throw new Error("Missing Supabase URL or service role key");
  }

  return createClient(url, serviceRoleKey, {
    global: options?.readFetch ? { fetch: options.readFetch } : options?.retryDictionaryEditorReads ? { fetch: dictionaryEditorReadFetch(url) } : undefined,
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
