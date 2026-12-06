import { z } from "zod";
import { requireRole } from "@/server/auth";
import { handler, noContent } from "@/server/http/handler";
import { cancelInvite } from "@/server/services/brand-team";

/** Owners cancel a pending invite: its link stops working. */
export const DELETE = handler(async (_req, { params }) => {
  const id = z.uuid().parse((await params).id);
  await cancelInvite(await requireRole("brand"), id);
  return noContent();
});
