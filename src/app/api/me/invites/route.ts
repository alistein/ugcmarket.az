import { requireUser } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { listMyInvites } from "@/server/services/brand-team";

/** Team invites waiting for the signed-in account's own e-mail (onboarding, before the role pick). */
export const GET = handler(async () => {
  await requireUser();
  return ok(await listMyInvites());
});
