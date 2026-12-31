import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { loadManagedFamilyIndex } from "@/lib/teaching-dictionary-manager/family-management";
import { familyReviewControlsEnabled } from "@/lib/teaching-dictionary-manager/family-core-review";
import {
  familyQueueCsv,
  loadFamilyReviewQueue,
} from "@/lib/teaching-dictionary-manager/family-review-queue";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function GET(request: Request) {
  await requireAdminUser();
  if (!familyReviewControlsEnabled())
    return Response.json(
      { error: "Family review is not enabled here." },
      { status: 404 },
    );
  const environment = resolveAdleRouteActivationEnvironment();
  if (!environment)
    return Response.json(
      { error: "Review environment unavailable." },
      { status: 503 },
    );
  try {
    const db = createServiceRoleClient(),
      queue = await loadFamilyReviewQueue(
        db,
        await loadManagedFamilyIndex(db),
        environment,
      );
    if (new URL(request.url).searchParams.get("format") === "csv")
      return new Response(familyQueueCsv(queue), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            "attachment; filename=family-core-review-queue.csv",
          "Cache-Control": "private, no-store",
        },
      });
    return Response.json(
      {
        environment,
        refreshedAt: new Date().toISOString(),
        count: queue.length,
        rows: queue,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "The complete review queue could not load. Retry; no records were changed.",
      },
      { status: 503 },
    );
  }
}
