import { z } from "zod";
import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { resendInvite } from "@/server/services/brand-team";

/** Owners send the invite again, with a new link. */
export const POST = handler(async (_req, { params }) => {
  const id = z.uuid().parse((await params).id);
  return ok(await resendInvite(await requireRole("brand"), id));
});
