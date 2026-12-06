import { TeamInviteInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { inviteMember } from "@/server/services/brand-team";

/** Owners invite a coworker by e-mail. */
export const POST = handler(async (req) => {
  const input = await parseBody(req, TeamInviteInput);
  return ok(await inviteMember(await requireRole("brand"), input), 201);
});
