import { ApplicationsSeenInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { markApplicationsSeen } from "@/server/services/brand-inbox";

/** Marks applications as opened by the brand. */
export const POST = handler(async (req) => {
  const { ids } = await parseBody(req, ApplicationsSeenInput);
  return ok(await markApplicationsSeen(await requireRole("brand"), ids));
});
