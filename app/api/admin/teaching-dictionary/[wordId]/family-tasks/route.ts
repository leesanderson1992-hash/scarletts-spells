import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { loadSavedFamilyReviews } from "@/lib/teaching-dictionary-manager/family-dependencies";

export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ wordId: string }> }) {
  await requireAdminUser();
  const { wordId } = await params;
  const senseId = new URL(request.url).searchParams.get("sense") ?? "";
  if (!isUuid(wordId) || !senseId.trim() || senseId.length > 200)
    return NextResponse.json({ error: "Choose the reviewed word meaning." }, { status: 400 });
  const environment = resolveAdleRouteActivationEnvironment();
  if (!environment) return NextResponse.json({ error: "Review environment unavailable." }, { status: 503 });
  try {
    const rows = await loadSavedFamilyReviews(createServiceRoleClient(), environment, undefined, { wordId, senseId });
    return NextResponse.json({ tasks: rows.filter(row => row.status !== "ready").map(row => ({
      id: row.id, skillKey: row.micro_skill_key, detail: row.detail, familyResolved: row.family_resolved,
    })), latestHundred: rows.length === 100 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Saved tasks could not load. Retry." }, { status: 503 });
  }
}
