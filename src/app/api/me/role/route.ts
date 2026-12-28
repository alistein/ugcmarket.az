import { z } from "zod";
import { requireUser } from "@/server/auth";
import { handler, noContent, parseBody } from "@/server/http/handler";
import { changeRole, setRole } from "@/server/services/me";

const RoleInput = z.object({ role: z.enum(["brand", "creator"]) });

/** Onboarding: the first and only pick. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  const { role } = await parseBody(req, RoleInput);
  await setRole(user, role);
  return noContent();
});

/** Setup screens: switch the role of an account that has no profile, brand or team yet. */
export const PATCH = handler(async (req) => {
  const user = await requireUser();
  const { role } = await parseBody(req, RoleInput);
  await changeRole(user, role);
  return noContent();
});
