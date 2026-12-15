import "server-only";
import { unstable_cache } from "next/cache";
import { createServiceRoleClient } from "../../supabase/service-role";
import { adleReviewWorkCacheTag } from "./cache-tag";
import { loadAdleReviewWorkSummaries } from "./read-model";

/** Call only after the request has authenticated and checked the active child.
 * These are observational summaries; parent decisions use uncached detail reads.
 */
export async function loadOwnedChildAdleReviewSummaries(parentUserId: string, childId: string) {
  const read = unstable_cache(async () => {
    const client = createServiceRoleClient();
    return loadAdleReviewWorkSummaries({ userClient: client, serviceClient: client, parentUserId, childId });
  }, ["adle-review-inspection-v1", process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.CONTEXT_AI_DEPLOYMENT_SHA ?? "development", parentUserId, childId], {
    revalidate: 300,
    tags: [adleReviewWorkCacheTag(parentUserId, childId)],
  });
  return read();
}
