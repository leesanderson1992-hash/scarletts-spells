import { getAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { connectApprovedLessonWord, supportsApprovedLessonConnection } from "@/lib/teaching-dictionary-manager/approved-lesson-connection";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { revalidateTag } from "next/cache";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
export const maxDuration = 300;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Use this site's connection controls." }, 403);
  const access = await getAdminUser();
  if (access.status !== "authorized") return json({ error: "Sign in as an admin to continue." }, access.status === "unauthenticated" ? 401 : 403);
  try {
    const body = await request.json();
    if (typeof body.skill !== "string" || !supportsApprovedLessonConnection(body.skill) || !isUuid(body.wordId)
      || typeof body.senseId !== "string" || !body.senseId || body.senseId.length > 200) return json({ error: "Choose an approved word and teaching meaning." }, 400);
    const connected = await connectApprovedLessonWord(createServiceRoleClient(), access.user.id, body.skill, body.wordId, body.senseId);
    revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, { expire: 0 });
    return json(connected);
  } catch (cause) { return json({ error: cause instanceof Error ? cause.message : "Connection interrupted. Retry to continue." }, 409); }
}
