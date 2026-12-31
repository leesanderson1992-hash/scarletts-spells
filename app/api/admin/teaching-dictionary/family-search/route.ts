import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { familySearchResults, familySearchTerm, type FamilySearchRow } from "@/lib/teaching-dictionary-manager/family-search";
import { withCoreFamilySummaries } from "@/lib/teaching-dictionary-manager/core-family-summaries";

export const dynamic = "force-dynamic";

/** Search names in Postgres; never transfer the family catalog to the editor. */
export async function GET(request: Request) {
  await requireAdminUser();
  const raw = new URL(request.url).searchParams.get("q") ?? "";
  const term = familySearchTerm(raw);
  if (term.length < 2) return NextResponse.json({ results: [], limited: false },
    { headers: { "Cache-Control": "private, no-store" } });
  const db = createServiceRoleClient();
  const pattern = `%${term}%`;
  const lexical = await db.from("teaching_dictionary_families_with_current_meaning")
    .select("family_key,revision,base_lemma,base_meaning,base_kind,base_part_of_speech,is_current_family").eq("is_current_family", true)
    .eq("review_status", "approved").ilike("base_lemma", pattern)
    .order("base_lemma").order("revision", { ascending: false }).limit(500);
  if (lexical.error) return NextResponse.json({ error: "FAMILY_SEARCH_FAILED" }, { status: 503,
    headers: { "Cache-Control": "private, no-store" } });
  const matches = familySearchResults(await withCoreFamilySummaries(db, (lexical.data ?? []) as FamilySearchRow[]), term);
  return NextResponse.json({ results: matches.slice(0, 20),
    limited: matches.length > 20 || (lexical.data?.length ?? 0) === 500 },
    { headers: { "Cache-Control": "private, no-store" } });
}
