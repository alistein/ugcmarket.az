import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { markPostSeen } from "@/server/services/posts";

/** Someone on the brand's team opened the video (marked once). */
export const POST = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireRole("brand");
  return ok(await markPostSeen(user, (await params).id));
});
