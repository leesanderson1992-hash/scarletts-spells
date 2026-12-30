import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { familyManagementEnabled, loadManagedFamilyDetail } from "@/lib/teaching-dictionary-manager/family-management";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  await requireAdminUser();
  if (!familyManagementEnabled()) return NextResponse.json({ error: "Family management is not enabled here." }, { status: 404 });
  const key = new URL(request.url).searchParams.get("family") ?? "";
  if (!/^[a-z0-9_]{1,240}$/.test(key)) return NextResponse.json({ error: "Choose a family." }, { status: 400 });
  const environment = resolveAdleRouteActivationEnvironment();
  if (!environment) return NextResponse.json({ error: "Review environment unavailable." }, { status: 503 });
  try {
    return NextResponse.json(await loadManagedFamilyDetail(createServiceRoleClient(), environment, key),
      { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "The family details could not load. Refresh and retry." }, { status: 503 });
  }
}
