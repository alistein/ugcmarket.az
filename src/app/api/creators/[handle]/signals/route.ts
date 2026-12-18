import { CreatorSignalInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { reportCreatorClick } from "@/server/services/creator-signals";

/** A brand member clicked the creator's Instagram (spec "Creator interest notifications", D1). */
export const POST = handler<{ handle: string }>(async (req, { params }) => {
  const input = await parseBody(req, CreatorSignalInput);
  const user = await requireRole("brand");
  return ok(await reportCreatorClick(user, (await params).handle, input.kind, input.from));
});
