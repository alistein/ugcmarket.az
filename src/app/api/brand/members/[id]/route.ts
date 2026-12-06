import { z } from "zod";
import { TeamRoleInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, noContent, ok, parseBody } from "@/server/http/handler";
import { removeMember, updateMemberRole } from "@/server/services/brand-team";

const Id = z.uuid();

/** Owners change a member's role. */
export const PATCH = handler(async (req, { params }) => {
  const id = Id.parse((await params).id);
  const { role } = await parseBody(req, TeamRoleInput);
  return ok(await updateMemberRole(await requireRole("brand"), id, role));
});

/** An owner removes a member, or a member leaves the team (their own id). */
export const DELETE = handler(async (_req, { params }) => {
  const id = Id.parse((await params).id);
  await removeMember(await requireRole("brand"), id);
  return noContent();
});
